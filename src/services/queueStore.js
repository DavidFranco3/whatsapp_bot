import path from 'node:path';
import { JsonStore } from '../storage/jsonStore.js';
import { ApiError } from '../utils/errors.js';

/**
 * Persistent disk-backed queue for queued and scheduled (sendAt) WhatsApp jobs.
 * Survives server restarts and session disconnects cleanly.
 */
export class QueueStore {
  constructor(config) {
    this.store = new JsonStore(path.join(config.dataDir, 'queue.json'), () => ({
      jobs: [],
    }));
  }

  async init() {
    // Reset any jobs left in 'processing' after an unexpected crash back to 'queued'
    await this.store.update((draft) => {
      for (const job of draft.jobs) {
        if (job.status === 'processing') {
          job.status = 'queued';
        }
      }
    });
  }

  async add(job) {
    return this.store.update((draft) => {
      draft.jobs.push(job);
      return job;
    });
  }

  async list({ projectId = null, sessionId = null } = {}) {
    const { jobs } = await this.store.read();
    return jobs
      .filter((j) => {
        if (projectId && j.projectId !== projectId) return false;
        if (sessionId && j.sessionId !== sessionId) return false;
        return true;
      })
      .sort((a, b) => new Date(a.runAt).getTime() - new Date(b.runAt).getTime());
  }

  async get(jobId) {
    const { jobs } = await this.store.read();
    return jobs.find((j) => j.jobId === jobId) || null;
  }

  async claimNextDue(sessionId) {
    const now = Date.now();
    return this.store.update((draft) => {
      const due = draft.jobs
        .filter(
          (j) =>
            j.sessionId === sessionId &&
            j.status === 'queued' &&
            new Date(j.runAt).getTime() <= now
        )
        .sort((a, b) => new Date(a.runAt).getTime() - new Date(b.runAt).getTime());

      if (due.length === 0) return null;
      due[0].status = 'processing';
      due[0].startedAt = new Date().toISOString();
      return structuredClone(due[0]);
    });
  }

  async reschedule(jobId, newRunAtIso, reason = null) {
    return this.store.update((draft) => {
      const job = draft.jobs.find((j) => j.jobId === jobId);
      if (!job) return null;
      job.status = 'queued';
      job.runAt = newRunAtIso;
      if (reason) job.lastError = reason;
      return job;
    });
  }

  async remove(jobId) {
    return this.store.update((draft) => {
      const idx = draft.jobs.findIndex((j) => j.jobId === jobId);
      if (idx === -1) return null;
      const [removed] = draft.jobs.splice(idx, 1);
      return removed;
    });
  }

  async cancel(jobId, { projectId = null } = {}) {
    return this.store.update((draft) => {
      const idx = draft.jobs.findIndex((j) => j.jobId === jobId);
      if (idx === -1) {
        throw new ApiError(404, `Trabajo '${jobId}' no está en la cola.`, 'QUEUE_JOB_NOT_FOUND');
      }
      const job = draft.jobs[idx];
      if (projectId && job.projectId !== projectId) {
        throw new ApiError(403, 'No tienes permiso para cancelar este envío.', 'FORBIDDEN');
      }
      if (job.status === 'processing') {
        throw new ApiError(409, 'El mensaje ya está siendo enviado en este momento.', 'JOB_IN_PROGRESS');
      }
      const [removed] = draft.jobs.splice(idx, 1);
      return removed;
    });
  }

  async countBySession(sessionId) {
    const { jobs } = await this.store.read();
    return jobs.filter((j) => j.sessionId === sessionId).length;
  }

  async countAll() {
    const { jobs } = await this.store.read();
    const now = Date.now();
    let due = 0;
    let scheduled = 0;
    for (const j of jobs) {
      if (new Date(j.runAt).getTime() > now) scheduled += 1;
      else due += 1;
    }
    return { total: jobs.length, due, scheduled };
  }
}
