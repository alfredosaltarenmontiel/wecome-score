'use strict';

const localConfig = require('../config/payrollCreditConfig');

/**
 * Devuelve la configuracion activa del producto.
 *
 * Para desarrollo/pruebas retorna la configuracion local versionada. En
 * produccion esta capa debe leer las tablas configurables desde el core/backoffice
 * (por producto, empresa y fecha de vigencia) y construir el mismo objeto config.
 */
async function getActiveConfig({ productCode = 'PAYROLL_CREDIT' } = {}) {
  if (productCode !== localConfig.productCode) {
    throw new Error(`Configuracion no encontrada para producto: ${productCode}`);
  }
  return localConfig;
}

module.exports = { getActiveConfig };
