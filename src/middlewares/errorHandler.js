'use strict';

/**
 * @file Manejo centralizado de errores HTTP para Express.
 */

/**
 * Error de aplicacion con codigo HTTP y codigo de negocio estable.
 */
class AppError extends Error {
  /**
   * @param {string} message Mensaje para el cliente.
   * @param {number} [statusCode=400] Codigo HTTP.
   * @param {string} [code='BAD_REQUEST'] Codigo de error estable.
   * @param {string[]|object} [details] Detalle adicional (ej. errores de validacion).
   */
  constructor(message, statusCode = 400, code = 'BAD_REQUEST', details = undefined) {
    super(message);
    this.name = 'AppError';
    /** @type {number} */
    this.statusCode = statusCode;
    /** @type {string} */
    this.code = code;
    /** @type {string[]|object|undefined} */
    this.details = details;
  }
}

/**
 * Middleware para rutas no encontradas (404).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: `Ruta no encontrada: ${req.method} ${req.originalUrl}` }
  });
}

/**
 * Middleware global de errores. Oculta detalles internos en errores 5xx.
 * @param {Error & { statusCode?: number, code?: string, details?: unknown }} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const payload = {
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: statusCode >= 500 ? 'Error interno del servicio' : err.message
    }
  };

  if (err.details) {
    payload.error.details = err.details;
  }

  if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json(payload);
}

module.exports = { AppError, notFoundHandler, errorHandler };
