import express from 'express';
import { z } from 'zod';
import { resolveAuthorizedProjectId } from '../middleware/auth.js';

const mediaSchema = z
  .object({
    url: z.string().url().optional(),
    base64: z.string().min(1).optional(),
    mimetype: z.string().max(120).optional(),
    filename: z.string().max(200).optional(),
    caption: z.string().max(1024).optional(),
  })
  .refine((m) => Boolean(m.url || m.base64), {
    message: 'Cada adjunto debe especificar "url" o "base64".',
  });

const sendMessageSchema = z.object({
  to: z.union([z.string().min(6), z.number()]).transform((v) => String(v)),
  project: z.string().min(2).max(64).optional(),
  tenantId: z.string().max(64).nullable().optional(),
  template: z.string().min(1).max(64).nullable().optional(),
  variables: z.record(z.any()).optional(),
  message: z.string().max(8000).nullable().optional(),
  media: mediaSchema.nullable().optional(),
  attachments: z.array(mediaSchema).max(10).optional(),
  sessionId: z.string().min(2).max(40).nullable().optional(),
  async: z.boolean().optional(),
  sendAt: z.string().nullable().optional(),
  ignoreBusinessHours: z.boolean().optional(),
  skipOptOutCheck: z.boolean().optional(),
  idempotencyKey: z.string().max(128).nullable().optional(),
  metadata: z.record(z.any()).nullable().optional(),
});

const sendBulkSchema = z.object({
  project: z.string().min(2).max(64).optional(),
  tenantId: z.string().max(64).nullable().optional(),
  template: z.string().min(1).max(64).nullable().optional(),
  message: z.string().max(8000).nullable().optional(),
  sessionId: z.string().min(2).max(40).nullable().optional(),
  sendAt: z.string().nullable().optional(),
  ignoreBusinessHours: z.boolean().optional(),
  recipients: z
    .array(
      z.object({
        to: z.union([z.string().min(6), z.number()]).transform((v) => String(v)),
        tenantId: z.string().max(64).nullable().optional(),
        template: z.string().min(1).max(64).nullable().optional(),
        variables: z.record(z.any()).optional(),
        message: z.string().max(8000).nullable().optional(),
        media: mediaSchema.nullable().optional(),
        attachments: z.array(mediaSchema).max(5).optional(),
        sendAt: z.string().nullable().optional(),
        idempotencyKey: z.string().max(128).nullable().optional(),
        metadata: z.record(z.any()).nullable().optional(),
      })
    )
    .min(1)
    .max(500),
});

const checkNumberSchema = z.object({
  phone: z.union([z.string().min(6), z.number()]).transform((v) => String(v)),
  project: z.string().min(2).max(64).optional(),
  sessionId: z.string().min(2).max(40).optional(),
});

export function createMessagesRouter({ config, projectService, whatsappManager, messageService, logService, queueStore, auth }) {
  const router = express.Router();

  router.post('/send', auth.requireAuth, async (req, res, next) => {
    try {
      const payload = sendMessageSchema.parse(req.body);
      const projectId = resolveAuthorizedProjectId(req, payload.project);
      const result = await messageService.sendMessage({
        ...payload,
        projectId,
      });

      const statusCode = (result.queued || result.scheduled) && !result.deduplicated ? 202 : 200;
      res.status(statusCode).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post('/send-bulk', auth.requireAuth, async (req, res, next) => {
    try {
      const payload = sendBulkSchema.parse(req.body);
      const projectId = resolveAuthorizedProjectId(req, payload.project);
      const result = await messageService.sendBulk({
        ...payload,
        projectId,
      });
      res.status(202).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.get('/queue', auth.requireAuth, async (req, res, next) => {
    try {
      const projectFilter =
        req.auth.role === 'project'
          ? req.auth.project.slug
          : req.query.project
            ? String(req.query.project).toLowerCase()
            : null;
      const sessionId = req.query.sessionId ? String(req.query.sessionId) : null;
      const jobs = await queueStore.list({ projectId: projectFilter, sessionId });
      res.json({ success: true, total: jobs.length, jobs });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/queue/:jobId', auth.requireAuth, async (req, res, next) => {
    try {
      const projectFilter = req.auth.role === 'project' ? req.auth.project.slug : null;
      const cancelled = await messageService.cancelQueuedJob(req.params.jobId, { projectId: projectFilter });
      res.json({ success: true, cancelled });
    } catch (error) {
      next(error);
    }
  });

  router.get('/batches/:batchId', auth.requireAuth, async (req, res, next) => {
    try {
      const batch = await logService.getBatch(req.params.batchId);
      if (!batch) {
        return res.status(404).json({
          success: false,
          error: `Lote '${req.params.batchId}' no encontrado.`,
          code: 'BATCH_NOT_FOUND',
        });
      }
      if (req.auth.role === 'project' && batch.projectId !== req.auth.project.slug) {
        return res.status(403).json({
          success: false,
          error: 'No tienes permiso para consultar este lote.',
          code: 'FORBIDDEN',
        });
      }
      return res.json({ success: true, batch });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/check-number', auth.requireAuth, async (req, res, next) => {
    try {
      const payload = checkNumberSchema.parse(req.body);
      let sessionId = payload.sessionId || config.defaultSessionId;
      let countryCode = config.defaultCountryCode;

      if (req.auth.role === 'project') {
        sessionId = payload.sessionId || req.auth.project.sessionId || config.defaultSessionId;
        countryCode = req.auth.project.defaultCountryCode || config.defaultCountryCode;
      } else if (payload.project) {
        const proj = await projectService.requireBySlug(payload.project);
        sessionId = payload.sessionId || proj.sessionId || config.defaultSessionId;
        countryCode = proj.defaultCountryCode || config.defaultCountryCode;
      }

      const check = await whatsappManager.checkNumber(sessionId, payload.phone, countryCode);
      res.json({ success: true, sessionId, ...check });
    } catch (error) {
      next(error);
    }
  });

  router.get('/logs', auth.requireAuth, async (req, res, next) => {
    try {
      const projectFilter =
        req.auth.role === 'project'
          ? req.auth.project.slug
          : req.query.project
            ? String(req.query.project).toLowerCase()
            : undefined;

      const result = await logService.queryLogs({
        project: projectFilter,
        tenantId: req.query.tenantId ? String(req.query.tenantId) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        template: req.query.template ? String(req.query.template) : undefined,
        to: req.query.to ? String(req.query.to) : undefined,
        batchId: req.query.batchId ? String(req.query.batchId) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : 50,
        offset: req.query.offset ? Number(req.query.offset) : 0,
      });

      res.json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  });

  router.get('/logs/:jobId', auth.requireAuth, async (req, res, next) => {
    try {
      const log = await logService.getLog(req.params.jobId);
      if (!log) {
        return res.status(404).json({
          success: false,
          error: `Registro de envío '${req.params.jobId}' no encontrado.`,
          code: 'LOG_NOT_FOUND',
        });
      }
      if (req.auth.role === 'project' && log.projectId !== req.auth.project.slug) {
        return res.status(403).json({
          success: false,
          error: 'No tienes permiso para consultar este registro.',
          code: 'FORBIDDEN',
        });
      }
      return res.json({ success: true, log });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
