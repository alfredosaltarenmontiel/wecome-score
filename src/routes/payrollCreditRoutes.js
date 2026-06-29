'use strict';

const express = require('express');
const controller = require('../controllers/payrollCreditController');
const { validatePreauthQuery, validateEvaluateBody } = require('../middlewares/validate');

const router = express.Router();

router.get('/preauthorization', validatePreauthQuery, controller.getPreauthorization);
router.post('/applications/evaluate', validateEvaluateBody, controller.evaluateApplication);

module.exports = router;
