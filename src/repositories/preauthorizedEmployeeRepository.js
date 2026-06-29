'use strict';

const { normalizeEmployeeKey } = require('../domain/preauthorizedEmployees');

/**
 * Origen de la lista preautorizada.
 *
 * Para desarrollo/pruebas vive como semilla local. En produccion esta capa debe
 * consultar el core/backoffice (DB) sin cambiar la interfaz publica del modulo.
 */
const SEED = [
  {
    employeeNumber: 'EMP-001',
    rfc: 'XXXX000000XXX',
    applicantName: 'marco',
    age: 44,
    grossMonthlySalary: 25000,
    yearsWorked: 8,
    companySeniorityYears: 10,
    creditHistory: 'Regular',
    pendingVacationDays: 0,
    proportionalBonusDays: 0,
    employerId: 'EMPRESA-ACME',
    employerName: 'Empresa ACME',
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    status: 'ACTIVE'
  },
  {
    employeeNumber: 'EMP-002',
    applicantName: 'Empleado Inactivo',
    age: 30,
    grossMonthlySalary: 18000,
    yearsWorked: 2,
    companySeniorityYears: 3,
    creditHistory: 'Bueno',
    employerId: 'EMPRESA-ACME',
    employerName: 'Empresa ACME',
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    status: 'INACTIVE'
  },
  {
    employeeNumber: 'EMP-003',
    applicantName: 'Empleado Vencido',
    age: 38,
    grossMonthlySalary: 32000,
    yearsWorked: 6,
    companySeniorityYears: 7,
    creditHistory: 'Bueno',
    employerId: 'EMPRESA-ACME',
    employerName: 'Empresa ACME',
    validFrom: '2025-01-01',
    validTo: '2025-12-31',
    status: 'ACTIVE'
  },
  {
    employeeNumber: 'EMP-004',
    applicantName: 'Empleado Futuro',
    age: 41,
    grossMonthlySalary: 40000,
    yearsWorked: 9,
    companySeniorityYears: 9,
    creditHistory: 'Bueno',
    employerId: 'EMPRESA-ACME',
    employerName: 'Empresa ACME',
    validFrom: '2027-01-01',
    validTo: '2027-12-31',
    status: 'ACTIVE'
  }
];

function normalizeEmployerId(value) {
  return String(value || '').trim().toUpperCase();
}

/**
 * Obtiene todos los empleados preautorizados de una empresa afiliada.
 * @param {string} employerId Identificador de la empresa.
 * @returns {Promise<import('../jsdoc/types').PreauthorizedEmployee[]>}
 */
async function findRowsByEmployer(employerId) {
  const target = normalizeEmployerId(employerId);
  if (!target) return [];
  return SEED.filter((row) => normalizeEmployerId(row.employerId) === target);
}

/**
 * Busca un empleado por clave sin validar estatus ni vigencia.
 * @param {object} params Parametros de busqueda.
 * @param {string} params.employerId Empresa afiliada.
 * @param {string} params.employeeKey Numero de empleado, RFC o CURP.
 * @returns {Promise<import('../jsdoc/types').PreauthorizedEmployee|null>}
 */
async function findRaw({ employerId, employeeKey }) {
  const rows = await findRowsByEmployer(employerId);
  const key = normalizeEmployeeKey(employeeKey);
  return (
    rows.find((row) =>
      [row.employeeNumber, row.curp, row.rfc]
        .map(normalizeEmployeeKey)
        .includes(key)
    ) || null
  );
}

module.exports = { findRowsByEmployer, findRaw, SEED };
