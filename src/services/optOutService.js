import path from 'node:path';
import { JsonStore } from '../storage/jsonStore.js';
import { ApiError } from '../utils/errors.js';

/**
 * Extracts a canonical matching key (last 10 digits for MX/standard numbers) so
 * "9981234567", "529981234567", "5219981234567@c.us" all match reliably.
 */
export function canonicalPhoneKey(rawPhone) {
  const cleaned = String(rawPhone || '')
    .trim()
    .replace(/@.+$/, '')
    .replace(/\D/g, '');
  if (!cleaned) return '';
  if (cleaned.length >= 10) {
    return cleaned.slice(-10);
  }
  return cleaned;
}

export class OptOutService {
  constructor(config) {
    this.config = config;
    this.store = new JsonStore(path.join(config.dataDir, 'optouts.json'), () => ({
      optouts: [],
    }));
  }

  async init() {
    await this.store.ensureLoaded();
  }

  async list({ projectId = null, search = '' } = {}) {
    const { optouts } = await this.store.read();
    const q = String(search || '').trim().toLowerCase();
    return optouts.filter((item) => {
      if (projectId && item.projectId !== '_global' && item.projectId !== projectId) return false;
      if (q && !item.phone.includes(q) && !item.canonicalKey.includes(q) && !(item.reason || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }

  async isOptedOut(rawPhone, projectId = '_global') {
    const key = canonicalPhoneKey(rawPhone);
    if (!key) return null;
    const { optouts } = await this.store.read();
    return (
      optouts.find(
        (item) =>
          item.canonicalKey === key &&
          (item.projectId === '_global' || item.projectId === projectId)
      ) || null
    );
  }

  async add({ phone, projectId = '_global', reason = 'Solicitud del contacto', source = 'manual' }) {
    const canonicalKey = canonicalPhoneKey(phone);
    if (!canonicalKey || canonicalKey.length < 7) {
      throw new ApiError(400, 'Teléfono inválido para lista de exclusión.', 'INVALID_PHONE');
    }

    const scopeProject = String(projectId || '_global').trim().toLowerCase();
    const cleanPhone = String(phone).replace(/@.+$/, '').trim();
    const now = new Date().toISOString();

    return this.store.update((draft) => {
      const existing = draft.optouts.find(
        (item) => item.canonicalKey === canonicalKey && item.projectId === scopeProject
      );
      if (existing) {
        existing.reason = reason || existing.reason;
        existing.source = source || existing.source;
        existing.updatedAt = now;
        return existing;
      }

      const record = {
        id: `${scopeProject}::${canonicalKey}`,
        projectId: scopeProject,
        phone: cleanPhone,
        canonicalKey,
        reason: reason || 'Solicitud del contacto',
        source,
        createdAt: now,
        updatedAt: now,
      };
      draft.optouts.unshift(record);
      return record;
    });
  }

  async remove(phoneOrId, projectId = null) {
    const key = canonicalPhoneKey(phoneOrId);
    const scopeProject = projectId ? String(projectId).trim().toLowerCase() : null;

    return this.store.update((draft) => {
      const idx = draft.optouts.findIndex((item) => {
        if (item.id === phoneOrId) return true;
        if (item.canonicalKey !== key) return false;
        if (scopeProject && item.projectId !== scopeProject) return false;
        return true;
      });

      if (idx === -1) {
        throw new ApiError(404, 'Número no encontrado en la lista de exclusión.', 'OPTOUT_NOT_FOUND');
      }

      const [removed] = draft.optouts.splice(idx, 1);
      return removed;
    });
  }
}
