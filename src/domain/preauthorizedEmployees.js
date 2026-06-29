'use strict';

/**
 * @file Logica de la lista preautorizada (primer knockout del onboarding).
 * Valida existencia, estatus y vigencia, y construye el input del motor a partir
 * de los datos laborales fijos provenientes de la empresa afiliada.
 */

/**
 * Normaliza una clave de empleado para busqueda (trim + mayusculas).
 * @param {string|number|null|undefined} value Numero de empleado, RFC o CURP.
 * @returns {string} Clave normalizada o cadena vacia.
 */
function normalizeEmployeeKey(value) {
  return String(value || '').trim().toUpperCase();
}

/**
 * Construye un indice en memoria para busqueda O(1) por employeeNumber, RFC o CURP.
 * @param {import('../jsdoc/types').PreauthorizedEmployee[]} rows Filas de la lista preautorizada.
 * @returns {Map<string, import('../jsdoc/types').PreauthorizedEmployee>} Indice clave -> empleado.
 */
function buildPreauthorizedEmployeeIndex(rows) {
  const index = new Map();

  for (const row of rows || []) {
    const keys = [row.employeeNumber, row.curp, row.rfc]
      .map(normalizeEmployeeKey)
      .filter(Boolean);

    const employee = {
      employeeNumber: row.employeeNumber || null,
      rfc: row.rfc || null,
      curp: row.curp || null,
      applicantName: row.applicantName,
      age: row.age,
      grossMonthlySalary: row.grossMonthlySalary,
      yearsWorked: row.yearsWorked,
      companySeniorityYears: row.companySeniorityYears,
      creditHistory: row.creditHistory || 'Regular',
      pendingVacationDays: row.pendingVacationDays || 0,
      proportionalBonusDays: row.proportionalBonusDays || 0,
      employerId: row.employerId,
      employerName: row.employerName,
      validFrom: row.validFrom || null,
      validTo: row.validTo || null,
      status: row.status || 'ACTIVE'
    };

    for (const key of keys) {
      if (!index.has(key)) index.set(key, employee);
    }
  }

  return index;
}

/**
 * Busca un empleado en el indice y valida estatus ACTIVE y vigencia de fechas.
 * @param {Map<string, import('../jsdoc/types').PreauthorizedEmployee>} index Indice de empleados.
 * @param {string} lookupValue Clave de busqueda (employeeNumber, RFC o CURP).
 * @param {Date} [today] Fecha de referencia para validar vigencia.
 * @returns {import('../jsdoc/types').PreauthLookupResult}
 */
function findPreauthorizedEmployee(index, lookupValue, today = new Date()) {
  const employee = index.get(normalizeEmployeeKey(lookupValue));
  if (!employee) return { found: false, reason: 'EMPLOYEE_NOT_PREAUTHORIZED' };

  if (employee.status !== 'ACTIVE') {
    return { found: false, reason: 'PREAUTHORIZATION_NOT_ACTIVE', employee };
  }

  const currentDate = today.toISOString().slice(0, 10);
  if (employee.validFrom && currentDate < employee.validFrom) {
    return { found: false, reason: 'PREAUTHORIZATION_NOT_YET_VALID', employee };
  }
  if (employee.validTo && currentDate > employee.validTo) {
    return { found: false, reason: 'PREAUTHORIZATION_EXPIRED', employee };
  }

  return { found: true, employee };
}

/**
 * Combina datos laborales fijos del empleado con los datos variables de la solicitud.
 * @param {import('../jsdoc/types').PreauthorizedEmployee} employee Registro preautorizado.
 * @param {import('../jsdoc/types').PayrollCreditRequest} request Datos variables del front.
 * @returns {import('../jsdoc/types').PayrollCreditInput} Entrada lista para el motor.
 */
function buildPayrollCreditInputFromPreauthorizedEmployee(employee, request) {
  return {
    applicantName: employee.applicantName,
    age: employee.age,
    grossMonthlySalary: employee.grossMonthlySalary,
    yearsWorked: employee.yearsWorked,
    pendingVacationDays: employee.pendingVacationDays,
    proportionalBonusDays: employee.proportionalBonusDays,
    creditHistory: employee.creditHistory,
    companySeniorityYears: employee.companySeniorityYears,
    requestedAmount: request.requestedAmount,
    termMonths: request.termMonths,
    paymentFrequency: request.paymentFrequency,
    openingFeeRate: request.openingFeeRate,
    startDate: request.startDate
  };
}

module.exports = {
  normalizeEmployeeKey,
  buildPreauthorizedEmployeeIndex,
  findPreauthorizedEmployee,
  buildPayrollCreditInputFromPreauthorizedEmployee
};
