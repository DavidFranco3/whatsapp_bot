import crypto from 'node:crypto';
import { ApiError } from '../utils/errors.js';
import { isWithinBusinessHours, nextBusinessHoursDate } from '../utils/businessHours.js';
import { canonicalPhoneKey } from './optOutService.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomBetween(min, max) {
  const lo = Math.max(0, Number(min) || 0);
  const hi = Math.max(lo, Number(max) || lo);
  if (hi === 0) return 0;
  return Math.floor(lo + Math.random() * (hi - lo + 1));
}

const NON_RETRYABLE_CODES = new Set([
  'INVALID_PHONE',
  'NUMBER_NOT_REGISTERED',
  'WHATSAPP_NOT_CONNECTED',
  'SESSION_NOT_FOUND',
  'INVALID_MEDIA',
  'MEDIA_DOWNLOAD_FAILED',
  'CONTACT_OPTED_OUT',
  'DAILY_QUOTA_EXCEEDED',
]);

export class MessageService {
  constructor(
    config,
    { projectService, templateService, whatsappManager, logService, queueStore, optOutService, webhookService, autoReplyService }
  ) {
    this.config = config;
    this.projectService = projectService;
    this.templateService = templateService;
    this.whatsappManager = whatsappManager;
    this.logService = logService;
    this.queueStore = queueStore;
    this.optOutService = optOutService;
    this.webhookService = webhookService;
    this.autoReplyService = autoReplyService;

    /** @type {Map<string, { resolve: Function, reject: Function }>} Pending sync callers awaiting delivery */
    this.waiters = new Map();
    /** @type {Set<string>} */
    this.activeWorkers = new Set();
    /** @type {Map<string, number[]>} Sliding 60s window timestamps per project */
    this.rateWindows = new Map();
    this.schedulerTimer = null;

    // Wire bidirectional WhatsApp hooks
    this.whatsappManager.setHooks({
      onSessionReady: (sessionId) => this._onSessionReady(sessionId),
      onSessionDisconnected: (sessionId, reason) => this._onSessionDisconnected(sessionId, reason),
      onMessageAck: (evt) => this.handleMessageAck(evt),
      onIncomingMessage: (msg) => this.handleIncomingMessage(msg),
    });
  }

  startScheduler() {
    if (this.schedulerTimer) return;
    const pollMs = Math.max(200, this.config.schedulerPollMs || 2000);
    this.schedulerTimer = setInterval(() => {
      this._tickAllSessions().catch(() => {});
    }, pollMs);
    this.schedulerTimer.unref();

    // Immediately resume any persisted due jobs from before a restart
    this._tickAllSessions().catch(() => {});
  }

  stopScheduler() {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  async getQueueSize(sessionId) {
    return this.queueStore.countBySession(sessionId);
  }

  async _onSessionReady(sessionId) {
    if (this.config.alertWebhookUrl) {
      await this.webhookService.dispatch(this.config.alertWebhookUrl, 'session.ready', { sessionId });
    }
    this._drainSessionQueue(sessionId).catch(() => {});
  }

  async _onSessionDisconnected(sessionId, reason) {
    if (this.config.alertWebhookUrl) {
      await this.webhookService.dispatch(this.config.alertWebhookUrl, 'session.disconnected', { sessionId, reason });
    }
  }

  async _tickAllSessions() {
    const sessions = this.whatsappManager.listSessions();
    for (const s of sessions) {
      if (s.connected) {
        this._drainSessionQueue(s.sessionId).catch(() => {});
      }
    }
  }

  _checkRateLimit(project) {
    const limit = Number(project.rateLimitPerMinute || 0);
    if (limit <= 0) return;

    const now = Date.now();
    const cutoff = now - 60_000;
    const timestamps = (this.rateWindows.get(project.slug) || []).filter((ts) => ts > cutoff);

    if (timestamps.length >= limit) {
      throw new ApiError(
        429,
        `Límite de velocidad excedido para el proyecto '${project.slug}' (${limit} mensajes/minuto).`,
        'RATE_LIMIT_EXCEEDED'
      );
    }

    timestamps.push(now);
    this.rateWindows.set(project.slug, timestamps);
  }

  _normalizeAttachments(media, attachments, templateDefaultAttachments = []) {
    const list = [];
    if (Array.isArray(templateDefaultAttachments)) {
      list.push(...templateDefaultAttachments);
    }
    if (media && typeof media === 'object') {
      list.push(media);
    }
    if (Array.isArray(attachments)) {
      list.push(...attachments);
    }
    return list;
  }

  async _notifyProjectWebhook(project, event, data) {
    if (!project?.webhookUrl) return;
    await this.webhookService.dispatch(project.webhookUrl, event, data, project.webhookSecret);
  }

  async _executeWithRetries(fn) {
    const maxAttempts = Math.max(1, (this.config.queueMaxRetries ?? 2) + 1);
    let lastError;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && NON_RETRYABLE_CODES.has(error.code)) {
          throw error;
        }
        if (attempt < maxAttempts) {
          const backoffMs = this.config.whatsappTransport === 'mock' ? 10 : attempt * 1500;
          await sleep(backoffMs);
        }
      }
    }

    throw lastError;
  }

  async _drainSessionQueue(sessionId) {
    if (this.activeWorkers.has(sessionId)) return;
    this.activeWorkers.add(sessionId);

    try {
      while (true) {
        let sessionStatus;
        try {
          sessionStatus = this.whatsappManager.getSessionStatus(sessionId);
        } catch {
          break;
        }
        if (!sessionStatus.connected) break;

        const job = await this.queueStore.claimNextDue(sessionId);
        if (!job) break;

        await this._processPersistedJob(job, sessionStatus);

        const remaining = await this.queueStore.countBySession(sessionId);
        if (remaining > 0 && this.config.whatsappTransport !== 'mock') {
          const delayMs = randomBetween(this.config.queueMinDelayMs, this.config.queueMaxDelayMs);
          if (delayMs > 0) {
            await sleep(delayMs);
          }
        }
      }
    } finally {
      this.activeWorkers.delete(sessionId);
    }
  }

  async _processPersistedJob(job, sessionStatus) {
    const waiter = this.waiters.get(job.jobId);
    const project = await this.projectService.getBySlug(job.projectId, { includeRawKey: true });

    try {
      // Check daily quota right before dispatching
      const dailyLimit = Number(sessionStatus.dailyLimit || 0);
      if (dailyLimit > 0) {
        const sentToday = await this.logService.getDailySessionCount(job.sessionId);
        if (sentToday >= dailyLimit) {
          if (!waiter) {
            // Defer queued/scheduled jobs to next UTC midnight + 5 min
            const tomorrow = new Date();
            tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
            tomorrow.setUTCHours(0, 5, 0, 0);
            await this.queueStore.reschedule(job.jobId, tomorrow.toISOString(), 'Cupo diario alcanzado');
            await this.logService.updateLog(job.jobId, {
              status: 'scheduled',
              scheduledFor: tomorrow.toISOString(),
              error: `Cupo diario de la sesión '${job.sessionId}' (${dailyLimit}) alcanzado; reprogramado.`,
            });
            return;
          }
          throw new ApiError(
            429,
            `Cupo diario de la sesión '${job.sessionId}' alcanzado (${dailyLimit} mensajes/día).`,
            'DAILY_QUOTA_EXCEEDED'
          );
        }
      }

      // Re-check opt-out right before dispatch (contact may have opted out while job was scheduled)
      if (!job.skipOptOutCheck && !String(job.to || '').endsWith('@g.us')) {
        const opted = await this.optOutService.isOptedOut(job.to, job.projectId);
        if (opted) {
          throw new ApiError(
            422,
            `El número '${job.to}' está en la lista de exclusión (opt-out): ${opted.reason}`,
            'CONTACT_OPTED_OUT'
          );
        }
      }

      await this.logService.updateLog(job.jobId, { status: 'processing' });

      const result = await this._executeWithRetries(() =>
        this.whatsappManager.dispatch({
          sessionId: job.sessionId,
          to: job.to,
          defaultCountryCode: job.defaultCountryCode,
          text: job.renderedMessage,
          attachments: job.attachments || [],
        })
      );

      await this.queueStore.remove(job.jobId);
      await this.logService.recordDailySessionSend(job.sessionId);

      const updated = await this.logService.updateLog(job.jobId, {
        status: 'sent',
        ack: 1,
        ackStatus: 'sent',
        messageId: result.messageId,
        messageIds: result.messageIds || [result.messageId].filter(Boolean),
        chatId: result.chatId,
        normalizedTo: result.normalizedTo,
        sentAt: result.sentAt,
        error: null,
      });

      if (job.batchId) {
        await this.logService.updateBatchCounters(job.batchId, (b) => {
          b.sent += 1;
        });
      }

      this._notifyProjectWebhook(project, 'message.sent', updated);

      if (waiter) {
        this.waiters.delete(job.jobId);
        waiter.resolve({ success: true, ...updated });
      }
    } catch (error) {
      // If session suddenly dropped on an async/scheduled job, put it back in the persistent queue!
      if (!waiter && error instanceof ApiError && error.code === 'WHATSAPP_NOT_CONNECTED') {
        const retryAt = new Date(Date.now() + 15_000).toISOString();
        await this.queueStore.reschedule(job.jobId, retryAt, error.message);
        await this.logService.updateLog(job.jobId, { status: 'queued', error: error.message });
        return;
      }

      await this.queueStore.remove(job.jobId);

      const updated = await this.logService.updateLog(job.jobId, {
        status: 'failed',
        error: error.message,
      });

      if (job.batchId) {
        await this.logService.updateBatchCounters(job.batchId, (b) => {
          b.failed += 1;
        });
      }

      this._notifyProjectWebhook(project, 'message.failed', updated);

      if (waiter) {
        this.waiters.delete(job.jobId);
        waiter.reject(error);
      }
    }
  }

  /**
   * Handles WhatsApp delivery & read receipts (✓, ✓✓, blue ✓✓) and notifies project webhook.
   */
  async handleMessageAck({ sessionId, messageId, ack }) {
    const updated = await this.logService.updateAckByMessageId(messageId, ack);
    if (!updated) return null;

    const project = await this.projectService.getBySlug(updated.projectId, { includeRawKey: true });
    await this._notifyProjectWebhook(project, 'message.ack', {
      sessionId,
      jobId: updated.jobId,
      messageId,
      ack: updated.ack,
      ackStatus: updated.ackStatus,
      to: updated.normalizedTo || updated.to,
      deliveredAt: updated.deliveredAt || null,
      readAt: updated.readAt || null,
    });
    return updated;
  }

  /**
   * Handles incoming WhatsApp messages:
   * 1. Automatic opt-out detection ("BAJA" / "STOP")
   * 2. Keyword / outside-hours auto-replies
   * 3. Signed webhook forwarding to correlated project (or global INCOMING_WEBHOOK_URL)
   */
  async handleIncomingMessage(msg) {
    const senderKey = canonicalPhoneKey(msg.from);
    const lowerBody = String(msg.body || '').trim().toLowerCase();

    // Correlate with last project that contacted this phone
    const lastOutbound = !msg.isGroup ? await this.logService.findLatestOutboundByPhone(msg.from) : null;
    const correlatedProject = lastOutbound
      ? await this.projectService.getBySlug(lastOutbound.projectId, { includeRawKey: true })
      : null;

    // 1. Automatic Opt-Out handling (private chats only)
    if (!msg.isGroup && this.config.optOutKeywords.includes(lowerBody)) {
      const scopeProject = correlatedProject?.slug || '_global';
      const record = await this.optOutService.add({
        phone: msg.phone || msg.from,
        projectId: scopeProject,
        reason: `Respondió "${msg.body.trim()}" por WhatsApp`,
        source: 'incoming_keyword',
      });

      if (this.config.optOutReplyText) {
        this.whatsappManager
          .dispatch({
            sessionId: msg.sessionId,
            to: msg.from,
            defaultCountryCode: this.config.defaultCountryCode,
            text: this.config.optOutReplyText,
          })
          .catch(() => {});
      }

      if (correlatedProject?.webhookUrl) {
        await this._notifyProjectWebhook(correlatedProject, 'contact.opt_out', { ...record, incomingMessage: msg });
      }
      if (this.config.incomingWebhookUrl) {
        await this.webhookService.dispatch(this.config.incomingWebhookUrl, 'contact.opt_out', { ...record, incomingMessage: msg });
      }
      return { action: 'opt_out', record };
    }

    // 2. Keyword / Outside-hours Auto-Replies (private chats only)
    let matchedRule = null;
    if (!msg.isGroup && this.autoReplyService) {
      matchedRule = await this.autoReplyService.matchRule({
        sessionId: msg.sessionId,
        senderKey,
        text: msg.body,
      });

      if (matchedRule) {
        this.whatsappManager
          .dispatch({
            sessionId: msg.sessionId,
            to: msg.from,
            defaultCountryCode: this.config.defaultCountryCode,
            text: matchedRule.replyText,
          })
          .catch(() => {});
      }
    }

    // 3. Forward incoming message to correlated project webhook & optional global webhook
    const payload = {
      ...msg,
      projectId: correlatedProject?.slug || null,
      matchedAutoReplyId: matchedRule?.id || null,
    };

    if (correlatedProject?.webhookUrl) {
      await this._notifyProjectWebhook(correlatedProject, 'message.incoming', payload);
    }
    if (this.config.incomingWebhookUrl) {
      await this.webhookService.dispatch(this.config.incomingWebhookUrl, 'message.incoming', payload);
    }

    return { action: matchedRule ? 'auto_replied' : 'forwarded', matchedRuleId: matchedRule?.id || null };
  }

  /**
   * Queues, schedules (sendAt / businessHours), or immediately dispatches a single WhatsApp message.
   */
  async sendMessage({
    projectId,
    tenantId = null,
    to,
    template = null,
    variables = {},
    message = null,
    media = null,
    attachments = [],
    sessionId = null,
    async: asyncMode = false,
    sendAt = null,
    ignoreBusinessHours = false,
    skipOptOutCheck = false,
    idempotencyKey = null,
    metadata = null,
    batchId = null,
    skipRateLimit = false,
  }) {
    const project = await this.projectService.requireBySlug(projectId);
    if (!project.active) {
      throw new ApiError(403, `El proyecto '${project.slug}' está desactivado.`, 'PROJECT_INACTIVE');
    }

    if (!skipRateLimit) {
      this._checkRateLimit(project);
    }

    // Opt-out guard (groups @g.us are exempt)
    if (!skipOptOutCheck && !String(to || '').endsWith('@g.us')) {
      const optedOut = await this.optOutService.isOptedOut(to, project.slug);
      if (optedOut) {
        throw new ApiError(
          422,
          `El número '${to}' solicitó no recibir mensajes (opt-out: ${optedOut.reason}).`,
          'CONTACT_OPTED_OUT'
        );
      }
    }

    // Deduplicate on idempotencyKey
    if (idempotencyKey) {
      const existing = await this.logService.findByIdempotencyKey(project.slug, idempotencyKey);
      if (existing) {
        return { success: true, deduplicated: true, ...existing };
      }
    }

    let renderedMessage = typeof message === 'string' ? message.trim() : '';
    let resolvedScope = null;
    let resolvedTemplateSlug = null;
    let templateDefaultAttachments = [];

    if (template && !renderedMessage) {
      const rendered = await this.templateService.render({
        projectId: project.slug,
        slug: template,
        tenantId,
        variables,
        strictRequired: true,
      });
      renderedMessage = rendered.renderedText;
      resolvedScope = rendered.resolvedScope;
      resolvedTemplateSlug = rendered.template?.slug || template;
      templateDefaultAttachments = rendered.template?.defaultAttachments || [];
    } else if (template && renderedMessage) {
      resolvedScope = 'custom_override';
      resolvedTemplateSlug = template;
    }

    const allAttachments = this._normalizeAttachments(media, attachments, templateDefaultAttachments);

    if (!renderedMessage && allAttachments.length === 0) {
      throw new ApiError(
        400,
        'Debes indicar una plantilla ("template"), un texto ("message") o al menos un adjunto.',
        'EMPTY_MESSAGE'
      );
    }

    const targetSessionId = sessionId || project.sessionId || this.config.defaultSessionId;
    const sessionStatus = this.whatsappManager.getSessionStatus(targetSessionId);

    // Determine desired execution time (now, explicit sendAt, or deferred by businessHours)
    const now = new Date();
    let runAtDate = now;
    let deferredByBusinessHours = false;

    if (sendAt) {
      const parsed = new Date(sendAt);
      if (Number.isNaN(parsed.getTime())) {
        throw new ApiError(400, 'El campo "sendAt" debe ser una fecha ISO 8601 válida.', 'INVALID_SEND_AT');
      }
      if (parsed > now) {
        runAtDate = parsed;
      }
    }

    if (!ignoreBusinessHours && project.businessHours?.enabled) {
      if (!isWithinBusinessHours(runAtDate, project.businessHours, this.config.defaultTimezone)) {
        runAtDate = nextBusinessHoursDate(runAtDate, project.businessHours, this.config.defaultTimezone);
        deferredByBusinessHours = true;
      }
    }

    const isScheduledForFuture = runAtDate.getTime() > now.getTime() + 1000;
    const shouldReturnImmediately = Boolean(asyncMode || isScheduledForFuture);

    // For immediate synchronous sends, require connected session right away
    if (!shouldReturnImmediately && !sessionStatus.connected) {
      throw new ApiError(
        503,
        `La sesión de WhatsApp '${targetSessionId}' no está conectada (estado: ${sessionStatus.status}).`,
        'WHATSAPP_NOT_CONNECTED'
      );
    }

    // Immediate sync daily quota check
    if (!shouldReturnImmediately && Number(sessionStatus.dailyLimit || 0) > 0) {
      const sentToday = await this.logService.getDailySessionCount(targetSessionId);
      if (sentToday >= Number(sessionStatus.dailyLimit)) {
        throw new ApiError(
          429,
          `Cupo diario de la sesión '${targetSessionId}' alcanzado (${sessionStatus.dailyLimit} mensajes/día).`,
          'DAILY_QUOTA_EXCEEDED'
        );
      }
    }

    const jobId = `msg_${crypto.randomBytes(8).toString('hex')}`;
    const nowIso = now.toISOString();
    const runAtIso = runAtDate.toISOString();
    const initialStatus = isScheduledForFuture ? 'scheduled' : 'queued';

    const logEntry = {
      jobId,
      batchId,
      projectId: project.slug,
      tenantId: tenantId || null,
      sessionId: targetSessionId,
      to: String(to),
      normalizedTo: null,
      chatId: null,
      template: resolvedTemplateSlug,
      resolvedScope,
      renderedMessage,
      attachmentsCount: allAttachments.length,
      idempotencyKey: idempotencyKey || null,
      metadata: metadata || null,
      status: initialStatus,
      ack: 0,
      ackStatus: initialStatus,
      scheduledFor: isScheduledForFuture ? runAtIso : null,
      deferredByBusinessHours,
      messageId: null,
      messageIds: [],
      error: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      sentAt: null,
      deliveredAt: null,
      readAt: null,
    };

    await this.logService.createLog(logEntry);

    await this.queueStore.add({
      jobId,
      batchId,
      projectId: project.slug,
      tenantId: tenantId || null,
      sessionId: targetSessionId,
      to: String(to),
      defaultCountryCode: project.defaultCountryCode,
      renderedMessage,
      attachments: allAttachments,
      skipOptOutCheck: Boolean(skipOptOutCheck),
      runAt: runAtIso,
      status: 'queued',
      createdAt: nowIso,
    });

    if (shouldReturnImmediately) {
      if (!isScheduledForFuture && sessionStatus.connected) {
        this._drainSessionQueue(targetSessionId).catch(() => {});
      }
      return {
        success: true,
        queued: true,
        scheduled: isScheduledForFuture,
        deferredByBusinessHours,
        ...logEntry,
      };
    }

    // Synchronous wait on persistent queue execution
    return new Promise((resolve, reject) => {
      this.waiters.set(jobId, { resolve, reject });
      this._drainSessionQueue(targetSessionId).catch((err) => {
        if (this.waiters.has(jobId)) {
          this.waiters.delete(jobId);
          reject(err);
        }
      });
    });
  }

  async cancelQueuedJob(jobId, { projectId = null } = {}) {
    const removed = await this.queueStore.cancel(jobId, { projectId });
    await this.logService.updateLog(jobId, {
      status: 'cancelled',
      ackStatus: 'cancelled',
      cancelledAt: new Date().toISOString(),
    });
    return removed;
  }

  async sendBulk({
    projectId,
    tenantId = null,
    template = null,
    message = null,
    sessionId = null,
    sendAt = null,
    ignoreBusinessHours = false,
    recipients = [],
  }) {
    const project = await this.projectService.requireBySlug(projectId);
    if (!project.active) {
      throw new ApiError(403, `El proyecto '${project.slug}' está desactivado.`, 'PROJECT_INACTIVE');
    }

    const targetSessionId = sessionId || project.sessionId || this.config.defaultSessionId;
    this.whatsappManager.getSessionStatus(targetSessionId); // Validates session exists

    const batchId = `batch_${crypto.randomBytes(6).toString('hex')}`;
    const now = new Date().toISOString();

    await this.logService.createBatch({
      batchId,
      projectId: project.slug,
      tenantId: tenantId || null,
      sessionId: targetSessionId,
      template: template || null,
      total: recipients.length,
      queued: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
      status: 'queued',
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    });

    const jobs = [];
    let skipped = 0;

    for (const item of recipients) {
      try {
        const queuedJob = await this.sendMessage({
          projectId: project.slug,
          tenantId: item.tenantId ?? tenantId,
          to: item.to,
          template: item.template ?? template,
          variables: item.variables || {},
          message: item.message ?? message,
          media: item.media || null,
          attachments: item.attachments || [],
          sessionId: targetSessionId,
          async: true,
          sendAt: item.sendAt ?? sendAt,
          ignoreBusinessHours,
          idempotencyKey: item.idempotencyKey || null,
          metadata: item.metadata || null,
          batchId,
          skipRateLimit: true,
        });
        jobs.push({ to: item.to, jobId: queuedJob.jobId, status: queuedJob.status });
      } catch (error) {
        skipped += 1;
        jobs.push({ to: item.to, jobId: null, status: 'skipped', error: error.message });
      }
    }

    const batch = await this.logService.updateBatchCounters(batchId, (b) => {
      b.queued = jobs.length - skipped;
      b.skipped = skipped;
    });

    return { success: true, batch, jobs };
  }
}
