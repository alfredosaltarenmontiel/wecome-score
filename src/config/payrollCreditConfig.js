'use strict';

/**
 * Configuracion versionada del producto PAYROLL_CREDIT.
 *
 * Todos los valores provienen del modelo de referencia "Credito de Nomina.xlsm".
 * En produccion estas tablas deben vivir en el core/backoffice (versionadas por
 * producto, empresa y vigencia) y cargarse via productConfigRepository. Aqui se
 * mantienen como configuracion local para desarrollo y pruebas.
 */

// Tabla de sueldos netos (hoja "Sueldos netos").
// Grilla generada: bruto inicia en 8000 con tasa efectiva 5% y aumenta +1000 de
// bruto y +0.472% de tasa por escalon, con tope de tasa en 0.30016, hasta 317000.
// neto = bruto * (1 - tasaEfectiva).
/**
 * Genera la grilla de sueldos netos del Excel (8000 a 317000, paso 1000).
 * @returns {{ grossMonthlySalary: number, effectiveRate: number, netMonthlySalary: number }[]}
 */
function buildNetSalaryTable() {
  const startGross = 8000;
  const endGross = 317000;
  const grossStep = 1000;
  const startRate = 0.05;
  const rateStep = 0.00472;
  const maxRate = 0.30016;

  const table = [];
  for (let gross = startGross; gross <= endGross; gross += grossStep) {
    const rawRate = startRate + ((gross - startGross) / grossStep) * rateStep;
    const effectiveRate = Math.min(rawRate, maxRate);
    table.push({
      grossMonthlySalary: gross,
      effectiveRate,
      netMonthlySalary: gross * (1 - effectiveRate)
    });
  }
  return table;
}

const CONFIG = {
  modelVersion: 'PAYROLL_CREDIT_V1_DYNAMICORE',
  productCode: 'PAYROLL_CREDIT',

  // Politica general (hoja "Calculo finiquito o liquidacion" / "Credito de Nomina").
  ivaRate: 0.16,
  umaDaily: 108.57,
  minimumWageDaily: 315,
  severanceDeductionRate: 0.28,
  maxNetSalaryDebtRatio: 0.33,
  openingFeeRateDefault: 0.03,

  // Tasa mensual por perfil (hoja "Perfil de Cliente" B11:E11).
  profileRates: {
    A: 0.035,
    B: 0.045,
    C: 0.055,
    D: 0.065
  },

  // Pesos del score consolidado (hoja "Perfil de Cliente" D28:D31).
  scoringWeights: {
    jobSeniorityMonths: 0.3,
    creditHistory: 0.3,
    companySeniorityYears: 0.1,
    severanceCoverage: 0.3
  },

  // Escalas de puntaje por componente (menor puntaje = mejor perfil).
  // Cada banda se evalua en orden; la ultima sin condicion es el valor por defecto.
  scoreBands: {
    // Antiguedad en el puesto, en meses: <12->4, <=36->3, <=60->2, >60->1.
    jobSeniorityMonths: [
      { lt: 12, score: 4 },
      { lte: 36, score: 3 },
      { lte: 60, score: 2 },
      { score: 1 }
    ],
    // Antiguedad de la empresa, en anios: <2->4, <3->3, <=5->2, >5->1.
    companySeniorityYears: [
      { lt: 2, score: 4 },
      { lt: 3, score: 3 },
      { lte: 5, score: 2 },
      { score: 1 }
    ],
    // Cobertura de saldo insoluto por liquidacion (X): <1.5->4, <2->3, <2.5->2, >=2.5->1.
    severanceCoverage: [
      { lt: 1.5, score: 4 },
      { lt: 2, score: 3 },
      { lt: 2.5, score: 2 },
      { score: 1 }
    ]
  },

  // Puntaje por historial crediticio (hoja "Perfil de Cliente" fila 29).
  creditHistoryScores: {
    bueno: 1,
    regular: 2,
    debil: 3,
    malo: 4
  },

  // Cortes de perfil sobre el score ajustado por rotacion (hoja "Credito de Nomina" C3).
  // score<=aMax->A, score<=bMax->B, score<cMax->C, resto->D.
  profileCutoffs: {
    aMax: 1.5,
    bMax: 2.0,
    cMax: 2.5
  },

  // Factor de ajuste de capacidad por riesgo de rotacion segun perfil
  // (hoja "Credito de Nomina" F7): pago * (1 - rotacionPromedio * factor).
  rotationCapacityFactor: {
    A: 0,
    B: 0.5,
    C: 1,
    D: 2
  },

  // Seguros por millar segun monto solicitado (hoja "HOJA DE INPUTS" B18:B19).
  insuranceRates: [
    { amountFrom: 0, amountTo: 99999.99, lifePerThousand: 0.94, disabilityPerThousand: 0.49 },
    { amountFrom: 100000, amountTo: null, lifePerThousand: 0.47, disabilityPerThousand: 0.25 }
  ],

  // Frecuencias de pago (hoja "Credito de Nomina" C8/C13/F6 + doc tablas configurables).
  paymentFrequencies: {
    SEMANAL: { periodsPerYear: 52, periodsPerMonthForTerm: 13 / 3, insuranceDivisor: 4, daysStep: 7, monthsStep: null },
    QUINCENAL: { periodsPerYear: 24, periodsPerMonthForTerm: 2, insuranceDivisor: 2, daysStep: 15, monthsStep: null },
    MENSUAL: { periodsPerYear: 12, periodsPerMonthForTerm: 1, insuranceDivisor: 1, daysStep: null, monthsStep: 1 }
  },

  // Probabilidad de cambio de empleo por edad (hoja "Probabilidad de rotacion" A:B).
  rotationByAgeTable: [
    { ageFrom: 18, ageTo: 23, probability: 0.55 },
    { ageFrom: 24, ageTo: 28, probability: 0.45 },
    { ageFrom: 29, ageTo: 34, probability: 0.35 },
    { ageFrom: 35, ageTo: 39, probability: 0.3 },
    { ageFrom: 40, ageTo: 44, probability: 0.25 },
    { ageFrom: 45, ageTo: 49, probability: 0.2 },
    { ageFrom: 50, ageTo: 54, probability: 0.15 },
    { ageFrom: 55, ageTo: 98, probability: 0.1 }
  ],

  // Probabilidad de cambio de empleo por salario bruto mensual
  // (hoja "Probabilidad de rotacion" G:I; busqueda "valor anterior").
  rotationBySalaryTable: [
    { grossMonthlySalaryFrom: 9450, changeProbability: 0.49 },
    { grossMonthlySalaryFrom: 18900, changeProbability: 0.4 },
    { grossMonthlySalaryFrom: 28350, changeProbability: 0.28 },
    { grossMonthlySalaryFrom: 47250, changeProbability: 0.25 },
    { grossMonthlySalaryFrom: 94500, changeProbability: 0.23 },
    { grossMonthlySalaryFrom: 103950, changeProbability: 0.24 }
  ],

  // Probabilidad de salida anual por antiguedad laboral
  // (hoja "Probabilidad de rotacion" J:M; busqueda "valor anterior").
  rotationBySeniorityTable: [
    { yearsWorkedFrom: 1, exitProbability: 0.3, expectedLoss: 'Alta', rateImpact: 0.04 },
    { yearsWorkedFrom: 3, exitProbability: 0.15, expectedLoss: 'Media', rateImpact: 0.02 },
    { yearsWorkedFrom: 5, exitProbability: 0.08, expectedLoss: 'Baja', rateImpact: 0 },
    { yearsWorkedFrom: 6, exitProbability: 0.04, expectedLoss: 'Muy Baja', rateImpact: -0.015 }
  ],

  netSalaryTable: buildNetSalaryTable()
};

module.exports = CONFIG;
module.exports.buildNetSalaryTable = buildNetSalaryTable;
