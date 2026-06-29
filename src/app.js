'use strict';

const express = require('express');
const payrollCreditRoutes = require('./routes/payrollCreditRoutes');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');

function createApp() {
  const app = express();

  app.use(express.json());

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'wecome-score', timestamp: new Date().toISOString() });
  });

  app.use('/onboarding/payroll-credit', payrollCreditRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp();
module.exports.createApp = createApp;
