'use strict';

/**
 * Pago periodico de una anualidad (equivalente a PMT de Excel).
 * @param {number} rate  Tasa por periodo (decimal).
 * @param {number} nper  Numero de periodos.
 * @param {number} pv    Valor presente (monto del prestamo, positivo).
 * @returns {number} Pago por periodo (positivo).
 */
function pmt(rate, nper, pv) {
  if (nper <= 0) throw new Error('pmt: nper debe ser mayor que 0');
  if (rate === 0) return pv / nper;
  return (pv * rate) / (1 - Math.pow(1 + rate, -nper));
}

/**
 * Valor presente de una anualidad (equivalente a PV de Excel).
 * @param {number} rate    Tasa por periodo (decimal).
 * @param {number} nper    Numero de periodos.
 * @param {number} payment Pago por periodo (positivo).
 * @returns {number} Valor presente (positivo).
 */
function pv(rate, nper, payment) {
  if (nper <= 0) throw new Error('pv: nper debe ser mayor que 0');
  if (rate === 0) return payment * nper;
  return (payment * (1 - Math.pow(1 + rate, -nper))) / rate;
}

function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function addMonths(date, months) {
  const d = new Date(date.getTime());
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

function nextPaymentDate(date, { daysStep, monthsStep }) {
  if (daysStep) return addDays(date, daysStep);
  if (monthsStep) return addMonths(date, monthsStep);
  return date;
}

/**
 * Construye la tabla de amortizacion base (capital + intereses, sin seguros).
 * @param {object} params
 * @param {number} params.rate         Tasa por periodo.
 * @param {number} params.numberOfPayments Numero de pagos.
 * @param {number} params.principal    Monto del prestamo.
 * @param {string} [params.startDate]  Fecha de inicio (YYYY-MM-DD).
 * @param {number} [params.daysStep]   Dias entre pagos (semanal/quincenal).
 * @param {number} [params.monthsStep] Meses entre pagos (mensual).
 * @returns {Array<object>} Filas de la tabla de amortizacion.
 */
function buildAmortizationSchedule({ rate, numberOfPayments, principal, startDate, daysStep, monthsStep }) {
  const payment = pmt(rate, numberOfPayments, principal);
  const schedule = [];
  let balance = principal;
  let date = startDate ? new Date(`${startDate}T00:00:00.000Z`) : null;

  for (let n = 1; n <= numberOfPayments; n += 1) {
    const interest = balance * rate;
    let principalPaid = payment - interest;
    let endingBalance = balance - principalPaid;

    // Ajuste de redondeo en el ultimo pago para cerrar el saldo en 0.
    if (n === numberOfPayments) {
      principalPaid += endingBalance;
      endingBalance = 0;
    }

    if (date) date = nextPaymentDate(date, { daysStep, monthsStep });

    schedule.push({
      number: n,
      date: date ? date.toISOString().slice(0, 10) : null,
      openingBalance: balance,
      payment: n === numberOfPayments ? interest + principalPaid : payment,
      principal: principalPaid,
      interest,
      endingBalance
    });

    balance = endingBalance;
  }

  return schedule;
}

module.exports = { pmt, pv, buildAmortizationSchedule };
