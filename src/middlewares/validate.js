'use strict';

const { AppError } = require('./errorHandler');

const SUPPORTED_FREQUENCIES = ['SEMANAL', 'QUINCENAL', 'MENSUAL'];

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function validatePreauthQuery(req, res, next) {
  const errors = [];
  const { employerId, employeeKey } = req.query;

  if (!isNonEmptyString(employerId)) errors.push('employerId es requerido');
  if (!isNonEmptyString(employeeKey)) errors.push('employeeKey es requerido');

  if (errors.length) return next(new AppError('Parametros invalidos', 400, 'VALIDATION_ERROR', errors));
  return next();
}

function validateEvaluateBody(req, res, next) {
  const errors = [];
  const body = req.body || {};

  if (!isNonEmptyString(body.employerId)) errors.push('employerId es requerido');
  if (!isNonEmptyString(body.employeeKey)) errors.push('employeeKey es requerido');
  if (!isPositiveNumber(body.requestedAmount)) errors.push('requestedAmount debe ser un numero mayor que 0');
  if (!Number.isInteger(body.termMonths) || body.termMonths <= 0) {
    errors.push('termMonths debe ser un entero mayor que 0');
  }
  if (!isNonEmptyString(body.paymentFrequency)) {
    errors.push('paymentFrequency es requerido');
  } else if (!SUPPORTED_FREQUENCIES.includes(body.paymentFrequency.trim().toUpperCase())) {
    errors.push(`paymentFrequency no soportada (use: ${SUPPORTED_FREQUENCIES.join(', ')})`);
  }
  if (body.openingFeeRate !== undefined) {
    if (typeof body.openingFeeRate !== 'number' || body.openingFeeRate < 0 || body.openingFeeRate > 1) {
      errors.push('openingFeeRate debe estar entre 0 y 1');
    }
  }

  if (errors.length) return next(new AppError('Payload invalido', 400, 'VALIDATION_ERROR', errors));
  return next();
}

module.exports = { validatePreauthQuery, validateEvaluateBody, SUPPORTED_FREQUENCIES };
