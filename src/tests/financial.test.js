'use strict';

const { pmt, pv } = require('../domain/financial');

describe('financial', () => {
  test('pmt y pv son inversas para el caso base quincenal', () => {
    const rate = 0.0225;
    const nper = 24;
    const principal = 50000;
    const payment = pmt(rate, nper, principal);
    const recovered = pv(rate, nper, payment);
    expect(payment).toBeCloseTo(2719.01, 1);
    expect(recovered).toBeCloseTo(principal, 0);
  });
});
