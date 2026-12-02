import crypto from 'node:crypto';
import path from 'node:path';
import { JsonStore } from '../storage/jsonStore.js';
import { createInitialProjects, generateApiKey } from '../seeds/defaultData.js';
import { ApiError } from '../utils/errors.js';

function safeEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateWebhookSecret() {
  return `wabot_wh_${crypto.randomBytes(24).toString('hex')}`;
}

export function maskApiKey(key) {
  if (!key || key.length < 12) return '****';
  return `${key.slice(0, 10)}...${key.slice(-4)}`;
}

export function normalizeSlug(value) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

function defaultBusinessHours(tz = 'America/Mexico_City') {
  return {
    enabled: false,
    start: '08:00',
    end: '20:00',
    days: [1, 2, 3, 4, 5, 6],
    timezone: tz,
  };
}

export class ProjectService {
  constructor(config) {
    this.config = config;
    this.store = new JsonStore(
      path.join(config.dataDir, 'projects.json'),
      () => ({
        projects: createInitialProjects().map((p) => ({
          ...p,
          webhookSecret: generateWebhookSecret(),
          businessHours: defaultBusinessHours(config.defaultTimezone),
        })),
      })
    );
  }

  async init() {
    // Backfill webhookSecret and businessHours on existing projects cleanly
    await this.store.update((draft) => {
      for (const p of draft.projects) {
        if (!p.webhookSecret) p.webhookSecret = generateWebhookSecret();
        if (!p.businessHours) p.businessHours = defaultBusinessHours(this.config.defaultTimezone);
      }
    });
  }

  serialize(project, { revealKey = false } = {}) {
    const out = {
      slug: project.slug,
      name: project.name,
      description: project.description || '',
      sessionId: project.sessionId || this.config.defaultSessionId,
      defaultCountryCode: project.defaultCountryCode || this.config.defaultCountryCode,
      active: Boolean(project.active),
      apiKeyMasked: maskApiKey(project.apiKey),
      webhookSecretMasked: maskApiKey(project.webhookSecret),
      branding: {
        companyName: project.branding?.companyName || project.name,
        signature: project.branding?.signature || project.name,
        footer: project.branding?.footer || '',
        website: project.branding?.website || '',
        supportPhone: project.branding?.supportPhone || '',
      },
      businessHours: {
        ...defaultBusinessHours(this.config.defaultTimezone),
        ...(project.businessHours || {}),
      },
      rateLimitPerMinute: project.rateLimitPerMinute ?? 30,
      webhookUrl: project.webhookUrl || null,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    };

    if (revealKey) {
      out.apiKey = project.apiKey;
      out.webhookSecret = project.webhookSecret;
    }

    return out;
  }

  async list({ revealKeys = false } = {}) {
    const { projects } = await this.store.read();
    return projects.map((p) => this.serialize(p, { revealKey: revealKeys }));
  }

  async getBySlug(slug, { includeRawKey = false } = {}) {
    const normalized = normalizeSlug(slug);
    const { projects } = await this.store.read();
    const found = projects.find((p) => p.slug === normalized);
    if (!found) return null;
    return includeRawKey ? found : this.serialize(found);
  }

  async requireBySlug(slug) {
    const found = await this.getBySlug(slug, { includeRawKey: true });
    if (!found) {
      throw new ApiError(404, `Proyecto '${slug}' no encontrado.`, 'PROJECT_NOT_FOUND');
    }
    return found;
  }

  async findByApiKey(apiKey) {
    if (!apiKey) return null;
    const { projects } = await this.store.read();
    for (const project of projects) {
      if (safeEquals(project.apiKey, apiKey)) {
        return project;
      }
    }
    return null;
  }

  async create(input) {
    const slug = normalizeSlug(input.slug);
    if (!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(slug) || slug === '_global') {
      throw new ApiError(
        400,
        'El slug del proyecto debe contener solo minúsculas, números, guiones o guiones bajos (2-64 caracteres) y no puede ser "_global".',
        'INVALID_SLUG'
      );
    }

    const now = new Date().toISOString();
    const created = await this.store.update((draft) => {
      if (draft.projects.some((p) => p.slug === slug)) {
        throw new ApiError(409, `Ya existe un proyecto con slug '${slug}'.`, 'PROJECT_EXISTS');
      }

      const project = {
        slug,
        name: input.name.trim(),
        description: (input.description || '').trim(),
        sessionId: (input.sessionId || this.config.defaultSessionId).trim(),
        defaultCountryCode: String(input.defaultCountryCode || this.config.defaultCountryCode).replace(/\D/g, '') || '52',
        active: input.active !== undefined ? Boolean(input.active) : true,
        apiKey: generateApiKey(slug),
        webhookSecret: generateWebhookSecret(),
        branding: {
          companyName: input.branding?.companyName || input.name.trim(),
          signature: input.branding?.signature || input.name.trim(),
          footer: input.branding?.footer || '',
          website: input.branding?.website || '',
          supportPhone: input.branding?.supportPhone || '',
        },
        businessHours: {
          ...defaultBusinessHours(this.config.defaultTimezone),
          ...(input.businessHours || {}),
        },
        rateLimitPerMinute: input.rateLimitPerMinute ?? 30,
        webhookUrl: input.webhookUrl || null,
        createdAt: now,
        updatedAt: now,
      };

      draft.projects.push(project);
      return project;
    });

    return this.serialize(created, { revealKey: true });
  }

  async update(slug, input) {
    const normalized = normalizeSlug(slug);
    const updated = await this.store.update((draft) => {
      const idx = draft.projects.findIndex((p) => p.slug === normalized);
      if (idx === -1) {
        throw new ApiError(404, `Proyecto '${slug}' no encontrado.`, 'PROJECT_NOT_FOUND');
      }

      const prev = draft.projects[idx];
      const next = {
        ...prev,
        name: input.name !== undefined ? input.name.trim() : prev.name,
        description: input.description !== undefined ? input.description.trim() : prev.description,
        sessionId: input.sessionId !== undefined ? input.sessionId.trim() : prev.sessionId,
        defaultCountryCode:
          input.defaultCountryCode !== undefined
            ? String(input.defaultCountryCode).replace(/\D/g, '') || prev.defaultCountryCode
            : prev.defaultCountryCode,
        active: input.active !== undefined ? Boolean(input.active) : prev.active,
        branding: {
          ...prev.branding,
          ...(input.branding || {}),
        },
        businessHours: {
          ...defaultBusinessHours(this.config.defaultTimezone),
          ...(prev.businessHours || {}),
          ...(input.businessHours || {}),
        },
        rateLimitPerMinute:
          input.rateLimitPerMinute !== undefined ? input.rateLimitPerMinute : prev.rateLimitPerMinute,
        webhookUrl: input.webhookUrl !== undefined ? input.webhookUrl : prev.webhookUrl,
        updatedAt: new Date().toISOString(),
      };

      draft.projects[idx] = next;
      return next;
    });

    return this.serialize(updated);
  }

  async rotateKey(slug) {
    const normalized = normalizeSlug(slug);
    const updated = await this.store.update((draft) => {
      const project = draft.projects.find((p) => p.slug === normalized);
      if (!project) {
        throw new ApiError(404, `Proyecto '${slug}' no encontrado.`, 'PROJECT_NOT_FOUND');
      }
      project.apiKey = generateApiKey(project.slug);
      project.updatedAt = new Date().toISOString();
      return project;
    });

    return this.serialize(updated, { revealKey: true });
  }

  async delete(slug) {
    const normalized = normalizeSlug(slug);
    return this.store.update((draft) => {
      const idx = draft.projects.findIndex((p) => p.slug === normalized);
      if (idx === -1) {
        throw new ApiError(404, `Proyecto '${slug}' no encontrado.`, 'PROJECT_NOT_FOUND');
      }
      const [removed] = draft.projects.splice(idx, 1);
      return this.serialize(removed);
    });
  }
}
