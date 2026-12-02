import path from 'node:path';
import { JsonStore } from '../storage/jsonStore.js';
import { canonicalPhoneKey } from './optOutService.js';

const MAX_LOGS = 5000;
const MAX_BATCHES = 500;

export function mapAckStatus(ack) {
  switch (Number(ack)) {
    case 0:
      return 'pending';
    case 1:
      return 'sent';
    case 2:
      return 'delivered';
    case 3:
      return 'read';
    case 4:
      return 'played';
    case -1:
      return 'error';
    default:
      return 'sent';
  }
}

function getDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export class LogService {
  constructor(config) {
    this.logsStore = new JsonStore(path.join(config.dataDir, 'logs.json'), () => ({ logs: [] }));
    this.batchesStore = new JsonStore(path.join(config.dataDir, 'batches.json'), () => ({ batches: [] }));
    this.statsStore = new JsonStore(path.join(config.dataDir, 'stats.json'), () => ({ dailySessions: {} }));
  }

  async init() {
    await Promise.all([
      this.logsStore.ensureLoaded(),
      this.batchesStore.ensureLoaded(),
      this.statsStore.ensureLoaded(),
    ]);
  }

  async findByIdempotencyKey(projectId, idempotencyKey) {
    if (!idempotencyKey) return null;
    const { logs } = await this.logsStore.read();
    return (
      logs.find(
        (entry) =>
          entry.projectId === projectId &&
          entry.idempotencyKey === idempotencyKey &&
          entry.status !== 'failed' &&
          entry.status !== 'cancelled'
      ) || null
    );
  }

  async createLog(entry) {
    return this.logsStore.update((draft) => {
      draft.logs.unshift(entry);
      if (draft.logs.length > MAX_LOGS) {
        draft.logs.length = MAX_LOGS;
      }
      return entry;
    });
  }

  async updateLog(jobId, patch) {
    return this.logsStore.update((draft) => {
      const idx = draft.logs.findIndex((item) => item.jobId === jobId);
      if (idx === -1) return null;
      draft.logs[idx] = {
        ...draft.logs[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return draft.logs[idx];
    });
  }

  /**
   * Updates delivery/read receipts (WhatsApp message_ack) on the matching outbound log.
   */
  async updateAckByMessageId(messageId, ack) {
    if (!messageId) return null;
    const ackNum = Number(ack);
    const ackStatus = mapAckStatus(ackNum);
    const now = new Date().toISOString();

    return this.logsStore.update((draft) => {
      const item = draft.logs.find(
        (entry) =>
          entry.messageId === messageId ||
          (Array.isArray(entry.messageIds) && entry.messageIds.includes(messageId))
      );
      if (!item) return null;

      // Never downgrade an already higher ack (e.g. read -> delivered)
      if (typeof item.ack === 'number' && ackNum >= 0 && ackNum < item.ack) {
        return item;
      }

      item.ack = ackNum;
      item.ackStatus = ackStatus;
      if (ackNum >= 2 && !item.deliveredAt) item.deliveredAt = now;
      if (ackNum >= 3 && !item.readAt) item.readAt = now;
      item.updatedAt = now;
      return structuredClone(item);
    });
  }

  /**
   * Finds the most recent outbound log for a phone so incoming replies can be routed to that project.
   */
  async findLatestOutboundByPhone(rawPhone) {
    const key = canonicalPhoneKey(rawPhone);
    if (!key) return null;
    const { logs } = await this.logsStore.read();
    return (
      logs.find(
        (entry) =>
          entry.status === 'sent' &&
          (canonicalPhoneKey(entry.normalizedTo) === key || canonicalPhoneKey(entry.to) === key)
      ) || null
    );
  }

  async getLog(jobId) {
    const { logs } = await this.logsStore.read();
    return logs.find((item) => item.jobId === jobId) || null;
  }

  async getAllLogs() {
    const { logs } = await this.logsStore.read();
    return logs;
  }

  async queryLogs({ project, tenantId, status, template, to, batchId, limit = 50, offset = 0 } = {}) {
    const { logs } = await this.logsStore.read();
    const filtered = logs.filter((item) => {
      if (project && item.projectId !== project) return false;
      if (tenantId && item.tenantId !== tenantId) return false;
      if (status && item.status !== status) return false;
      if (template && item.template !== template) return false;
      if (batchId && item.batchId !== batchId) return false;
      if (to && !String(item.to || '').includes(to) && !String(item.normalizedTo || '').includes(to)) {
        return false;
      }
      return true;
    });

    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const safeOffset = Math.max(Number(offset) || 0, 0);

    return {
      total: filtered.length,
      limit: safeLimit,
      offset: safeOffset,
      items: filtered.slice(safeOffset, safeOffset + safeLimit),
    };
  }

  async recordDailySessionSend(sessionId, date = new Date()) {
    const dateKey = getDateKey(date);
    return this.statsStore.update((draft) => {
      if (!draft.dailySessions) draft.dailySessions = {};
      if (!draft.dailySessions[dateKey]) draft.dailySessions[dateKey] = {};
      draft.dailySessions[dateKey][sessionId] = (draft.dailySessions[dateKey][sessionId] || 0) + 1;

      // Prune entries older than 30 days
      const keys = Object.keys(draft.dailySessions).sort();
      while (keys.length > 30) {
        const oldest = keys.shift();
        delete draft.dailySessions[oldest];
      }
      return draft.dailySessions[dateKey][sessionId];
    });
  }

  async getDailySessionCount(sessionId, date = new Date()) {
    const dateKey = getDateKey(date);
    const { dailySessions } = await this.statsStore.read();
    return dailySessions?.[dateKey]?.[sessionId] || 0;
  }

  async createBatch(batch) {
    return this.batchesStore.update((draft) => {
      draft.batches.unshift(batch);
      if (draft.batches.length > MAX_BATCHES) {
        draft.batches.length = MAX_BATCHES;
      }
      return batch;
    });
  }

  async updateBatchCounters(batchId, updater) {
    return this.batchesStore.update((draft) => {
      const batch = draft.batches.find((b) => b.batchId === batchId);
      if (!batch) return null;
      updater(batch);
      batch.updatedAt = new Date().toISOString();
      if (batch.sent + batch.failed + batch.skipped >= batch.total) {
        batch.status = batch.failed > 0 && batch.sent === 0 ? 'failed' : 'completed';
        batch.completedAt = batch.completedAt || new Date().toISOString();
      } else {
        batch.status = 'processing';
      }
      return batch;
    });
  }

  async getBatch(batchId) {
    const { batches } = await this.batchesStore.read();
    return batches.find((b) => b.batchId === batchId) || null;
  }
}
