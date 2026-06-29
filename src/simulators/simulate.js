'use strict';

const { evaluatePayrollCredit } = require('../domain/payrollCreditEngine');

const engineInput = {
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

const result = evaluatePayrollCredit(engineInput);

console.log(JSON.stringify(result, null, 2));
