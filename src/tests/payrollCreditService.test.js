'use strict';

const service = require('../services/payrollCreditService');
const { EVALUATE_REQUEST, BASE_CASE_EXPECTED } = require('./helpers/fixtures');

describe('payrollCreditService', () => {
  test('preautorizacion: empleado activo y vigente', async () => {
    const result = await service.getPreauthorization({
      employerId: 'EMPRESA-ACME',
      employeeKey: 'EMP-001',
      today: '2026-06-01'
    });
    expect(result.found).toBe(true);
    expect(result.canContinue).toBe(true);
    expect(result.employee.employeeNumber).toBe('EMP-001');
  });

  test('preautorizacion: empleado no encontrado', async () => {
    const result = await service.getPreauthorization({
      employerId: 'EMPRESA-ACME',
      employeeKey: 'NOPE',
      today: '2026-06-01'
    });
    expect(result.decision).toBe('STOP_ONBOARDING');
    expect(result.reason).toBe('EMPLOYEE_NOT_PREAUTHORIZED');
  });

  test('preautorizacion: empleado inactivo', async () => {
    const result = await service.getPreauthorization({
      employerId: 'EMPRESA-ACME',
      employeeKey: 'EMP-002',
      today: '2026-06-01'
    });
    expect(result.reason).toBe('PREAUTHORIZATION_NOT_ACTIVE');
  });

  test('preautorizacion: vigencia futura', async () => {
    const result = await service.getPreauthorization({
      employerId: 'EMPRESA-ACME',
      employeeKey: 'EMP-004',
      today: '2026-06-01'
    });
    expect(result.reason).toBe('PREAUTHORIZATION_NOT_YET_VALID');
  });

  test('preautorizacion: vencido', async () => {
    const result = await service.getPreauthorization({
      employerId: 'EMPRESA-ACME',
      employeeKey: 'EMP-003',
      today: '2026-06-01'
    });
    expect(result.reason).toBe('PREAUTHORIZATION_EXPIRED');
  });

  test('evaluacion: monto dentro de capacidad -> APPROVED', async () => {
    const result = await service.evaluateApplication(EVALUATE_REQUEST);
    expect(result.decision).toBe('APPROVED');
    expect(result.canContinue).toBe(true);
    expect(result.summary.profile).toBe(BASE_CASE_EXPECTED.profile);
    expect(result.summary.maxPrincipalByCapacity).toBeCloseTo(BASE_CASE_EXPECTED.maxPrincipalByCapacity, 1);
    expect(result.summary.totalPaymentPerPeriod).toBeCloseTo(BASE_CASE_EXPECTED.paymentWithInsurance, 1);
  });

  test('evaluacion: monto superior a capacidad', async () => {
    const result = await service.evaluateApplication({
      ...EVALUATE_REQUEST,
      requestedAmount: 200000
    });
    expect(result.decision).toBe('REVIEW_OR_REJECT_BY_CAPACITY');
    expect(result.canContinue).toBe(false);
  });

  test('evaluacion: empleado no preautorizado detiene onboarding', async () => {
    const result = await service.evaluateApplication({
      ...EVALUATE_REQUEST,
      employeeKey: 'NOPE'
    });
    expect(result.decision).toBe('STOP_ONBOARDING');
    expect(result.reason).toBe('EMPLOYEE_NOT_PREAUTHORIZED');
  });

  test('evaluacion: frecuencia no soportada', async () => {
    await expect(
      service.evaluateApplication({ ...EVALUATE_REQUEST, paymentFrequency: 'DIARIO' })
    ).rejects.toMatchObject({ statusCode: 422, code: 'UNSUPPORTED_FREQUENCY' });
  });

  test('evaluacion usa datos laborales de la lista preautorizada (no del request)', async () => {
    const result = await service.evaluateApplication(EVALUATE_REQUEST);
    expect(result.trace.input.applicantName).toBe('marco');
    expect(result.trace.input.grossMonthlySalary).toBe(25000);
    expect(result.trace.input.age).toBe(44);
    expect(result.trace.employerId).toBe('EMPRESA-ACME');
    expect(result.trace.modelVersion).toBeTruthy();
  });
});
