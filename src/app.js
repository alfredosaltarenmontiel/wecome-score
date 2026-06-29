'use strict';

const express = require('express');
const payrollCreditRoutes = require('./routes/payrollCreditRoutes');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');

/**
 * Crea y configura la aplicacion Express del servicio wecome-score.
 * @returns {import('express').Express} Instancia de Express con rutas y manejo de errores.
 */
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
