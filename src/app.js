import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { load as parseYaml } from 'js-yaml';
import swaggerUi from 'swagger-ui-express';
import { apiReference } from '@scalar/express-api-reference';

import { loadConfig } from './config/env.js';
import { ProjectService } from './services/projectService.js';
import { TemplateService } from './services/templateService.js';
import { LogService } from './services/logService.js';
import { QueueStore } from './services/queueStore.js';
import { OptOutService } from './services/optOutService.js';
import { WebhookService } from './services/webhookService.js';
import { AutoReplyService } from './services/autoReplyService.js';
import { MetricsService } from './services/metricsService.js';
import { WhatsAppManager } from './services/whatsappManager.js';
import { MessageService } from './services/messageService.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createSessionsRouter } from './routes/sessions.js';
import { createProjectsRouter } from './routes/projects.js';
import { createTemplatesRouter, createTemplateTransferRouter } from './routes/templates.js';
import { createMessagesRouter } from './routes/messages.js';
import { createOptOutsRouter } from './routes/optouts.js';
import { createAutoRepliesRouter } from './routes/autoReplies.js';
import { createMetricsRouter } from './routes/metrics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadOpenApiSpec() {
  const specPath = path.join(ROOT_DIR, 'openapi.yaml');
  const rawYaml = fs.readFileSync(specPath, 'utf8');
  return parseYaml(rawYaml);
}

export async function createApp(configOverrides = {}) {
  const config = loadConfig(configOverrides);
  const startedAt = Date.now();
  const baseOpenApiSpec = loadOpenApiSpec();

  const projectService = new ProjectService(config);
  const templateService = new TemplateService(config, projectService);
  const logService = new LogService(config);
  const queueStore = new QueueStore(config);
  const optOutService = new OptOutService(config);
  const webhookService = new WebhookService(config);
  const autoReplyService = new AutoReplyService(config);
  const whatsappManager = new WhatsAppManager(config);

  const messageService = new MessageService(config, {
    projectService,
    templateService,
    whatsappManager,
    logService,
    queueStore,
    optOutService,
    webhookService,
    autoReplyService,
  });

  await Promise.all([
    projectService.init(),
    templateService.init(),
    logService.init(),
    queueStore.init(),
    optOutService.init(),
    autoReplyService.init(),
  ]);

  // Init WhatsApp after hooks & stores are ready so persisted queue resumes immediately on 'ready'
  await whatsappManager.init();
  messageService.startScheduler();

  const metricsService = new MetricsService({
    logService,
    queueStore,
    whatsappManager,
    optOutService,
    projectService,
  });

  const auth = createAuthMiddleware(config, projectService);

  const app = express();
  app.disable('x-powered-by');

  const strictHelmet = helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  });

  const docsHelmet = helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  });

  app.use((req, res, next) => {
    if (req.path === '/docs' || req.path.startsWith('/docs/') || req.path === '/swagger' || req.path.startsWith('/swagger/')) {
      return docsHelmet(req, res, next);
    }
    return strictHelmet(req, res, next);
  });

  app.use(
    cors({
      origin: config.corsOrigins === '*' ? true : config.corsOrigins,
      credentials: true,
    })
  );

  app.use(express.json({ limit: config.jsonBodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: config.jsonBodyLimit }));

  // Public health check
  app.get('/health', async (_req, res) => {
    const sessions = await Promise.all(
      whatsappManager.listSessions().map(async (s) => ({
        sessionId: s.sessionId,
        status: s.status,
        connected: s.connected,
        queueSize: await messageService.getQueueSize(s.sessionId),
      }))
    );
    res.json({
      ok: true,
      service: 'whatsapp-bot-api',
      version: '1.1.0',
      transport: config.whatsappTransport,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      sessions,
    });
  });

  // OpenAPI 3.0.3 Spec (YAML & dynamic-host JSON)
  app.get('/openapi.yaml', (_req, res) => {
    res.type('text/yaml').sendFile(path.join(ROOT_DIR, 'openapi.yaml'));
  });

  app.get('/openapi.json', (req, res) => {
    const dynamicBaseUrl = `${req.protocol}://${req.get('host')}`;
    const specWithHost = {
      ...baseOpenApiSpec,
      servers: [{ url: dynamicBaseUrl, description: 'Servidor actual' }],
    };
    res.json(specWithHost);
  });

  // Interactive OpenAPI Docs: Scalar (/docs) & Swagger UI (/swagger)
  app.use(
    '/docs',
    apiReference({
      url: '/openapi.json',
      pageTitle: 'WhatsApp Bot API — Documentación OpenAPI',
      theme: 'default',
      darkMode: true,
      defaultHttpClient: {
        targetKey: 'php',
        clientKey: 'guzzle',
      },
    })
  );

  app.use(
    '/swagger',
    swaggerUi.serve,
    swaggerUi.setup(null, {
      customSiteTitle: 'WhatsApp Bot API — Swagger UI',
      swaggerOptions: {
        url: '/openapi.json',
        persistAuthorization: true,
      },
    })
  );

  // Built-in Web Admin Panel (/panel)
  const publicDir = path.join(ROOT_DIR, 'public');
  app.use('/panel', express.static(publicDir));
  app.get('/', (_req, res) => {
    res.redirect('/panel');
  });

  // REST API v1
  app.use('/api/v1/sessions', createSessionsRouter({ whatsappManager, messageService, logService, auth }));
  app.use('/api/v1/projects', createProjectsRouter({ projectService, templateService, auth }));
  app.use('/api/v1/projects/:projectId/templates', createTemplatesRouter({ templateService, auth }));
  app.use('/api/v1/templates', createTemplateTransferRouter({ templateService, auth }));
  app.use(
    '/api/v1/messages',
    createMessagesRouter({ config, projectService, whatsappManager, messageService, logService, queueStore, auth })
  );
  app.use('/api/v1/optouts', createOptOutsRouter({ optOutService, auth }));
  app.use('/api/v1/auto-replies', createAutoRepliesRouter({ autoReplyService, auth }));
  app.use('/api/v1/metrics', createMetricsRouter({ metricsService, auth }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return {
    app,
    config,
    services: {
      projectService,
      templateService,
      logService,
      queueStore,
      optOutService,
      webhookService,
      autoReplyService,
      metricsService,
      whatsappManager,
      messageService,
    },
    async shutdown() {
      messageService.stopScheduler();
      await whatsappManager.shutdownAll();
    },
  };
}
