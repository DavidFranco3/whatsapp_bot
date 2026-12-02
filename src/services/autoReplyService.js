import crypto from 'node:crypto';
import path from 'node:path';
import { JsonStore } from '../storage/jsonStore.js';
import { ApiError } from '../utils/errors.js';
import { isWithinBusinessHours } from '../utils/businessHours.js';

export class AutoReplyService {
  constructor(config) {
    this.config = config;
    this.store = new JsonStore(path.join(config.dataDir, 'autoreplies.json'), () => ({
      rules: [
        {
          id: 'rule_fuera_horario',
          name: 'Respuesta fuera de horario',
          sessionId: '*',
          matchType: 'outside_hours',
          keywords: [],
          replyText:
            'Hola 👋 Gracias por escribirnos. En este momento estamos fuera de horario de atención (Lunes a Sábado de 8:00 a 20:00). Te responderemos a primera hora.',
          businessHours: {
            enabled: true,
            start: '08:00',
            end: '20:00',
            days: [1, 2, 3, 4, 5, 6],
            timezone: 'America/Mexico_City',
          },
          cooldownMinutes: 60,
          priority: 100,
          active: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    }));

    /** @type {Map<string, number>} key = `${ruleId}::${senderKey}` -> lastSentMs */
    this.cooldowns = new Map();
  }

  async init() {
    await this.store.ensureLoaded();
  }

  async list() {
    const { rules } = await this.store.read();
    return rules.sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50));
  }

  async create(input) {
    const now = new Date().toISOString();
    const record = {
      id: `rule_${crypto.randomBytes(6).toString('hex')}`,
      name: input.name.trim(),
      sessionId: (input.sessionId || '*').trim(),
      matchType: input.matchType || 'contains',
      keywords: Array.isArray(input.keywords)
        ? input.keywords.map((k) => String(k).trim()).filter(Boolean)
        : [],
      replyText: input.replyText.trim(),
      businessHours: input.businessHours || null,
      cooldownMinutes: input.cooldownMinutes ?? 15,
      priority: input.priority ?? 50,
      active: input.active !== undefined ? Boolean(input.active) : true,
      createdAt: now,
      updatedAt: now,
    };

    return this.store.update((draft) => {
      draft.rules.push(record);
      return record;
    });
  }

  async update(id, input) {
    return this.store.update((draft) => {
      const idx = draft.rules.findIndex((r) => r.id === id);
      if (idx === -1) {
        throw new ApiError(404, `Regla de respuesta automática '${id}' no encontrada.`, 'AUTOREPLY_NOT_FOUND');
      }
      const prev = draft.rules[idx];
      const next = {
        ...prev,
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.sessionId !== undefined ? { sessionId: input.sessionId.trim() } : {}),
        ...(input.matchType !== undefined ? { matchType: input.matchType } : {}),
        ...(input.keywords !== undefined
          ? { keywords: input.keywords.map((k) => String(k).trim()).filter(Boolean) }
          : {}),
        ...(input.replyText !== undefined ? { replyText: input.replyText.trim() } : {}),
        ...(input.businessHours !== undefined ? { businessHours: input.businessHours } : {}),
        ...(input.cooldownMinutes !== undefined ? { cooldownMinutes: input.cooldownMinutes } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.active !== undefined ? { active: Boolean(input.active) } : {}),
        updatedAt: new Date().toISOString(),
      };
      draft.rules[idx] = next;
      return next;
    });
  }

  async delete(id) {
    return this.store.update((draft) => {
      const idx = draft.rules.findIndex((r) => r.id === id);
      if (idx === -1) {
        throw new ApiError(404, `Regla '${id}' no encontrada.`, 'AUTOREPLY_NOT_FOUND');
      }
      const [removed] = draft.rules.splice(idx, 1);
      return removed;
    });
  }

  /**
   * Finds the highest-priority active rule matching an incoming message (respecting per-sender cooldown).
   */
  async matchRule({ sessionId, senderKey, text, now = new Date() }) {
    const rules = await this.list();
    const cleanText = String(text || '').trim();
    const lowerText = cleanText.toLowerCase();

    for (const rule of rules) {
      if (!rule.active) continue;
      if (rule.sessionId !== '*' && rule.sessionId !== sessionId) continue;

      const cdKey = `${rule.id}::${senderKey}`;
      const lastMs = this.cooldowns.get(cdKey) || 0;
      const cooldownMs = Math.max(0, Number(rule.cooldownMinutes ?? 15)) * 60_000;
      if (cooldownMs > 0 && now.getTime() - lastMs < cooldownMs) {
        continue;
      }

      let matched = false;
      const keywords = (rule.keywords || []).map((k) => k.toLowerCase()).filter(Boolean);

      if (rule.matchType === 'exact') {
        matched = keywords.includes(lowerText);
      } else if (rule.matchType === 'startsWith') {
        matched = keywords.some((k) => lowerText.startsWith(k));
      } else if (rule.matchType === 'contains') {
        matched = keywords.some((k) => lowerText.includes(k));
      } else if (rule.matchType === 'regex') {
        matched = (rule.keywords || []).some((pattern) => {
          try {
            return new RegExp(pattern, 'i').test(cleanText);
          } catch {
            return false;
          }
        });
      } else if (rule.matchType === 'outside_hours') {
        const bh = rule.businessHours || {
          enabled: true,
          start: '08:00',
          end: '20:00',
          days: [1, 2, 3, 4, 5, 6],
          timezone: this.config.defaultTimezone,
        };
        matched = !isWithinBusinessHours(now, bh, this.config.defaultTimezone);
      }

      if (matched) {
        this.cooldowns.set(cdKey, now.getTime());
        return rule;
      }
    }

    return null;
  }
}
