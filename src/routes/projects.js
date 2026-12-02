import express from 'express';
import { z } from 'zod';
import { resolveAuthorizedProjectId } from '../middleware/auth.js';

const brandingSchema = z
  .object({
    companyName: z.string().max(120).optional(),
    signature: z.string().max(120).optional(),
    footer: z.string().max(300).optional(),
    website: z.string().max(250).optional(),
    supportPhone: z.string().max(30).optional(),
  })
  .optional();

const businessHoursSchema = z
  .object({
    enabled: z.boolean().optional(),
    start: z.string().regex(/^\d{1,2}:\d{2}$/).optional(),
    end: z.string().regex(/^\d{1,2}:\d{2}$/).optional(),
    days: z.array(z.number().int().min(0).max(6)).optional(),
    timezone: z.string().max(80).optional(),
  })
  .optional();

const createProjectSchema = z.object({
  slug: z.string().min(2).max(64),
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  sessionId: z.string().min(2).max(40).optional(),
  defaultCountryCode: z.string().min(1).max(5).optional(),
  active: z.boolean().optional(),
  branding: brandingSchema,
  businessHours: businessHoursSchema,
  rateLimitPerMinute: z.number().int().min(0).max(1000).optional(),
  webhookUrl: z.string().url().nullable().optional(),
});

const updateProjectSchema = createProjectSchema.omit({ slug: true }).partial();

export function createProjectsRouter({ projectService, templateService, auth }) {
  const router = express.Router();

  router.get('/', auth.requireAdmin, async (req, res, next) => {
    try {
      const revealKeys = ['1', 'true'].includes(String(req.query.revealKeys || '').toLowerCase());
      const projects = await projectService.list({ revealKeys });
      res.json({ success: true, projects });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', auth.requireAdmin, async (req, res, next) => {
    try {
      const payload = createProjectSchema.parse(req.body);
      const project = await projectService.create(payload);
      res.status(201).json({ success: true, project });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:projectId', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId = resolveAuthorizedProjectId(req, req.params.projectId);
      const project = await projectService.getBySlug(projectId);
      if (!project) {
        return res.status(404).json({
          success: false,
          error: `Proyecto '${projectId}' no encontrado.`,
          code: 'PROJECT_NOT_FOUND',
        });
      }
      const templates = await templateService.listForProject(projectId, { includeGlobal: true });
      return res.json({
        success: true,
        project,
        templatesCount: templates.length,
        customTemplatesCount: templates.filter((t) => t.projectId === projectId).length,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.put('/:projectId', auth.requireAdmin, async (req, res, next) => {
    try {
      const payload = updateProjectSchema.parse(req.body);
      const project = await projectService.update(req.params.projectId, payload);
      res.json({ success: true, project });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:projectId/rotate-key', auth.requireAdmin, async (req, res, next) => {
    try {
      const project = await projectService.rotateKey(req.params.projectId);
      res.json({ success: true, project });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/:projectId', auth.requireAdmin, async (req, res, next) => {
    try {
      const removed = await projectService.delete(req.params.projectId);
      const deletedTemplates = await templateService.deleteByProject(removed.slug);
      res.json({ success: true, deleted: removed, deletedTemplates });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
