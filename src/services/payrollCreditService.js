'use strict';

/**
 * @file Orquestacion del flujo de credito de nomina.
 * Coordina preautorizacion, configuracion del producto, motor y trazabilidad.
 */

const preauthorizedEmployeeRepository = require('../repositories/preauthorizedEmployeeRepository');
const productConfigRepository = require('../repositories/productConfigRepository');
const {
  buildPreauthorizedEmployeeIndex,
  findPreauthorizedEmployee,
  buildPayrollCreditInputFromPreauthorizedEmployee
} = require('../domain/preauthorizedEmployees');
const { evaluatePayrollCredit, EngineError } = require('../domain/payrollCreditEngine');
const { AppError } = require('../middlewares/errorHandler');

/**
 * Resuelve la fecha de referencia para vigencia de preautorizacion.
 * @param {string|undefined} value Fecha ISO (YYYY-MM-DD) o undefined para hoy.
 * @returns {Date}
 */
function resolveToday(value) {
  return value ? new Date(`${value}T00:00:00.000Z`) : new Date();
}

/**
 * Localiza un empleado en la lista preautorizada de una empresa.
 * @param {object} params Parametros de busqueda.
 * @param {string} params.employerId Identificador de la empresa afiliada.
 * @param {string} params.employeeKey Clave del empleado.
 * @param {Date} params.today Fecha de referencia para vigencia.
 * @returns {Promise<import('../jsdoc/types').PreauthLookupResult>}
 */
async function locateEmployee({ employerId, employeeKey, today }) {
  const rows = await preauthorizedEmployeeRepository.findRowsByEmployer(employerId);
  const index = buildPreauthorizedEmployeeIndex(rows);
  return findPreauthorizedEmployee(index, employeeKey, today);
}

/**
 * Consulta si un empleado puede iniciar el onboarding (knockout de preautorizacion).
 * @param {object} params Parametros de la consulta.
 * @param {string} params.employerId Empresa afiliada.
 * @param {string} params.employeeKey Numero de empleado, RFC o CURP.
 * @param {string} [params.today] Fecha de referencia (YYYY-MM-DD).
 * @returns {Promise<object>} Respuesta con found/canContinue o decision STOP_ONBOARDING.
 */
async function getPreauthorization({ employerId, employeeKey, today }) {
  const lookup = await locateEmployee({ employerId, employeeKey, today: resolveToday(today) });

  if (!lookup.found) {
    return {
      found: false,
      canContinue: false,
      decision: 'STOP_ONBOARDING',
      reason: lookup.reason
    };
  }

  const e = lookup.employee;
  return {
    found: true,
    canContinue: true,
    employee: {
      employeeNumber: e.employeeNumber,
      applicantName: e.applicantName,
      employerId: e.employerId,
      employerName: e.employerName,
      status: e.status
    }
  };
}

/**
 * Evalua una solicitud de credito de nomina end-to-end.
 * Combina datos laborales de la lista preautorizada con los datos variables del request.
 * @param {import('../jsdoc/types').EvaluateApplicationRequest} request Payload de evaluacion.
 * @returns {Promise<object>} decision, summary, evaluation (motor completo) y trace.
 * @throws {Error} AppError con statusCode 422 si el motor lanza EngineError.
 */
async function evaluateApplication(request) {
  const today = resolveToday(request.today);
  const lookup = await locateEmployee({
    employerId: request.employerId,
    employeeKey: request.employeeKey,
    today
  });

  if (!lookup.found) {
    return {
      decision: 'STOP_ONBOARDING',
      canContinue: false,
      reason: lookup.reason
    };
  }

  const productConfig = await productConfigRepository.getActiveConfig({
    productCode: 'PAYROLL_CREDIT',
    employerId: request.employerId,
    date: today
  });

  const engineInput = buildPayrollCreditInputFromPreauthorizedEmployee(lookup.employee, {
    requestedAmount: request.requestedAmount,
    termMonths: request.termMonths,
    paymentFrequency: request.paymentFrequency,
    openingFeeRate: request.openingFeeRate,
    startDate: request.startDate
  });

  let result;
  try {
    result = evaluatePayrollCredit(engineInput, productConfig);
  } catch (err) {
    if (err instanceof EngineError) {
      throw new AppError(err.message, 422, err.code);
    }
    throw err;
  }

  const evaluation = {
    decision: result.decision,
    canContinue: result.decision === 'APPROVED',
    summary: {
      decision: result.decision,
      profile: result.profile.profile,
      requestedAmount: result.pricing.requestedAmount,
      maxPrincipalByCapacity: result.capacity.maxPrincipalByCapacity,
      monthlyRate: result.pricing.monthlyRate,
      totalPaymentPerPeriod: result.pricing.totalPaymentPerPeriod,
      numberOfPayments: result.pricing.numberOfPayments,
      paymentFrequency: result.pricing.paymentFrequency
    },
    evaluation: result,
    trace: {
      modelVersion: result.modelVersion,
      employerId: lookup.employee.employerId,
      employeeKey: request.employeeKey,
      evaluatedAt: new Date().toISOString(),
      input: engineInput
    }
  };

  return evaluation;
}

module.exports = { getPreauthorization, evaluateApplication };
