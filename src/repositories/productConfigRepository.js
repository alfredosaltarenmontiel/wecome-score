'use strict';

/**
 * @file Repositorio de configuracion del producto PAYROLL_CREDIT.
 */

const localConfig = require('../config/payrollCreditConfig');

/**
 * Obtiene la configuracion activa del producto para una evaluacion.
 * En desarrollo retorna payrollCreditConfig.js; en produccion debe consultar el core/DB.
 * @param {object} [params] Criterios de busqueda de configuracion.
 * @param {string} [params.productCode] Codigo del producto (default PAYROLL_CREDIT).
 * @param {string} [params.employerId] Empresa afiliada (reservado para config por empresa).
 * @param {Date} [params.date] Fecha de vigencia (reservado para versionado).
 * @returns {Promise<object>} Objeto de configuracion consumido por evaluatePayrollCredit.
 * @throws {Error} Si no existe configuracion para el productCode solicitado.
 */
async function getActiveConfig({ productCode = 'PAYROLL_CREDIT' } = {}) {
  if (productCode !== localConfig.productCode) {
    throw new Error(`Configuracion no encontrada para producto: ${productCode}`);
  }
  return localConfig;
}

module.exports = { getActiveConfig };
