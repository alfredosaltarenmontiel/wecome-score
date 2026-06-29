'use strict';

const service = require('../services/payrollCreditService');

async function getPreauthorization(req, res, next) {
  try {
    const { employerId, employeeKey, today } = req.query;
    const result = await service.getPreauthorization({ employerId, employeeKey, today });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function evaluateApplication(req, res, next) {
  try {
    const result = await service.evaluateApplication(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { getPreauthorization, evaluateApplication };
