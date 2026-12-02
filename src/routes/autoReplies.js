import express from 'express';
import { z } from 'zod';

const ruleSchema = z.object({
  name: z.string().min(2).max(120),
  sessionId: z.string().min(1).max(40).optional(),
  matchType: z.enum(['exact', 'contains', 'startsWith', 'regex', 'outside_hours']).optional(),
  keywords: z.array(z.string()).optional(),
  replyText: z.string().min(1).max(4000),
  businessHours: z
    .object({
      enabled: z.boolean().optional(),
      start: z.string().optional(),
      end: z.string().optional(),
      days: z.array(z.number().int().min(0).max(6)).optional(),
      timezone: z.string().optional(),
    })
    .nullable()
    .optional(),
  cooldownMinutes: z.number().int().min(0).max(10080).optional(),
  priority: z.number().int().min(1).max(1000).optional(),
  active: z.boolean().optional(),
});

export function createAutoRepliesRouter({ autoReplyService, auth }) {
  const router = express.Router();

  router.get('/', auth.requireAdmin, async (_req, res, next) => {
    try {
      const rules = await autoReplyService.list();
      res.json({ success: true, rules });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', auth.requireAdmin, async (req, res, next) => {
    try {
      const payload = ruleSchema.parse(req.body);
      const rule = await autoReplyService.create(payload);
      res.status(201).json({ success: true, rule });
    } catch (error) {
      next(error);
    }
  });

  router.put('/:id', auth.requireAdmin, async (req, res, next) => {
    try {
      const payload = ruleSchema.partial().parse(req.body);
      const rule = await autoReplyService.update(req.params.id, payload);
      res.json({ success: true, rule });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/:id', auth.requireAdmin, async (req, res, next) => {
    try {
      const deleted = await autoReplyService.delete(req.params.id);
      res.json({ success: true, deleted });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
