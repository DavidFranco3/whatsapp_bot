import { createApp } from './app.js';

const runtime = await createApp();
const { app, config, services, shutdown } = runtime;

const server = app.listen(config.port, config.host, async () => {
  const projects = await services.projectService.list();
  const baseUrl = `http://localhost:${config.port}`;

  console.log('');
  console.log('==============================================================');
  console.log('  WhatsApp Bot Multi-Project API (whatsapp-web.js)');
  console.log('==============================================================');
  console.log(`  URL API:       ${baseUrl}/api/v1`);
  console.log(`  Panel Web:     ${baseUrl}/panel`);
  console.log(`  Docs (Scalar): ${baseUrl}/docs`);
  console.log(`  Swagger UI:    ${baseUrl}/swagger`);
  console.log(`  OpenAPI JSON:  ${baseUrl}/openapi.json`);
  console.log(`  OpenAPI YAML:  ${baseUrl}/openapi.yaml`);
  console.log(`  Health Check:  ${baseUrl}/health`);
  console.log(`  Transporte:    ${config.whatsappTransport}`);
  console.log(`  Chrome:        ${config.chromeExecutablePath || 'Bundled / Auto'}`);
  console.log(`  Proyectos:     ${projects.length} registrados`);
  console.log('==============================================================');
  console.log('');
});

let shuttingDown = false;
async function handleSignal(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[Server] Señal ${signal} recibida. Cerrando sesiones de WhatsApp...`);
  server.close(async () => {
    await shutdown();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => handleSignal('SIGINT'));
process.on('SIGTERM', () => handleSignal('SIGTERM'));
