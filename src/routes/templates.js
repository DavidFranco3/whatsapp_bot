import express from 'express';
import { z } from 'zod';
import { ApiError } from '../utils/errors.js';
import { resolveAuthorizedProjectId } from '../middleware/auth.js';

const attachmentSchema = z
  .object({
    url: z.string().url().optional(),
    base64: z.string().min(1).optional(),
    mimetype: z.string().max(120).optional(),
    filename: z.string().max(200).optional(),
    caption: z.string().max(1024).optional(),
  })
  .refine((m) => Boolean(m.url || m.base64), {
    message: 'Cada adjunto fijo debe incluir "url" o "base64".',
  });

const createTemplateSchema = z.object({
  slug: z.string().min(2).max(64),
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  category: z.string().max(60).optional(),
  tenantId: z.string().max(64).nullable().optional(),
  body: z.string().min(1).max(8000),
  requiredVariables: z.array(z.string()).optional(),
  sampleData: z.record(z.any()).optional(),
  defaultAttachments: z.array(attachmentSchema).max(5).optional(),
  active: z.boolean().optional(),
});

const upsertTemplateSchema = createTemplateSchema.omit({ slug: true }).extend({
  slug: z.string().min(2).max(64).optional(),
});

const previewSchema = z.object({
  tenantId: z.string().max(64).nullable().optional(),
  bodyOverride: z.string().max(8000).nullable().optional(),
  variables: z.record(z.any()).optional(),
});

const cloneSchema = z.object({
  sourceProjectId: z.string().min(2).max(64).optional(),
  sourceTenantId: z.string().max(64).nullable().optional(),
  targetTenantId: z.string().max(64).nullable().optional(),
});

export function createTemplatesRouter({ templateService, auth }) {
  const router = express.Router({ mergeParams: true });

  const resolveScopeProject = (req) => {
    const param = String(req.params.projectId || '').trim().toLowerCase();
    if (param === '_global') {
      if (req.auth?.role !== 'admin') {
        throw new ApiError(403, 'Solo el administrador puede gestionar plantillas globales (_global).', 'FORBIDDEN');
      }
      return '_global';
    }
    return resolveAuthorizedProjectId(req, param);
  };

  router.get('/', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId = resolveScopeProject(req);
      const tenantId = req.query.tenantId ? String(req.query.tenantId) : null;
      const includeGlobal = req.query.includeGlobal !== 'false';
      const templates = await templateService.listForProject(projectId, { tenantId, includeGlobal });
      res.json({ success: true, projectId, tenantId, templates });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId = resolveScopeProject(req);
      const payload = createTemplateSchema.parse(req.body);
      const saved = await templateService.upsert(projectId, payload.slug, payload);
      res.status(saved.created ? 201 : 200).json({ success: true, template: saved });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:slug', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId = resolveScopeProject(req);
      const tenantId = req.query.tenantId ? String(req.query.tenantId) : null;
      const exactOnly = req.query.exactOnly === 'true';
      const template = await templateService.resolve(projectId, req.params.slug, { tenantId, exactOnly });
      if (!template) {
        return res.status(404).json({
          success: false,
          error: `Plantilla '${req.params.slug}' no encontrada para '${projectId}'.`,
          code: 'TEMPLATE_NOT_FOUND',
        });
      }
      return res.json({ success: true, template });
    } catch (error) {
      return next(error);
    }
  });

  router.put('/:slug', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId = resolveScopeProject(req);
      const payload = upsertTemplateSchema.parse(req.body);
      const saved = await templateService.upsert(projectId, req.params.slug, payload);
      res.json({ success: true, template: saved });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/:slug', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId = resolveScopeProject(req);
      const tenantId = req.query.tenantId ? String(req.query.tenantId) : null;
      const deleted = await templateService.delete(projectId, req.params.slug, { tenantId });
      res.json({ success: true, deleted });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:slug/preview', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId = resolveScopeProject(req);
      const payload = previewSchema.parse(req.body || {});
      let vars = payload.variables;

      if (!vars || Object.keys(vars).length === 0) {
        const existing = await templateService.resolve(projectId, req.params.slug, {
          tenantId: payload.tenantId || null,
        });
        vars = existing?.sampleData || {};
      }

      const preview = await templateService.render({
        projectId,
        slug: req.params.slug,
        tenantId: payload.tenantId || null,
        variables: vars,
        bodyOverride: payload.bodyOverride ?? null,
        strictRequired: false,
      });

      res.json({ success: true, variablesUsed: vars, ...preview });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:slug/clone', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId = resolveScopeProject(req);
      const payload = cloneSchema.parse(req.body || {});
      const cloned = await templateService.clone(projectId, req.params.slug, {
        sourceProjectId: payload.sourceProjectId || '_global',
        sourceTenantId: payload.sourceTenantId || null,
        targetTenantId: payload.targetTenantId || null,
      });
      res.status(201).json({ success: true, template: cloned });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export function createTemplateTransferRouter({ templateService, auth }) {
  const router = express.Router();

  router.get('/export', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId =
        req.auth.role === 'project'
          ? req.auth.project.slug
          : req.query.project
            ? String(req.query.project).toLowerCase()
            : null;
      const bundle = await templateService.exportBundle({ projectId });
      res.json({ success: true, ...bundle });
    } catch (error) {
      next(error);
    }
  });

  router.post('/import', auth.requireAuth, async (req, res, next) => {
    try {
      const schema = z.object({
        templates: z.array(z.record(z.any())).min(1),
        overwrite: z.boolean().optional(),
      });
      const payload = schema.parse(req.body);
      const forceProjectId = req.auth.role === 'project' ? req.auth.project.slug : null;
      const summary = await templateService.importBundle({
        templates: payload.templates,
        overwrite: payload.overwrite ?? true,
        forceProjectId,
      });
      res.json({ success: true, ...summary });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
