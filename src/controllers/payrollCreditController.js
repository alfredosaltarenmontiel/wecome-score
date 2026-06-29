'use strict';

/**
 * @file Controladores HTTP del flujo de credito de nomina.
 */

const service = require('../services/payrollCreditService');

/**
 * GET /onboarding/payroll-credit/preauthorization
 * @type {import('express').RequestHandler}
 */
async function getPreauthorization(req, res, next) {
  try {
    const { employerId, employeeKey, today } = req.query;
    const result = await service.getPreauthorization({ employerId, employeeKey, today });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /onboarding/payroll-credit/applications/evaluate
 * @type {import('express').RequestHandler}
 */
async function evaluateApplication(req, res, next) {
  try {
    const result = await service.evaluateApplication(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { getPreauthorization, evaluateApplication };
