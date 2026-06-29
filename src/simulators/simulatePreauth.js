'use strict';

const { evaluatePayrollCredit } = require('../domain/payrollCreditEngine');
const {
  buildPreauthorizedEmployeeIndex,
  findPreauthorizedEmployee,
  buildPayrollCreditInputFromPreauthorizedEmployee
} = require('../domain/preauthorizedEmployees');

const preauthorizedEmployees = [
  {
    employeeNumber: 'EMP-001',
    rfc: 'XXXX000000XXX',
    applicantName: 'marco',
    age: 44,
    grossMonthlySalary: 25000,
    yearsWorked: 8,
    companySeniorityYears: 10,
    creditHistory: 'Regular',
    employerId: 'EMPRESA-ACME',
    employerName: 'Empresa ACME',
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    status: 'ACTIVE'
  }
];

const employeeIndex = buildPreauthorizedEmployeeIndex(preauthorizedEmployees);
const lookup = findPreauthorizedEmployee(employeeIndex, 'EMP-001', new Date('2026-06-01T00:00:00.000Z'));

if (!lookup.found) {
  console.log(JSON.stringify({ decision: 'STOP_ONBOARDING', reason: lookup.reason }, null, 2));
} else {
  const engineInput = buildPayrollCreditInputFromPreauthorizedEmployee(lookup.employee, {
    requestedAmount: 50000,
    termMonths: 12,
    paymentFrequency: 'QUINCENAL',
    openingFeeRate: 0.03,
    startDate: '2026-03-31'
  });

  console.log(JSON.stringify(evaluatePayrollCredit(engineInput), null, 2));
}
