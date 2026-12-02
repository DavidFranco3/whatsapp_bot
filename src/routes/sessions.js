import express from 'express';
import { z } from 'zod';
import { ApiError } from '../utils/errors.js';

const createSessionSchema = z.object({
  sessionId: z.string().min(2).max(40),
  label: z.string().max(100).optional(),
  autoStart: z.boolean().optional(),
  dailyLimit: z.number().int().min(0).max(50000).optional(),
  autoReconnect: z.boolean().optional(),
  simulateTyping: z.boolean().optional(),
});

const updateSettingsSchema = z.object({
  label: z.string().min(1).max(100).optional(),
  dailyLimit: z.number().int().min(0).max(50000).optional(),
  autoReconnect: z.boolean().optional(),
  simulateTyping: z.boolean().optional(),
});

export function createSessionsRouter({ whatsappManager, messageService, logService, auth }) {
  const router = express.Router();

  const assertCanReadSession = (req, sessionId) => {
    if (req.auth?.role === 'project' && req.auth.project.sessionId !== sessionId) {
      throw new ApiError(
        403,
        `El proyecto '${req.auth.project.slug}' no tiene asignada la sesión '${sessionId}'.`,
        'FORBIDDEN_SESSION'
      );
    }
  };

  router.get('/', auth.requireAdmin, async (_req, res, next) => {
    try {
      const sessions = await Promise.all(
        whatsappManager.listSessions().map(async (s) => ({
          ...s,
          queueSize: await messageService.getQueueSize(s.sessionId),
          sentToday: await logService.getDailySessionCount(s.sessionId),
        }))
      );
      res.json({ success: true, sessions });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', auth.requireAdmin, async (req, res, next) => {
    try {
      const payload = createSessionSchema.parse(req.body);
      const session = await whatsappManager.createSession(payload);
      res.status(201).json({
        success: true,
        session: {
          ...session,
          queueSize: await messageService.getQueueSize(session.sessionId),
          sentToday: await logService.getDailySessionCount(session.sessionId),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:sessionId/status', auth.requireAuth, async (req, res, next) => {
    try {
      const { sessionId } = req.params;
      assertCanReadSession(req, sessionId);
      const status = whatsappManager.getSessionStatus(sessionId);
      res.json({
        success: true,
        ...status,
        queueSize: await messageService.getQueueSize(sessionId),
        sentToday: await logService.getDailySessionCount(sessionId),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:sessionId/qr', auth.requireAuth, (req, res, next) => {
    try {
      const { sessionId } = req.params;
      assertCanReadSession(req, sessionId);
      const qrInfo = whatsappManager.getSessionQr(sessionId);
      res.json({ success: true, ...qrInfo });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:sessionId/groups', auth.requireAuth, async (req, res, next) => {
    try {
      const { sessionId } = req.params;
      assertCanReadSession(req, sessionId);
      const groups = await whatsappManager.listGroups(sessionId);
      res.json({ success: true, sessionId, groups });
    } catch (error) {
      next(error);
    }
  });

  router.put('/:sessionId/settings', auth.requireAdmin, async (req, res, next) => {
    try {
      const payload = updateSettingsSchema.parse(req.body);
      const session = await whatsappManager.updateSessionSettings(req.params.sessionId, payload);
      res.json({ success: true, session });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:sessionId/start', auth.requireAdmin, async (req, res, next) => {
    try {
      const status = await whatsappManager.startSession(req.params.sessionId);
      res.json({ success: true, ...status });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:sessionId/restart', auth.requireAdmin, async (req, res, next) => {
    try {
      const status = await whatsappManager.restartSession(req.params.sessionId);
      res.json({ success: true, ...status });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:sessionId/logout', auth.requireAdmin, async (req, res, next) => {
    try {
      const status = await whatsappManager.logoutSession(req.params.sessionId);
      res.json({ success: true, ...status });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/:sessionId', auth.requireAdmin, async (req, res, next) => {
    try {
      const result = await whatsappManager.deleteSession(req.params.sessionId);
      res.json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
