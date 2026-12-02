import path from 'node:path';
import Handlebars from 'handlebars';
import { JsonStore } from '../storage/jsonStore.js';
import { createInitialTemplates } from '../seeds/defaultData.js';
import { ApiError } from '../utils/errors.js';

function createHandlebarsInstance() {
  const hbs = Handlebars.create();

  hbs.registerHelper('currency', (value, currencyCode = 'MXN') => {
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value ?? '$0.00');
    const code = typeof currencyCode === 'string' && currencyCode.length === 3 ? currencyCode : 'MXN';
    try {
      return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: code,
        minimumFractionDigits: 2,
      }).format(num);
    } catch {
      return `$${num.toFixed(2)} ${code}`;
    }
  });

  hbs.registerHelper('date', (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return new Intl.DateTimeFormat('es-MX', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  });

  hbs.registerHelper('upper', (value) => String(value ?? '').toUpperCase());
  hbs.registerHelper('lower', (value) => String(value ?? '').toLowerCase());
  hbs.registerHelper('default', (value, fallback) => {
    if (value === undefined || value === null || value === '') {
      return fallback ?? '';
    }
    return value;
  });
  hbs.registerHelper('count', (value) => (Array.isArray(value) ? value.length : 0));
  hbs.registerHelper('eq', (a, b) => a === b);
  hbs.registerHelper('neq', (a, b) => a !== b);
  hbs.registerHelper('gt', (a, b) => Number(a) > Number(b));
  hbs.registerHelper('gte', (a, b) => Number(a) >= Number(b));
  hbs.registerHelper('lt', (a, b) => Number(a) < Number(b));
  hbs.registerHelper('lte', (a, b) => Number(a) <= Number(b));
  hbs.registerHelper('and', (...args) => args.slice(0, -1).every(Boolean));
  hbs.registerHelper('or', (...args) => args.slice(0, -1).some(Boolean));

  return hbs;
}

const HELPER_NAMES = new Set([
  'if',
  'unless',
  'each',
  'with',
  'lookup',
  'log',
  'currency',
  'date',
  'upper',
  'lower',
  'default',
  'count',
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'and',
  'or',
  'this',
]);

export function extractTemplateVariables(body) {
  const vars = new Set();
  try {
    const ast = Handlebars.parse(body || '');
    const visit = (node) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'PathExpression' && node.original && !node.data) {
        const clean = node.original.replace(/^this\./, '');
        const root = clean.split('.')[0];
        if (root && !HELPER_NAMES.has(root) && root !== 'project') {
          vars.add(clean);
        }
      }
      for (const key of Object.keys(node)) {
        const child = node[key];
        if (Array.isArray(child)) {
          child.forEach(visit);
        } else if (child && typeof child === 'object') {
          visit(child);
        }
      }
    };
    visit(ast);
  } catch {
    // Syntax errors are caught on compile
  }
  return Array.from(vars);
}

function getByPath(obj, dotPath) {
  if (!obj || typeof obj !== 'object') return undefined;
  return dotPath.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function normalizeScopeTenant(tenantId) {
  if (tenantId === undefined || tenantId === null || String(tenantId).trim() === '') {
    return null;
  }
  return String(tenantId).trim().toLowerCase();
}

function makeTemplateId(projectId, tenantId, slug) {
  return `${projectId}::${tenantId || 'default'}::${slug}`;
}

export class TemplateService {
  constructor(config, projectService) {
    this.config = config;
    this.projectService = projectService;
    this.hbs = createHandlebarsInstance();
    this.store = new JsonStore(
      path.join(config.dataDir, 'templates.json'),
      () => ({ templates: createInitialTemplates() })
    );
  }

  async init() {
    await this.store.ensureLoaded();
  }

  validateBodySyntax(body) {
    try {
      const compiled = this.hbs.compile(body, { noEscape: true });
      Handlebars.parse(body);
      return compiled;
    } catch (error) {
      throw new ApiError(400, `Error de sintaxis en la plantilla Handlebars: ${error.message}`, 'INVALID_TEMPLATE_SYNTAX');
    }
  }

  async listForProject(projectId, { tenantId = null, includeGlobal = true } = {}) {
    const normalizedProject = String(projectId).trim().toLowerCase();
    const normalizedTenant = normalizeScopeTenant(tenantId);

    if (normalizedProject !== '_global') {
      await this.projectService.requireBySlug(normalizedProject);
    }

    const { templates } = await this.store.read();
    const bySlug = new Map();

    if (includeGlobal && normalizedProject !== '_global') {
      for (const tpl of templates) {
        if (tpl.projectId === '_global' && tpl.tenantId === null) {
          bySlug.set(tpl.slug, {
            ...tpl,
            defaultAttachments: tpl.defaultAttachments || [],
            resolvedScope: 'global',
            inheritedFrom: '_global',
            isOverride: false,
            detectedVariables: extractTemplateVariables(tpl.body),
          });
        }
      }
    }

    for (const tpl of templates) {
      if (tpl.projectId === normalizedProject && tpl.tenantId === null) {
        const hadGlobal = bySlug.has(tpl.slug);
        bySlug.set(tpl.slug, {
          ...tpl,
          defaultAttachments: tpl.defaultAttachments || [],
          resolvedScope: normalizedProject === '_global' ? 'global' : 'project',
          inheritedFrom: null,
          isOverride: hadGlobal,
          detectedVariables: extractTemplateVariables(tpl.body),
        });
      }
    }

    if (normalizedTenant) {
      for (const tpl of templates) {
        if (tpl.projectId === normalizedProject && tpl.tenantId === normalizedTenant) {
          bySlug.set(tpl.slug, {
            ...tpl,
            defaultAttachments: tpl.defaultAttachments || [],
            resolvedScope: `tenant:${normalizedTenant}`,
            inheritedFrom: null,
            isOverride: true,
            detectedVariables: extractTemplateVariables(tpl.body),
          });
        }
      }
    }

    return Array.from(bySlug.values()).sort((a, b) => a.slug.localeCompare(b.slug));
  }

  async resolve(projectId, slug, { tenantId = null, exactOnly = false } = {}) {
    const normalizedProject = String(projectId).trim().toLowerCase();
    const normalizedSlug = String(slug).trim().toLowerCase();
    const normalizedTenant = normalizeScopeTenant(tenantId);
    const { templates } = await this.store.read();

    const decorate = (tpl, resolvedScope, inheritedFrom) => ({
      ...tpl,
      defaultAttachments: tpl.defaultAttachments || [],
      resolvedScope,
      inheritedFrom,
      detectedVariables: extractTemplateVariables(tpl.body),
    });

    if (normalizedTenant) {
      const tenantMatch = templates.find(
        (t) => t.projectId === normalizedProject && t.tenantId === normalizedTenant && t.slug === normalizedSlug
      );
      if (tenantMatch) return decorate(tenantMatch, `tenant:${normalizedTenant}`, null);
      if (exactOnly) return null;
    }

    const projectMatch = templates.find(
      (t) => t.projectId === normalizedProject && t.tenantId === null && t.slug === normalizedSlug
    );
    if (projectMatch) {
      return decorate(projectMatch, normalizedProject === '_global' ? 'global' : 'project', null);
    }

    if (exactOnly || normalizedProject === '_global') return null;

    const globalMatch = templates.find(
      (t) => t.projectId === '_global' && t.tenantId === null && t.slug === normalizedSlug
    );
    if (globalMatch) return decorate(globalMatch, 'global', '_global');

    return null;
  }

  async upsert(projectId, slug, input) {
    const normalizedProject = String(projectId).trim().toLowerCase();
    const normalizedSlug = String(slug || input.slug || '').trim().toLowerCase();
    const normalizedTenant = normalizeScopeTenant(input.tenantId);

    if (normalizedProject !== '_global') {
      await this.projectService.requireBySlug(normalizedProject);
    }

    if (!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(normalizedSlug)) {
      throw new ApiError(
        400,
        'El slug de la plantilla debe usar minúsculas, números, guiones o guiones bajos (2-64 caracteres).',
        'INVALID_TEMPLATE_SLUG'
      );
    }

    this.validateBodySyntax(input.body);

    const now = new Date().toISOString();
    const id = makeTemplateId(normalizedProject, normalizedTenant, normalizedSlug);

    const saved = await this.store.update((draft) => {
      const idx = draft.templates.findIndex((t) => t.id === id);
      const existing = idx >= 0 ? draft.templates[idx] : null;

      const record = {
        id,
        projectId: normalizedProject,
        tenantId: normalizedTenant,
        slug: normalizedSlug,
        name: (input.name || existing?.name || normalizedSlug).trim(),
        description: (input.description ?? existing?.description ?? '').trim(),
        category: (input.category || existing?.category || 'general').trim(),
        body: input.body,
        requiredVariables: Array.isArray(input.requiredVariables)
          ? input.requiredVariables
          : existing?.requiredVariables || [],
        sampleData:
          input.sampleData !== undefined && typeof input.sampleData === 'object'
            ? input.sampleData
            : existing?.sampleData || {},
        defaultAttachments: Array.isArray(input.defaultAttachments)
          ? input.defaultAttachments
          : existing?.defaultAttachments || [],
        active: input.active !== undefined ? Boolean(input.active) : existing?.active ?? true,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      if (idx >= 0) {
        draft.templates[idx] = record;
      } else {
        draft.templates.push(record);
      }

      return { record, created: idx === -1 };
    });

    return {
      ...saved.record,
      created: saved.created,
      detectedVariables: extractTemplateVariables(saved.record.body),
    };
  }

  async delete(projectId, slug, { tenantId = null } = {}) {
    const normalizedProject = String(projectId).trim().toLowerCase();
    const normalizedSlug = String(slug).trim().toLowerCase();
    const normalizedTenant = normalizeScopeTenant(tenantId);
    const id = makeTemplateId(normalizedProject, normalizedTenant, normalizedSlug);

    return this.store.update((draft) => {
      const idx = draft.templates.findIndex((t) => t.id === id);
      if (idx === -1) {
        throw new ApiError(
          404,
          `Plantilla '${normalizedSlug}' no encontrada en el alcance solicitado.`,
          'TEMPLATE_NOT_FOUND'
        );
      }
      const [removed] = draft.templates.splice(idx, 1);
      return removed;
    });
  }

  async deleteByProject(projectId) {
    const normalizedProject = String(projectId).trim().toLowerCase();
    return this.store.update((draft) => {
      const before = draft.templates.length;
      draft.templates = draft.templates.filter((t) => t.projectId !== normalizedProject);
      return before - draft.templates.length;
    });
  }

  async clone(targetProjectId, slug, { sourceProjectId = '_global', sourceTenantId = null, targetTenantId = null } = {}) {
    const source = await this.resolve(sourceProjectId, slug, { tenantId: sourceTenantId });
    if (!source) {
      throw new ApiError(404, `Plantilla origen '${slug}' no encontrada en '${sourceProjectId}'.`, 'TEMPLATE_NOT_FOUND');
    }

    return this.upsert(targetProjectId, slug, {
      name: source.name,
      description: source.description,
      category: source.category,
      tenantId: targetTenantId,
      body: source.body,
      requiredVariables: source.requiredVariables,
      sampleData: source.sampleData,
      defaultAttachments: source.defaultAttachments || [],
      active: source.active,
    });
  }

  /**
   * Exports all templates (or only those of a single project) as a portable JSON bundle.
   */
  async exportBundle({ projectId = null } = {}) {
    const { templates } = await this.store.read();
    const filtered = projectId
      ? templates.filter((t) => t.projectId === String(projectId).trim().toLowerCase())
      : templates;

    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      projectId: projectId || null,
      count: filtered.length,
      templates: filtered,
    };
  }

  /**
   * Imports a template bundle safely (validates Handlebars syntax and project scoping).
   */
  async importBundle({ templates = [], overwrite = true, forceProjectId = null } = {}) {
    if (!Array.isArray(templates) || templates.length === 0) {
      throw new ApiError(400, 'El paquete de importación debe incluir un arreglo "templates" no vacío.', 'EMPTY_IMPORT');
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const item of templates) {
      const targetProject = forceProjectId ? String(forceProjectId).trim().toLowerCase() : String(item.projectId || '').trim().toLowerCase();
      const targetSlug = String(item.slug || '').trim().toLowerCase();
      if (!targetProject || !targetSlug || !item.body) {
        skipped += 1;
        continue;
      }

      // Skip templates referencing a project that doesn't exist yet (unless _global)
      if (targetProject !== '_global') {
        const proj = await this.projectService.getBySlug(targetProject);
        if (!proj) {
          skipped += 1;
          continue;
        }
      }

      const existing = await this.resolve(targetProject, targetSlug, {
        tenantId: item.tenantId || null,
        exactOnly: true,
      });

      if (existing && !overwrite) {
        skipped += 1;
        continue;
      }

      const result = await this.upsert(targetProject, targetSlug, {
        name: item.name || targetSlug,
        description: item.description || '',
        category: item.category || 'general',
        tenantId: item.tenantId || null,
        body: item.body,
        requiredVariables: item.requiredVariables || [],
        sampleData: item.sampleData || {},
        defaultAttachments: item.defaultAttachments || [],
        active: item.active !== undefined ? item.active : true,
      });

      if (result.created) created += 1;
      else updated += 1;
    }

    return { created, updated, skipped, total: templates.length };
  }

  async render({ projectId, slug, tenantId = null, variables = {}, bodyOverride = null, strictRequired = false }) {
    const normalizedProject = String(projectId).trim().toLowerCase();
    const project =
      normalizedProject === '_global'
        ? {
            slug: '_global',
            name: 'Plantillas Globales',
            branding: {
              companyName: 'Mi Empresa',
              signature: 'Equipo de Soporte',
              footer: 'Mensaje automático.',
              website: '',
              supportPhone: '',
            },
          }
        : await this.projectService.requireBySlug(normalizedProject);

    let template = null;
    if (slug) {
      template = await this.resolve(normalizedProject, slug, { tenantId });
    }

    if (!template && !bodyOverride) {
      throw new ApiError(
        404,
        `Plantilla '${slug}' no encontrada para el proyecto '${normalizedProject}'.`,
        'TEMPLATE_NOT_FOUND'
      );
    }

    if (template && !template.active && !bodyOverride) {
      throw new ApiError(400, `La plantilla '${slug}' está desactivada.`, 'TEMPLATE_INACTIVE');
    }

    const bodyToCompile = bodyOverride !== null && bodyOverride !== undefined ? bodyOverride : template.body;
    const compiled = this.validateBodySyntax(bodyToCompile);

    const requiredVars = template?.requiredVariables || [];
    const mergedVars = {
      ...(variables || {}),
      project: {
        slug: project.slug,
        name: project.name,
        branding: project.branding || {},
      },
      tenantId: normalizeScopeTenant(tenantId),
    };

    const missingVariables = requiredVars.filter((varPath) => {
      const val = getByPath(mergedVars, varPath);
      return val === undefined || val === null || val === '';
    });

    if (strictRequired && missingVariables.length > 0) {
      throw new ApiError(
        400,
        `Faltan variables requeridas para la plantilla '${slug}': ${missingVariables.join(', ')}`,
        'MISSING_TEMPLATE_VARIABLES',
        { missingVariables }
      );
    }

    let renderedText;
    try {
      renderedText = compiled(mergedVars).trim();
    } catch (error) {
      throw new ApiError(400, `Error al renderizar la plantilla: ${error.message}`, 'TEMPLATE_RENDER_ERROR');
    }

    return {
      renderedText,
      missingVariables,
      detectedVariables: extractTemplateVariables(bodyToCompile),
      resolvedScope: bodyOverride ? 'override' : template.resolvedScope,
      template: template
        ? {
            id: template.id,
            slug: template.slug,
            name: template.name,
            projectId: template.projectId,
            tenantId: template.tenantId,
            resolvedScope: template.resolvedScope,
            inheritedFrom: template.inheritedFrom,
            defaultAttachments: template.defaultAttachments || [],
          }
        : null,
    };
  }
}
