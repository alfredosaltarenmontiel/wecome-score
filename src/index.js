'use strict';

/**
 * @file Punto de entrada para AWS Lambda y ejecucion local.
 */

const serverless = require('serverless-http');
const app = require('./app');

/** Handler exportado para AWS Lambda (template.yaml: index.handler). */
const handler = serverless(app);

module.exports.handler = handler;
module.exports.app = app;

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`wecome-score escuchando en http://localhost:${port}`);
  });
}
