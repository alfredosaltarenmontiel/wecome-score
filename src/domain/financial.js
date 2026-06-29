'use strict';

/**
 * Pago periodico de una anualidad (equivalente a PMT de Excel).
 * @param {number} rate Tasa por periodo en decimal (ej. 0.0225 = 2.25%).
 * @param {number} nper Numero total de periodos de pago.
 * @param {number} pv Valor presente del prestamo (monto, positivo).
 * @returns {number} Cuota fija por periodo (positiva).
 * @throws {Error} Si nper es menor o igual a cero.
 */
function pmt(rate, nper, pv) {
  if (nper <= 0) throw new Error('pmt: nper debe ser mayor que 0');
  if (rate === 0) return pv / nper;
  return (pv * rate) / (1 - Math.pow(1 + rate, -nper));
}

/**
 * Valor presente de una anualidad (equivalente a PV de Excel).
 * @param {number} rate Tasa por periodo en decimal.
 * @param {number} nper Numero total de periodos.
 * @param {number} payment Pago fijo por periodo (positivo).
 * @returns {number} Monto maximo financiable dado el pago y la tasa.
 * @throws {Error} Si nper es menor o igual a cero.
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
 * Construye la tabla de amortizacion base (capital + intereses, sin seguros ni IVA).
 * @param {object} params Parametros del prestamo.
 * @param {number} params.rate Tasa de interes por periodo.
 * @param {number} params.numberOfPayments Cantidad de pagos.
 * @param {number} params.principal Monto del credito.
 * @param {string} [params.startDate] Fecha del primer pago (YYYY-MM-DD).
 * @param {number} [params.daysStep] Incremento en dias entre pagos (semanal/quincenal).
 * @param {number} [params.monthsStep] Incremento en meses entre pagos (mensual).
 * @returns {import('../jsdoc/types').AmortizationRow[]} Filas ordenadas por numero de pago.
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
