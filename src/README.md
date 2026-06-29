# wecome-score

Motor de **score alternativo** para el producto de **Anticipo / Crédito de Nómina** de WECOME. Este servicio automatiza el proceso que hoy se realiza manualmente en Excel (`Credito de Nomina.xlsm`): evalúa si un empleado puede recibir un anticipo, calcula su perfil de riesgo (A/B/C/D), asigna tasa de interés, capacidad de pago, plazos y tabla de amortización.

Se despliega como **AWS Lambda** usando **Express** envuelto con `serverless-http`. El código fuente vive íntegramente en este directorio (`src/`).

---

## Tabla de contenidos

1. [Resumen del producto](#resumen-del-producto)
2. [Flujo de negocio](#flujo-de-negocio)
3. [Arquitectura](#arquitectura)
4. [Estructura del proyecto](#estructura-del-proyecto)
5. [Requisitos e instalación](#requisitos-e-instalación)
6. [Ejecución local](#ejecución-local)
7. [API HTTP](#api-http)
8. [Motor de evaluación](#motor-de-evaluación)
9. [Configuración versionada](#configuración-versionada)
10. [Lista preautorizada](#lista-preautorizada)
11. [Estados y decisiones](#estados-y-decisiones)
12. [Pruebas](#pruebas)
13. [Simuladores](#simuladores)
14. [Despliegue en AWS Lambda](#despliegue-en-aws-lambda)
15. [Migración a producción](#migración-a-producción)

---

## Resumen del producto

Un empleado regulado por una empresa afiliada puede solicitar un **anticipo de nómina** (recibir parte de su salario antes de la fecha de cobro). El servicio:

1. Verifica que el empleado esté en la **lista preautorizada** de su empresa (primer knockout).
2. Toma los **datos laborales fijos** de esa lista (no del front).
3. Combina con los **datos variables** de la solicitud (monto, plazo, frecuencia).
4. Ejecuta el **motor financiero**: score, rotación, perfil, capacidad, pricing y amortización.
5. Devuelve la decisión: aprobado o no, tasa, pago por periodo, plazos, etc.

**Principio clave:** el front no es la fuente de verdad de sueldo, edad, antigüedad ni historial crediticio. Esos datos provienen del core/backoffice vía lista preautorizada.

---

## Flujo de negocio

```text
Front envía employerId + employeeKey
            ↓
GET /preauthorization  →  ¿Existe, activo y vigente?
            ↓ sí
Front captura monto, plazo, frecuencia (solo datos variables)
            ↓
POST /applications/evaluate
            ↓
Consulta lista preautorizada + config del producto
            ↓
Motor: score → perfil → tasa → capacidad → pricing
            ↓
Respuesta: APPROVED | REVIEW_OR_REJECT_BY_CAPACITY | STOP_ONBOARDING
```

---

## Arquitectura

```text
index.js (handler Lambda / arranque local)
    └── app.js (Express)
            ├── GET  /health
            └── /onboarding/payroll-credit
                    ├── routes/payrollCreditRoutes.js
                    ├── controllers/payrollCreditController.js
                    ├── middlewares/validate.js
                    └── services/payrollCreditService.js
                            ├── repositories/preauthorizedEmployeeRepository.js
                            ├── repositories/productConfigRepository.js
                            └── domain/
                                    ├── preauthorizedEmployees.js
                                    ├── payrollCreditEngine.js
                                    └── financial.js
```

| Capa | Responsabilidad |
|------|-----------------|
| **routes / controllers** | HTTP, validación de entrada, respuestas JSON |
| **services** | Orquestación, trazabilidad, traducción de errores |
| **repositories** | Acceso a lista preautorizada y config del producto |
| **domain** | Lógica pura del motor (sin Express ni AWS) |
| **config** | Tablas versionadas locales para desarrollo |

---

## Estructura del proyecto

```text
src/
├── index.js                          # Handler Lambda + servidor local
├── app.js                            # Configuración Express
├── package.json
├── jest.config.js
├── config/
│   └── payrollCreditConfig.js        # Tablas y parámetros del producto
├── domain/
│   ├── financial.js                  # pmt, pv, amortización
│   ├── payrollCreditEngine.js        # Motor de score y pricing
│   └── preauthorizedEmployees.js     # Validación de lista preautorizada
├── repositories/
│   ├── preauthorizedEmployeeRepository.js
│   └── productConfigRepository.js
├── services/
│   └── payrollCreditService.js
├── controllers/
│   └── payrollCreditController.js
├── routes/
│   └── payrollCreditRoutes.js
├── middlewares/
│   ├── errorHandler.js
│   └── validate.js
├── tests/                            # Suite Jest (caso base + QA)
├── simulators/                       # Scripts de prueba manual
└── README.md
```

---

## Requisitos e instalación

- **Node.js** >= 24.x (runtime Lambda: `nodejs24.x`)
- **npm**

```bash
cd src
npm install
```

### Dependencias

| Paquete | Uso |
|---------|-----|
| `express` | Servidor HTTP |
| `serverless-http` | Adaptador Express → AWS Lambda |
| `jest` (dev) | Pruebas automatizadas |

---

## Ejecución local

```bash
cd src
npm run start:local
# o: node index.js
```

Por defecto escucha en `http://localhost:3000`. Puerto configurable:

```bash
PORT=4000 npm run start:local
```

Verificar que el servicio responde:

```bash
curl http://localhost:3000/health
```

---

## API HTTP

Base URL local: `http://localhost:3000`

En Lambda, la ruta base depende del API Gateway configurado en la infraestructura.

### `GET /health`

Comprobación de vida del servicio.

**Respuesta `200`:**

```json
{
  "status": "ok",
  "service": "wecome-score",
  "timestamp": "2026-06-29T22:37:42.066Z"
}
```

---

### `GET /onboarding/payroll-credit/preauthorization`

Consulta si un empleado puede iniciar el onboarding (knockout de lista preautorizada).

#### Query parameters

| Parámetro | Tipo | Requerido | Descripción |
|-----------|------|-----------|-------------|
| `employerId` | string | Sí | Identificador de la empresa afiliada |
| `employeeKey` | string | Sí | Número de empleado, RFC o CURP |
| `today` | string (YYYY-MM-DD) | No | Fecha de referencia para vigencia (útil en pruebas) |

#### Ejemplo

```bash
curl "http://localhost:3000/onboarding/payroll-credit/preauthorization?employerId=EMPRESA-ACME&employeeKey=EMP-001"
```

#### Respuesta — empleado encontrado (`200`)

```json
{
  "found": true,
  "canContinue": true,
  "employee": {
    "employeeNumber": "EMP-001",
    "applicantName": "marco",
    "employerId": "EMPRESA-ACME",
    "employerName": "Empresa ACME",
    "status": "ACTIVE"
  }
}
```

#### Respuesta — empleado no encontrado (`200`)

```json
{
  "found": false,
  "canContinue": false,
  "decision": "STOP_ONBOARDING",
  "reason": "EMPLOYEE_NOT_PREAUTHORIZED"
}
```

#### Otros motivos de rechazo (`reason`)

| Código | Significado |
|--------|-------------|
| `EMPLOYEE_NOT_PREAUTHORIZED` | No está en la lista de la empresa |
| `PREAUTHORIZATION_NOT_ACTIVE` | Estatus distinto de `ACTIVE` |
| `PREAUTHORIZATION_NOT_YET_VALID` | `validFrom` es posterior a hoy |
| `PREAUTHORIZATION_EXPIRED` | `validTo` es anterior a hoy |

#### Error de validación (`400`)

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Parametros invalidos",
    "details": ["employeeKey es requerido"]
  }
}
```

---

### `POST /onboarding/payroll-credit/applications/evaluate`

Evalúa una solicitud de crédito de nómina. Es el endpoint principal que consume el front tras confirmar al empleado.

#### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `employerId` | string | Sí | Empresa afiliada |
| `employeeKey` | string | Sí | Identificador del empleado |
| `requestedAmount` | number | Sí | Monto solicitado (> 0) |
| `termMonths` | integer | Sí | Plazo en meses (> 0) |
| `paymentFrequency` | string | Sí | `SEMANAL`, `QUINCENAL` o `MENSUAL` |
| `openingFeeRate` | number | No | Comisión de apertura (0–1). Default: 3% |
| `startDate` | string | No | Fecha inicio del crédito (YYYY-MM-DD) |
| `today` | string | No | Fecha de evaluación para vigencia (pruebas) |

#### Ejemplo — caso base (marco, perfil B)

```bash
curl -X POST http://localhost:3000/onboarding/payroll-credit/applications/evaluate \
  -H "Content-Type: application/json" \
  -d '{
    "employerId": "EMPRESA-ACME",
    "employeeKey": "EMP-001",
    "requestedAmount": 50000,
    "termMonths": 12,
    "paymentFrequency": "QUINCENAL",
    "openingFeeRate": 0.03,
    "startDate": "2026-03-31",
    "today": "2026-06-01"
  }'
```

#### Respuesta — aprobado (`200`)

```json
{
  "decision": "APPROVED",
  "canContinue": true,
  "summary": {
    "decision": "APPROVED",
    "profile": "B",
    "requestedAmount": 50000,
    "maxPrincipalByCapacity": 58388.27,
    "monthlyRate": 0.045,
    "totalPaymentPerPeriod": 2760.48,
    "numberOfPayments": 24,
    "paymentFrequency": "QUINCENAL"
  },
  "evaluation": { "...": "resultado completo del motor" },
  "trace": {
    "modelVersion": "PAYROLL_CREDIT_V1_DYNAMICORE",
    "employerId": "EMPRESA-ACME",
    "employeeKey": "EMP-001",
    "evaluatedAt": "2026-06-29T22:37:42.066Z",
    "input": { "...": "input usado por el motor" }
  }
}
```

El objeto `evaluation` incluye:

- `profile` — score consolidado, ajustado, rotación, sueldo neto, componentes, severance
- `capacity` — capacidad bruta, ajustada por rotación, monto máximo financiable
- `pricing` — tasas, pagos, seguros, IVA, comisión de apertura
- `amortizationSchedule` — tabla de amortización (capital + intereses por periodo)

#### Respuesta — capacidad insuficiente (`200`)

```json
{
  "decision": "REVIEW_OR_REJECT_BY_CAPACITY",
  "canContinue": false,
  "summary": {
    "decision": "REVIEW_OR_REJECT_BY_CAPACITY",
    "profile": "B",
    "requestedAmount": 200000,
    "maxPrincipalByCapacity": 58388.27
  }
}
```

#### Respuesta — empleado no preautorizado (`200`)

```json
{
  "decision": "STOP_ONBOARDING",
  "canContinue": false,
  "reason": "EMPLOYEE_NOT_PREAUTHORIZED"
}
```

#### Errores

| HTTP | Código | Cuándo |
|------|--------|--------|
| `400` | `VALIDATION_ERROR` | Payload o query inválidos |
| `404` | `NOT_FOUND` | Ruta inexistente |
| `422` | `UNSUPPORTED_FREQUENCY` | Frecuencia no reconocida por el motor |
| `422` | `UNSUPPORTED_CREDIT_HISTORY` | Historial crediticio no mapeado |
| `500` | `INTERNAL_ERROR` | Error no controlado |

---

## Motor de evaluación

Función principal: `evaluatePayrollCredit(input, config)` en `domain/payrollCreditEngine.js`.

### Entrada del motor (`input`)

Los datos laborales los arma el servicio desde la lista preautorizada. El front solo aporta los campos variables:

```js
{
  applicantName: 'marco',
  age: 44,
  grossMonthlySalary: 25000,
  yearsWorked: 8,
  companySeniorityYears: 10,
  creditHistory: 'Regular',
  pendingVacationDays: 0,
  proportionalBonusDays: 0,
  requestedAmount: 50000,
  termMonths: 12,
  paymentFrequency: 'QUINCENAL',
  openingFeeRate: 0.03,
  startDate: '2026-03-31'
}
```

### Pasos del cálculo

1. **Sueldo neto** — lookup en tabla `netSalaryTable` (equivalente a XLOOKUP del Excel).
2. **Finiquito y liquidación** — cálculo de indemnización neta con deducción ISR 28% y UMA.
3. **Cobertura X** — `liquidaciónNeta / montoSolicitado`.
4. **Score consolidado** — 4 componentes ponderados (menor = mejor):

   | Componente | Peso |
   |------------|------|
   | Antigüedad en puesto (meses) | 30% |
   | Historial crediticio | 30% |
   | Antigüedad de empresa | 10% |
   | Cobertura por liquidación | 30% |

5. **Probabilidad de rotación** — promedio de 3 tablas (edad, salario, antigüedad laboral).
6. **Score ajustado** — `scoreConsolidado × (1 + rotaciónPromedio)`.
7. **Perfil A/B/C/D** — según cortes del score ajustado.
8. **Capacidad de pago** — hasta 33% del sueldo neto anual, ajustada por rotación según perfil.
9. **Pricing** — tasa mensual por perfil, PMT, seguros por millar + IVA, comisión de apertura.
10. **Amortización** — tabla periodo a periodo.

### Tasas por perfil

| Perfil | Riesgo | Tasa mensual |
|--------|--------|--------------|
| A | Bajo | 3.5% |
| B | Medio-bajo | 4.5% |
| C | Medio | 5.5% |
| D | Alto | 6.5% |

### Caso base validado (Excel)

Empleado **marco**, sueldo bruto 25 000, 8 años trabajados, historial Regular, empresa 10 años, monto 50 000 / 12 meses / quincenal:

| Métrica | Valor esperado |
|---------|----------------|
| Decisión | `APPROVED` |
| Perfil | `B` |
| Sueldo neto mensual | 21 744 |
| Score consolidado | 1.30 |
| Rotación promedio | 0.23 |
| Score ajustado | 1.599 |
| Monto máx. por capacidad | 58 388.27 |
| Tasa mensual | 4.5% |
| Pago quincenal sin seguros | 2 719.01 |
| Pago quincenal con seguros + IVA | 2 760.48 |
| Comisión de apertura | 1 500 |
| Número de pagos | 24 |

> CAT y TIR **no** se calculan en este motor; deben resolverse en el módulo regulatorio del core.

---

## Configuración versionada

Archivo: `config/payrollCreditConfig.js`

Contiene todas las tablas del producto:

- Política general (IVA, UMA, deducción liquidación, ratio de endeudamiento).
- Tabla de sueldos netos (grilla 8 000 → 317 000).
- Tablas de rotación (edad, salario, antigüedad).
- Pesos de score, escalas de puntaje, cortes de perfil.
- Tasas por perfil, seguros por millar, frecuencias de pago.

En producción, `repositories/productConfigRepository.js` debe leer estas tablas desde el core/backoffice (DB) versionadas por producto, empresa y vigencia, sin cambiar la interfaz del motor.

```js
const productConfig = await productConfigRepository.getActiveConfig({
  productCode: 'PAYROLL_CREDIT',
  employerId,
  date: applicationDate
});
const result = evaluatePayrollCredit(engineInput, productConfig);
```

---

## Lista preautorizada

Archivo: `repositories/preauthorizedEmployeeRepository.js` (semilla local `SEED`).

Campos mínimos por empleado:

| Campo | Descripción |
|-------|-------------|
| `employeeNumber` / `rfc` / `curp` | Claves de búsqueda |
| `applicantName` | Nombre |
| `age` | Edad |
| `grossMonthlySalary` | Sueldo bruto mensual |
| `yearsWorked` | Años trabajados |
| `companySeniorityYears` | Antigüedad en la empresa |
| `creditHistory` | `Bueno`, `Regular`, `Debil`, `Malo` |
| `employerId` / `employerName` | Empresa afiliada |
| `validFrom` / `validTo` | Vigencia de la preautorización |
| `status` | `ACTIVE`, `INACTIVE`, `EXPIRED`, `BLOCKED` |

### Empleados de prueba (semilla local)

| Clave | Estatus | Uso en QA |
|-------|---------|-----------|
| `EMP-001` | Activo, vigente | Caso base (marco) |
| `EMP-002` | `INACTIVE` | Rechazo por estatus |
| `EMP-003` | Vigencia vencida | `PREAUTHORIZATION_EXPIRED` |
| `EMP-004` | Vigencia futura | `PREAUTHORIZATION_NOT_YET_VALID` |

Todos pertenecen a `employerId=EMPRESA-ACME`.

---

## Estados y decisiones

| Decisión | Significado |
|----------|-------------|
| `APPROVED` | Monto solicitado ≤ capacidad máxima financiable |
| `REVIEW_OR_REJECT_BY_CAPACITY` | Monto excede capacidad; revisión manual o rechazo |
| `STOP_ONBOARDING` | Empleado no preautorizado o con estatus/vigencia inválidos |

---

## Pruebas

```bash
cd src
npm test
```

Suite Jest con **24 pruebas** que cubren:

- Caso base del Excel (perfil B, montos, tasas, amortización).
- Perfiles A, B, C y D.
- Knockout de preautorización (activo, inactivo, vencido, futuro, no encontrado).
- Capacidad excedida y frecuencia no soportada.
- Que los datos laborales del motor provienen de la lista, no del request.

Archivos de prueba:

```text
tests/
├── payrollCreditEngine.test.js
├── preauthorizedEmployees.test.js
├── payrollCreditService.test.js
├── financial.test.js
└── helpers/fixtures.js      # Caso base reutilizable
```

---

## Simuladores

Scripts para validación manual rápida sin levantar el servidor HTTP.

### Motor directo (sin preautorización)

```bash
npm run simulate
```

Ejecuta `evaluatePayrollCredit` con el input del caso base y muestra el JSON completo en consola.

### Flujo con lista preautorizada

```bash
npm run simulate:preauth
```

Replica el flujo documentado:

1. Carga lista preautorizada.
2. Busca `EMP-001`.
3. Si pasa el knockout, construye el input y ejecuta el motor.
4. Imprime el resultado JSON.

---

## Despliegue en AWS Lambda

La infraestructura se define en la raíz del repositorio (fuera de `src/`):

| Archivo | Función |
|---------|---------|
| `template.yaml` | SAM/CloudFormation — runtime `nodejs24.x`, handler `index.handler` |
| `samconfig.toml` | Parámetros del stack (`wecome-score`) |
| `buildspec.yml` | Pipeline CI/CD (validate → build → deploy) |

SAM detecta `package.json` en `src/` e instala dependencias durante `sam build`.

```bash
# Desde la raíz del repo
sam validate
sam build
sam deploy --config-file samconfig.toml
```

Variables de entorno sensibles (credenciales DB, API keys) se configuran en AWS Lambda o en el equipo de infraestructura. **No** incluir archivos `.env` en el repositorio.

---

## Migración a producción

| Componente actual (local) | Producción |
|---------------------------|------------|
| `preauthorizedEmployeeRepository.SEED` | Tabla `preauthorized_employee` en core/DB |
| `payrollCreditConfig.js` | `product_config_version` + tablas configurables versionadas |
| `productConfigRepository.getActiveConfig` | Consulta DB por producto, empresa y fecha |

La interfaz de los módulos `domain/` y `services/` **no debe cambiar** al conectar producción; solo se sustituyen los repositorios.

### Trazabilidad mínima

Cada evaluación devuelve un objeto `trace` con:

- `modelVersion` — versión del modelo usado
- `employerId`, `employeeKey`
- `input` — datos exactos enviados al motor
- `evaluatedAt` — timestamp ISO

En producción conviene persistir además `product_config_version_id` y `preauthorized_list_id`.

---

## Referencia rápida de comandos

```bash
cd src
npm install              # Instalar dependencias
npm run start:local      # Servidor local (puerto 3000)
npm test                 # Ejecutar pruebas
npm run simulate         # Simulador motor directo
npm run simulate:preauth # Simulador con preautorización
```
