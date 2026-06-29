'use strict';

const BASE_CASE_INPUT = {
  applicantName: 'marco',
  age: 44,
  grossMonthlySalary: 25000,
  yearsWorked: 8,
  pendingVacationDays: 0,
  proportionalBonusDays: 0,
  creditHistory: 'Regular',
  companySeniorityYears: 10,
  requestedAmount: 50000,
  termMonths: 12,
  paymentFrequency: 'QUINCENAL',
  openingFeeRate: 0.03,
  startDate: '2026-03-31'
};

const BASE_CASE_EXPECTED = {
  decision: 'APPROVED',
  profile: 'B',
  netMonthlySalary: 21744,
  consolidatedScore: 1.3,
  rotationAverage: 0.23,
  adjustedScore: 1.599,
  netLiquidation: 165008.7168,
  coverage: 3.300174336,
  maxPrincipalByCapacity: 58388.27,
  monthlyRate: 0.045,
  periodRate: 0.0225,
  numberOfPayments: 24,
  paymentNoInsurance: 2719.01,
  paymentWithInsurance: 2760.48,
  openingFee: 1500
};

const EVALUATE_REQUEST = {
  employerId: 'EMPRESA-ACME',
  employeeKey: 'EMP-001',
  requestedAmount: 50000,
  termMonths: 12,
  paymentFrequency: 'QUINCENAL',
  openingFeeRate: 0.03,
  startDate: '2026-03-31',
  today: '2026-06-01'
};

module.exports = { BASE_CASE_INPUT, BASE_CASE_EXPECTED, EVALUATE_REQUEST };
