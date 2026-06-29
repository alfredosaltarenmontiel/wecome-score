'use strict';

/**
 * @file Motor de score y pricing para credito de nomina.
 * Replica la logica del Excel "Credito de Nomina.xlsm".
 */

const defaultConfig = require('../config/payrollCreditConfig');
const { pmt, pv, buildAmortizationSchedule } = require('./financial');

/**
 * Error de dominio del motor con codigo estable para traduccion HTTP.
 */
class EngineError extends Error {
  /**
   * @param {string} message Descripcion del error.
   * @param {string} code Codigo estable (ej. UNSUPPORTED_FREQUENCY).
   */
  constructor(message, code) {
    super(message);
    this.name = 'EngineError';
    /** @type {string} */
    this.code = code;
  }
}

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Normaliza la frecuencia de pago a un codigo canonico.
 * @param {string} value Valor recibido (acepta alias en ingles).
 * @returns {import('../jsdoc/types').PaymentFrequency|null} Codigo canonico o null si no es soportada.
 */
function normalizeFrequency(value) {
  const key = normalizeText(value).toUpperCase();
  const map = {
    SEMANAL: 'SEMANAL',
    WEEKLY: 'SEMANAL',
    QUINCENAL: 'QUINCENAL',
    BIWEEKLY: 'QUINCENAL',
    MENSUAL: 'MENSUAL',
    MONTHLY: 'MENSUAL'
  };
  return map[key] || null;
}

// Evalua un valor contra una lista ordenada de bandas {lt|lte, score}.
function scoreByBands(value, bands) {
  for (const band of bands) {
    if (band.lt !== undefined) {
      if (value < band.lt) return band.score;
    } else if (band.lte !== undefined) {
      if (value <= band.lte) return band.score;
    } else {
      return band.score;
    }
  }
  return bands[bands.length - 1].score;
}

// Busqueda "valor anterior": mayor umbral <= valor (equivalente a XLOOKUP -1).
function lookupByLowerBound(value, rows, fromKey, valueKey) {
  let match = null;
  for (const row of rows) {
    if (value >= row[fromKey]) {
      if (!match || row[fromKey] >= match[fromKey]) match = row;
    }
  }
  return match ? match[valueKey] : rows[0][valueKey];
}

/**
 * Estima el sueldo neto mensual a partir del bruto usando la tabla configurada.
 * Equivalente a XLOOKUP con modo "valor anterior" del Excel.
 * @param {number} grossMonthlySalary Sueldo bruto mensual.
 * @param {object} config Configuracion del producto con netSalaryTable.
 * @returns {number} Sueldo neto mensual estimado.
 */
function estimateNetMonthlySalary(grossMonthlySalary, config) {
  const table = config.netSalaryTable;
  let match = null;
  for (const row of table) {
    if (grossMonthlySalary >= row.grossMonthlySalary) {
      if (!match || row.grossMonthlySalary >= match.grossMonthlySalary) match = row;
    }
  }
  // Por debajo del minimo de la tabla: usa la primera fila (tasa inicial).
  return (match || table[0]).netMonthlySalary;
}

/**
 * Calcula las tres probabilidades de rotacion y su promedio.
 * @param {import('../jsdoc/types').PayrollCreditInput} input Entrada del motor.
 * @param {object} config Configuracion con tablas de rotacion.
 * @returns {{ byAge: number, bySalary: number, bySeniority: number, average: number }}
 */
function lookupRotation(input, config) {
  const byAge = lookupAgeRotation(input.age, config.rotationByAgeTable);
  const bySalary = lookupByLowerBound(
    input.grossMonthlySalary,
    config.rotationBySalaryTable,
    'grossMonthlySalaryFrom',
    'changeProbability'
  );
  const bySeniority = lookupByLowerBound(
    input.yearsWorked,
    config.rotationBySeniorityTable,
    'yearsWorkedFrom',
    'exitProbability'
  );
  const average = (byAge + bySalary + bySeniority) / 3;
  return { byAge, bySalary, bySeniority, average };
}

function lookupAgeRotation(age, table) {
  for (const row of table) {
    if (age >= row.ageFrom && age <= row.ageTo) return row.probability;
  }
  // Fuera de rango: extremos de la tabla.
  if (age < table[0].ageFrom) return table[0].probability;
  return table[table.length - 1].probability;
}

/**
 * Calcula finiquito, liquidacion neta y cobertura X (liquidacion / monto solicitado).
 * @param {import('../jsdoc/types').PayrollCreditInput} input Entrada del motor.
 * @param {object} config Configuracion (umaDaily, severanceDeductionRate).
 * @returns {{ dailySalary: number, totalSettlement: number, totalSeverance: number, grossTotal: number, deductions: number, netLiquidation: number, coverage: number }}
 */
function calculateSeverance(input, config) {
  const dailySalary = input.grossMonthlySalary / 30;
  const pendingVacationDays = input.pendingVacationDays || 0;
  const proportionalBonusDays = input.proportionalBonusDays || 0;

  // Finiquito (renuncia voluntaria).
  const pendingSalary = 0;
  const vacations = dailySalary * pendingVacationDays;
  const vacationBonus = vacations * 0.25;
  const proportionalBonus = proportionalBonusDays * dailySalary;
  const totalSettlement = pendingSalary + vacations + vacationBonus + proportionalBonus;

  // Liquidacion (despido injustificado).
  const threeMonths = dailySalary * 30 * 3;
  const twentyDaysPerYear = dailySalary * 20 * input.yearsWorked;
  const seniorityPremium = config.umaDaily * 2 * 12 * input.yearsWorked;
  const totalSeverance = threeMonths + twentyDaysPerYear + seniorityPremium;

  const grossTotal = totalSettlement + totalSeverance;
  const deductions = grossTotal * config.severanceDeductionRate;
  const netLiquidation = grossTotal - deductions;
  const coverage = netLiquidation / input.requestedAmount;

  return {
    dailySalary,
    totalSettlement,
    totalSeverance,
    grossTotal,
    deductions,
    netLiquidation,
    coverage
  };
}

/**
 * Calcula score consolidado, score ajustado por rotacion y perfil de riesgo.
 * @param {import('../jsdoc/types').PayrollCreditInput} input Entrada del motor.
 * @param {object} config Configuracion del producto.
 * @returns {{ profile: import('../jsdoc/types').RiskProfile, netMonthlySalary: number, severance: object, components: object, consolidatedScore: number, rotation: object, adjustedScore: number }}
 * @throws {EngineError} Si el historial crediticio no esta mapeado.
 */
function calculateProfile(input, config) {
  const netMonthlySalary = estimateNetMonthlySalary(input.grossMonthlySalary, config);
  const severance = calculateSeverance(input, config);

  const jobSeniorityMonths = input.yearsWorked * 12;
  const creditHistoryKey = normalizeText(input.creditHistory);
  const creditHistoryScore = config.creditHistoryScores[creditHistoryKey];
  if (creditHistoryScore === undefined) {
    throw new EngineError(
      `Historial crediticio no soportado: ${input.creditHistory}`,
      'UNSUPPORTED_CREDIT_HISTORY'
    );
  }

  const components = {
    jobSeniorityMonths: scoreByBands(jobSeniorityMonths, config.scoreBands.jobSeniorityMonths),
    creditHistory: creditHistoryScore,
    companySeniorityYears: scoreByBands(input.companySeniorityYears, config.scoreBands.companySeniorityYears),
    severanceCoverage: scoreByBands(severance.coverage, config.scoreBands.severanceCoverage)
  };

  const w = config.scoringWeights;
  const consolidatedScore =
    components.jobSeniorityMonths * w.jobSeniorityMonths +
    components.creditHistory * w.creditHistory +
    components.companySeniorityYears * w.companySeniorityYears +
    components.severanceCoverage * w.severanceCoverage;

  const rotation = lookupRotation(input, config);
  const adjustedScore = consolidatedScore * (1 + rotation.average);
  const profile = determineProfile(adjustedScore, config.profileCutoffs);

  return {
    profile,
    netMonthlySalary,
    severance,
    components,
    consolidatedScore,
    rotation,
    adjustedScore
  };
}

/**
 * Asigna perfil A/B/C/D segun el score ajustado y los cortes configurados.
 * @param {number} score Score ajustado por rotacion (menor = mejor).
 * @param {{ aMax: number, bMax: number, cMax: number }} cutoffs Cortes de perfil.
 * @returns {import('../jsdoc/types').RiskProfile}
 */
function determineProfile(score, cutoffs) {
  if (score <= cutoffs.aMax) return 'A';
  if (score <= cutoffs.bMax) return 'B';
  if (score < cutoffs.cMax) return 'C';
  return 'D';
}

function pickInsuranceRates(amount, config) {
  for (const row of config.insuranceRates) {
    const inRange = amount >= row.amountFrom && (row.amountTo === null || amount <= row.amountTo);
    if (inRange) return row;
  }
  return config.insuranceRates[config.insuranceRates.length - 1];
}

/**
 * Evalua una solicitud de credito de nomina de punta a punta.
 * @param {import('../jsdoc/types').PayrollCreditInput} input Datos del solicitante y la solicitud.
 * @param {object} [config] Configuracion versionada del producto (default: payrollCreditConfig local).
 * @returns {object} Resultado con decision, perfil, capacidad, pricing y amortizationSchedule.
 * @throws {EngineError} Si la frecuencia o el historial crediticio no son soportados.
 */
function evaluatePayrollCredit(input, config = defaultConfig) {
  const frequency = normalizeFrequency(input.paymentFrequency);
  if (!frequency) {
    throw new EngineError(
      `Frecuencia de pago no soportada: ${input.paymentFrequency}`,
      'UNSUPPORTED_FREQUENCY'
    );
  }
  const frequencyConfig = config.paymentFrequencies[frequency];

  const profile = calculateProfile(input, config);
  const monthlyRate = config.profileRates[profile.profile];
  const annualNominalRate = monthlyRate * 12;
  const periodRate = annualNominalRate / frequencyConfig.periodsPerYear;
  const numberOfPayments = Math.round(input.termMonths * frequencyConfig.periodsPerMonthForTerm);

  // Capacidad de pago.
  const grossCapacityAnnual = profile.netMonthlySalary * config.maxNetSalaryDebtRatio * 12;
  const maxPaymentByPeriod = grossCapacityAnnual / frequencyConfig.periodsPerYear;
  const rotationFactor = config.rotationCapacityFactor[profile.profile];
  const rotationAdjustedMaxPayment = maxPaymentByPeriod * (1 - profile.rotation.average * rotationFactor);
  const maxPrincipalByCapacity = pv(periodRate, numberOfPayments, rotationAdjustedMaxPayment);

  const decision =
    input.requestedAmount <= maxPrincipalByCapacity ? 'APPROVED' : 'REVIEW_OR_REJECT_BY_CAPACITY';

  // Pago y seguros.
  const basePaymentWithoutInsurance = pmt(periodRate, numberOfPayments, input.requestedAmount);
  const insuranceRates = pickInsuranceRates(input.requestedAmount, config);
  const lifeInsuranceMonthly = (insuranceRates.lifePerThousand * input.requestedAmount) / 1000;
  const disabilityInsuranceMonthly = (insuranceRates.disabilityPerThousand * input.requestedAmount) / 1000;
  const lifeInsurancePerPeriod = lifeInsuranceMonthly / frequencyConfig.insuranceDivisor;
  const disabilityInsurancePerPeriod = disabilityInsuranceMonthly / frequencyConfig.insuranceDivisor;
  const insuranceIvaPerPeriod = (lifeInsurancePerPeriod + disabilityInsurancePerPeriod) * config.ivaRate;
  const totalPaymentPerPeriod =
    basePaymentWithoutInsurance +
    lifeInsurancePerPeriod +
    disabilityInsurancePerPeriod +
    insuranceIvaPerPeriod;

  const openingFeeRate = input.openingFeeRate ?? config.openingFeeRateDefault;
  const openingFee = input.requestedAmount * openingFeeRate;

  const amortizationSchedule = buildAmortizationSchedule({
    rate: periodRate,
    numberOfPayments,
    principal: input.requestedAmount,
    startDate: input.startDate,
    daysStep: frequencyConfig.daysStep,
    monthsStep: frequencyConfig.monthsStep
  });

  return {
    modelVersion: config.modelVersion,
    applicantName: input.applicantName,
    decision,
    profile: {
      profile: profile.profile,
      consolidatedScore: profile.consolidatedScore,
      adjustedScore: profile.adjustedScore,
      netMonthlySalary: profile.netMonthlySalary,
      components: profile.components,
      rotation: profile.rotation,
      severance: profile.severance
    },
    capacity: {
      grossCapacityAnnual,
      maxPaymentByPeriod,
      rotationAdjustedMaxPayment,
      maxPrincipalByCapacity
    },
    pricing: {
      profile: profile.profile,
      monthlyRate,
      annualNominalRate,
      periodRate,
      paymentFrequency: frequency,
      numberOfPayments,
      requestedAmount: input.requestedAmount,
      basePaymentWithoutInsurance,
      lifeInsuranceMonthly,
      disabilityInsuranceMonthly,
      lifeInsurancePerPeriod,
      disabilityInsurancePerPeriod,
      insuranceIvaPerPeriod,
      totalPaymentPerPeriod,
      openingFeeRate,
      openingFee
    },
    amortizationSchedule
  };
}

module.exports = {
  evaluatePayrollCredit,
  calculateProfile,
  calculateSeverance,
  estimateNetMonthlySalary,
  lookupRotation,
  normalizeFrequency,
  determineProfile,
  EngineError
};
