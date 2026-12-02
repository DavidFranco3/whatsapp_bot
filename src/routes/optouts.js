import express from 'express';
import { z } from 'zod';

const createOptOutSchema = z.object({
  phone: z.union([z.string().min(7), z.number()]).transform((v) => String(v)),
  project: z.string().min(2).max(64).optional(),
  reason: z.string().max(300).optional(),
});

export function createOptOutsRouter({ optOutService, auth }) {
  const router = express.Router();

  router.get('/', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId =
        req.auth.role === 'project'
          ? req.auth.project.slug
          : req.query.project
            ? String(req.query.project).toLowerCase()
            : null;
      const search = req.query.search ? String(req.query.search) : '';
      const optouts = await optOutService.list({ projectId, search });
      res.json({ success: true, total: optouts.length, optouts });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', auth.requireAuth, async (req, res, next) => {
    try {
      const payload = createOptOutSchema.parse(req.body);
      const projectId =
        req.auth.role === 'project'
          ? req.auth.project.slug
          : payload.project || '_global';
      const record = await optOutService.add({
        phone: payload.phone,
        projectId,
        reason: payload.reason || 'Agregado manualmente',
        source: 'api',
      });
      res.status(201).json({ success: true, optout: record });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/:phoneOrId', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId =
        req.auth.role === 'project'
          ? req.auth.project.slug
          : req.query.project
            ? String(req.query.project).toLowerCase()
            : null;
      const removed = await optOutService.remove(decodeURIComponent(req.params.phoneOrId), projectId);
      res.json({ success: true, deleted: removed });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
