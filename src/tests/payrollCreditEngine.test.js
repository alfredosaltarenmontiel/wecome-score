'use strict';

const { evaluatePayrollCredit, EngineError } = require('../domain/payrollCreditEngine');
const { BASE_CASE_INPUT, BASE_CASE_EXPECTED } = require('./helpers/fixtures');

describe('payrollCreditEngine', () => {
  test('caso base del Excel (marco / perfil B / APPROVED)', () => {
    const result = evaluatePayrollCredit(BASE_CASE_INPUT);
    const exp = BASE_CASE_EXPECTED;

    expect(result.decision).toBe(exp.decision);
    expect(result.profile.profile).toBe(exp.profile);
    expect(result.profile.netMonthlySalary).toBeCloseTo(exp.netMonthlySalary, 2);
    expect(result.profile.consolidatedScore).toBeCloseTo(exp.consolidatedScore, 2);
    expect(result.profile.rotation.average).toBeCloseTo(exp.rotationAverage, 2);
    expect(result.profile.adjustedScore).toBeCloseTo(exp.adjustedScore, 2);
    expect(result.profile.severance.netLiquidation).toBeCloseTo(exp.netLiquidation, 2);
    expect(result.profile.severance.coverage).toBeCloseTo(exp.coverage, 4);
    expect(result.capacity.maxPrincipalByCapacity).toBeCloseTo(exp.maxPrincipalByCapacity, 1);
    expect(result.pricing.monthlyRate).toBeCloseTo(exp.monthlyRate, 4);
    expect(result.pricing.periodRate).toBeCloseTo(exp.periodRate, 4);
    expect(result.pricing.numberOfPayments).toBe(exp.numberOfPayments);
    expect(result.pricing.basePaymentWithoutInsurance).toBeCloseTo(exp.paymentNoInsurance, 1);
    expect(result.pricing.totalPaymentPerPeriod).toBeCloseTo(exp.paymentWithInsurance, 1);
    expect(result.pricing.openingFee).toBeCloseTo(exp.openingFee, 2);
    expect(result.amortizationSchedule).toHaveLength(24);
    expect(result.amortizationSchedule[23].endingBalance).toBe(0);
  });

  test('monto superior a capacidad -> REVIEW_OR_REJECT_BY_CAPACITY', () => {
    const result = evaluatePayrollCredit({ ...BASE_CASE_INPUT, requestedAmount: 200000 });
    expect(result.decision).toBe('REVIEW_OR_REJECT_BY_CAPACITY');
  });

  test('frecuencia no soportada lanza EngineError', () => {
    expect(() =>
      evaluatePayrollCredit({ ...BASE_CASE_INPUT, paymentFrequency: 'DIARIO' })
    ).toThrow(EngineError);
  });

  describe('perfiles A/B/C/D', () => {
    test('perfil A (mejor riesgo)', () => {
      const result = evaluatePayrollCredit({
        ...BASE_CASE_INPUT,
        age: 58,
        yearsWorked: 12,
        companySeniorityYears: 12,
        creditHistory: 'Bueno',
        requestedAmount: 10000
      });
      expect(result.profile.profile).toBe('A');
      expect(result.pricing.monthlyRate).toBeCloseTo(0.035, 4);
    });

    test('perfil B (caso base)', () => {
      const result = evaluatePayrollCredit(BASE_CASE_INPUT);
      expect(result.profile.profile).toBe('B');
      expect(result.pricing.monthlyRate).toBeCloseTo(0.045, 4);
    });

    test('perfil C (riesgo medio)', () => {
      const result = evaluatePayrollCredit({
        ...BASE_CASE_INPUT,
        age: 40,
        yearsWorked: 5,
        companySeniorityYears: 4,
        creditHistory: 'Regular',
        requestedAmount: 30000
      });
      expect(result.profile.profile).toBe('C');
      expect(result.pricing.monthlyRate).toBeCloseTo(0.055, 4);
    });

    test('perfil D (mayor riesgo)', () => {
      const result = evaluatePayrollCredit({
        ...BASE_CASE_INPUT,
        age: 20,
        grossMonthlySalary: 12000,
        yearsWorked: 0.5,
        companySeniorityYears: 1,
        creditHistory: 'Malo',
        requestedAmount: 80000
      });
      expect(result.profile.profile).toBe('D');
      expect(result.pricing.monthlyRate).toBeCloseTo(0.065, 4);
    });
  });
});
