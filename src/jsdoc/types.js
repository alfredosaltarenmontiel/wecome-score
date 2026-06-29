/**
 * @file Tipos JSDoc compartidos del servicio wecome-score.
 * @module jsdoc/types
 */

/**
 * Estatus de un registro en la lista preautorizada.
 * @typedef {'ACTIVE'|'INACTIVE'|'EXPIRED'|'BLOCKED'} PreauthStatus
 */

/**
 * Decisión del motor o del flujo de onboarding.
 * @typedef {'APPROVED'|'REVIEW_OR_REJECT_BY_CAPACITY'|'STOP_ONBOARDING'} PayrollCreditDecision
 */

/**
 * Perfil de riesgo del solicitante.
 * @typedef {'A'|'B'|'C'|'D'} RiskProfile
 */

/**
 * Frecuencia de pago soportada.
 * @typedef {'SEMANAL'|'QUINCENAL'|'MENSUAL'} PaymentFrequency
 */

/**
 * Motivo de rechazo en la consulta de preautorización.
 * @typedef {'EMPLOYEE_NOT_PREAUTHORIZED'|'PREAUTHORIZATION_NOT_ACTIVE'|'PREAUTHORIZATION_NOT_YET_VALID'|'PREAUTHORIZATION_EXPIRED'} PreauthRejectReason
 */

/**
 * Empleado en la lista preautorizada (datos laborales fijos).
 * @typedef {object} PreauthorizedEmployee
 * @property {string|null} [employeeNumber]
 * @property {string|null} [rfc]
 * @property {string|null} [curp]
 * @property {string} applicantName
 * @property {number} age
 * @property {number} grossMonthlySalary
 * @property {number} yearsWorked
 * @property {number} companySeniorityYears
 * @property {string} creditHistory - Bueno, Regular, Debil o Malo
 * @property {number} [pendingVacationDays]
 * @property {number} [proportionalBonusDays]
 * @property {string} employerId
 * @property {string} [employerName]
 * @property {string|null} [validFrom] - YYYY-MM-DD
 * @property {string|null} [validTo] - YYYY-MM-DD
 * @property {PreauthStatus} [status]
 */

/**
 * Datos variables de la solicitud (capturados por el front).
 * @typedef {object} PayrollCreditRequest
 * @property {number} requestedAmount
 * @property {number} termMonths
 * @property {string} paymentFrequency
 * @property {number} [openingFeeRate]
 * @property {string} [startDate] - YYYY-MM-DD
 */

/**
 * Entrada completa del motor de crédito de nómina.
 * @typedef {object} PayrollCreditInput
 * @property {string} applicantName
 * @property {number} age
 * @property {number} grossMonthlySalary
 * @property {number} yearsWorked
 * @property {number} [pendingVacationDays]
 * @property {number} [proportionalBonusDays]
 * @property {string} creditHistory
 * @property {number} companySeniorityYears
 * @property {number} requestedAmount
 * @property {number} termMonths
 * @property {string} paymentFrequency
 * @property {number} [openingFeeRate]
 * @property {string} [startDate]
 */

/**
 * Resultado de búsqueda en la lista preautorizada.
 * @typedef {object} PreauthLookupResult
 * @property {boolean} found
 * @property {PreauthRejectReason} [reason]
 * @property {PreauthorizedEmployee} [employee]
 */

/**
 * Fila de la tabla de amortización.
 * @typedef {object} AmortizationRow
 * @property {number} number
 * @property {string|null} date
 * @property {number} openingBalance
 * @property {number} payment
 * @property {number} principal
 * @property {number} interest
 * @property {number} endingBalance
 */

/**
 * Body del endpoint POST /applications/evaluate.
 * @typedef {object} EvaluateApplicationRequest
 * @property {string} employerId
 * @property {string} employeeKey
 * @property {number} requestedAmount
 * @property {number} termMonths
 * @property {string} paymentFrequency
 * @property {number} [openingFeeRate]
 * @property {string} [startDate]
 * @property {string} [today] - Fecha de referencia para vigencia (YYYY-MM-DD)
 */

/**
 * Respuesta resumida de una evaluación (para el front).
 * @typedef {object} EvaluationSummary
 * @property {PayrollCreditDecision} decision
 * @property {RiskProfile} profile
 * @property {number} requestedAmount
 * @property {number} maxPrincipalByCapacity
 * @property {number} monthlyRate
 * @property {number} totalPaymentPerPeriod
 * @property {number} numberOfPayments
 * @property {PaymentFrequency} paymentFrequency
 */

module.exports = {};
