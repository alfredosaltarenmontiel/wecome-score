'use strict';

const {
  buildPreauthorizedEmployeeIndex,
  findPreauthorizedEmployee,
  buildPayrollCreditInputFromPreauthorizedEmployee
} = require('../domain/preauthorizedEmployees');

const SAMPLE_EMPLOYEE = {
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
};

describe('preauthorizedEmployees', () => {
  const index = buildPreauthorizedEmployeeIndex([SAMPLE_EMPLOYEE]);
  const today = new Date('2026-06-01T00:00:00.000Z');

  test('empleado activo y vigente permite continuar', () => {
    const lookup = findPreauthorizedEmployee(index, 'EMP-001', today);
    expect(lookup.found).toBe(true);
    expect(lookup.employee.applicantName).toBe('marco');
  });

  test('empleado no encontrado', () => {
    const lookup = findPreauthorizedEmployee(index, 'NOPE', today);
    expect(lookup.found).toBe(false);
    expect(lookup.reason).toBe('EMPLOYEE_NOT_PREAUTHORIZED');
  });

  test('empleado inactivo', () => {
    const inactiveIndex = buildPreauthorizedEmployeeIndex([
      { ...SAMPLE_EMPLOYEE, employeeNumber: 'EMP-X', status: 'INACTIVE' }
    ]);
    const lookup = findPreauthorizedEmployee(inactiveIndex, 'EMP-X', today);
    expect(lookup.found).toBe(false);
    expect(lookup.reason).toBe('PREAUTHORIZATION_NOT_ACTIVE');
  });

  test('empleado con vigencia futura', () => {
    const futureIndex = buildPreauthorizedEmployeeIndex([
      { ...SAMPLE_EMPLOYEE, employeeNumber: 'EMP-F', validFrom: '2027-01-01' }
    ]);
    const lookup = findPreauthorizedEmployee(futureIndex, 'EMP-F', today);
    expect(lookup.found).toBe(false);
    expect(lookup.reason).toBe('PREAUTHORIZATION_NOT_YET_VALID');
  });

  test('empleado vencido', () => {
    const expiredIndex = buildPreauthorizedEmployeeIndex([
      { ...SAMPLE_EMPLOYEE, employeeNumber: 'EMP-E', validTo: '2025-12-31' }
    ]);
    const lookup = findPreauthorizedEmployee(expiredIndex, 'EMP-E', today);
    expect(lookup.found).toBe(false);
    expect(lookup.reason).toBe('PREAUTHORIZATION_EXPIRED');
  });

  test('construye input del motor solo con datos laborales de la lista', () => {
    const input = buildPayrollCreditInputFromPreauthorizedEmployee(SAMPLE_EMPLOYEE, {
      requestedAmount: 50000,
      termMonths: 12,
      paymentFrequency: 'QUINCENAL'
    });
    expect(input.applicantName).toBe('marco');
    expect(input.grossMonthlySalary).toBe(25000);
    expect(input.yearsWorked).toBe(8);
    expect(input.requestedAmount).toBe(50000);
  });
});
