import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import wwebjs from 'whatsapp-web.js';
import { JsonStore } from '../storage/jsonStore.js';
import { ApiError } from '../utils/errors.js';
import { normalizePhoneInput } from '../utils/phone.js';

const { Client, LocalAuth, MessageMedia } = wwebjs;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBase64Media(media) {
  let raw = String(media.base64 || '').trim();
  let detectedMime = media.mimetype || '';

  const dataUrlMatch = raw.match(/^data:([^;]+);base64,(.+)$/s);
  if (dataUrlMatch) {
    detectedMime = detectedMime || dataUrlMatch[1];
    raw = dataUrlMatch[2];
  }

  if (!raw) {
    throw new ApiError(400, 'El campo media.base64 está vacío.', 'INVALID_MEDIA');
  }

  return {
    mimetype: detectedMime || 'application/octet-stream',
    data: raw,
    filename: media.filename || 'adjunto',
  };
}

export class WhatsAppManager {
  constructor(config) {
    this.config = config;
    this.store = new JsonStore(path.join(config.dataDir, 'sessions.json'), () => ({
      sessions: [
        {
          sessionId: config.defaultSessionId,
          label: 'Sesión Principal',
          autoStart: true,
          dailyLimit: config.defaultDailyLimit,
          autoReconnect: config.autoReconnect,
          simulateTyping: config.simulateTyping,
          createdAt: new Date().toISOString(),
        },
      ],
    }));

    /** @type {Map<string, any>} */
    this.runtime = new Map();
    /** @type {Array<any>} Recorded payloads in mock transport for tests */
    this.mockSentHistory = [];
    this.shuttingDown = false;

    this.hooks = {
      onSessionReady: null,
      onSessionDisconnected: null,
      onMessageAck: null,
      onIncomingMessage: null,
    };
  }

  setHooks(hooks = {}) {
    this.hooks = { ...this.hooks, ...hooks };
  }

  async init() {
    const { sessions } = await this.store.read();
    for (const meta of sessions) {
      this._ensureRuntimeEntry(meta);
      if (this.config.autoStartSessions && meta.autoStart !== false) {
        this.startSession(meta.sessionId).catch((err) => {
          console.error(`[WA:${meta.sessionId}] Error iniciando sesión:`, err.message);
        });
      }
    }
  }

  _ensureRuntimeEntry(meta) {
    if (!this.runtime.has(meta.sessionId)) {
      this.runtime.set(meta.sessionId, {
        sessionId: meta.sessionId,
        label: meta.label || meta.sessionId,
        transport: this.config.whatsappTransport,
        dailyLimit: meta.dailyLimit ?? this.config.defaultDailyLimit,
        autoReconnect: meta.autoReconnect ?? this.config.autoReconnect,
        simulateTyping: meta.simulateTyping ?? this.config.simulateTyping,
        status: 'idle',
        connected: false,
        qr: null,
        qrDataUrl: null,
        qrUpdatedAt: null,
        phone: null,
        pushname: null,
        readyAt: null,
        lastError: null,
        client: null,
        starting: false,
        manualStop: false,
        reconnectAttempts: 0,
        reconnectTimer: null,
      });
    } else {
      const entry = this.runtime.get(meta.sessionId);
      entry.label = meta.label || entry.label;
      if (meta.dailyLimit !== undefined) entry.dailyLimit = meta.dailyLimit;
      if (meta.autoReconnect !== undefined) entry.autoReconnect = meta.autoReconnect;
      if (meta.simulateTyping !== undefined) entry.simulateTyping = meta.simulateTyping;
    }
    return this.runtime.get(meta.sessionId);
  }

  getSessionStatus(sessionId) {
    const id = String(sessionId || this.config.defaultSessionId).trim();
    const entry = this.runtime.get(id);
    if (!entry) {
      throw new ApiError(404, `Sesión de WhatsApp '${id}' no encontrada.`, 'SESSION_NOT_FOUND');
    }

    return {
      sessionId: entry.sessionId,
      label: entry.label,
      transport: entry.transport,
      connected: entry.connected,
      status: entry.status,
      phone: entry.phone,
      pushname: entry.pushname,
      hasQr: Boolean(entry.qr),
      qrUpdatedAt: entry.qrUpdatedAt,
      readyAt: entry.readyAt,
      lastError: entry.lastError,
      dailyLimit: entry.dailyLimit ?? 0,
      autoReconnect: Boolean(entry.autoReconnect),
      simulateTyping: Boolean(entry.simulateTyping),
      reconnectAttempts: entry.reconnectAttempts || 0,
    };
  }

  listSessions() {
    return Array.from(this.runtime.keys()).map((id) => this.getSessionStatus(id));
  }

  async updateSessionSettings(sessionId, settings) {
    const id = String(sessionId || '').trim();
    const entry = this.runtime.get(id);
    if (!entry) {
      throw new ApiError(404, `Sesión '${id}' no encontrada.`, 'SESSION_NOT_FOUND');
    }

    await this.store.update((draft) => {
      const meta = draft.sessions.find((s) => s.sessionId === id);
      if (!meta) return;
      if (settings.label !== undefined) meta.label = settings.label.trim();
      if (settings.dailyLimit !== undefined) meta.dailyLimit = Math.max(0, Number(settings.dailyLimit) || 0);
      if (settings.autoReconnect !== undefined) meta.autoReconnect = Boolean(settings.autoReconnect);
      if (settings.simulateTyping !== undefined) meta.simulateTyping = Boolean(settings.simulateTyping);
    });

    if (settings.label !== undefined) entry.label = settings.label.trim();
    if (settings.dailyLimit !== undefined) entry.dailyLimit = Math.max(0, Number(settings.dailyLimit) || 0);
    if (settings.autoReconnect !== undefined) entry.autoReconnect = Boolean(settings.autoReconnect);
    if (settings.simulateTyping !== undefined) entry.simulateTyping = Boolean(settings.simulateTyping);

    return this.getSessionStatus(id);
  }

  getSessionQr(sessionId) {
    const id = String(sessionId || this.config.defaultSessionId).trim();
    const entry = this.runtime.get(id);
    if (!entry) {
      throw new ApiError(404, `Sesión de WhatsApp '${id}' no encontrada.`, 'SESSION_NOT_FOUND');
    }

    if (entry.connected) {
      return {
        sessionId: id,
        available: false,
        connected: true,
        qr: null,
        qrDataUrl: null,
        message: 'La sesión ya está conectada y lista para enviar mensajes.',
      };
    }

    if (entry.qr) {
      return {
        sessionId: id,
        available: true,
        connected: false,
        qr: entry.qr,
        qrDataUrl: entry.qrDataUrl,
        qrUpdatedAt: entry.qrUpdatedAt,
        message: 'Escanea este código QR desde WhatsApp > Dispositivos vinculados.',
      };
    }

    return {
      sessionId: id,
      available: false,
      connected: false,
      qr: null,
      qrDataUrl: null,
      status: entry.status,
      message:
        entry.lastError ||
        (entry.status === 'initializing'
          ? 'Inicializando cliente de WhatsApp, generando QR...'
          : 'QR aún no disponible.'),
    };
  }

  async createSession({ sessionId, label, autoStart = true, dailyLimit, autoReconnect, simulateTyping }) {
    const normalized = String(sessionId || '')
      .trim()
      .toLowerCase();
    if (!/^[a-z0-9][a-z0-9_-]{1,39}$/.test(normalized)) {
      throw new ApiError(
        400,
        'sessionId debe usar minúsculas, números, guiones o guiones bajos (2-40 caracteres).',
        'INVALID_SESSION_ID'
      );
    }

    const meta = await this.store.update((draft) => {
      if (draft.sessions.some((s) => s.sessionId === normalized)) {
        throw new ApiError(409, `La sesión '${normalized}' ya existe.`, 'SESSION_EXISTS');
      }
      const created = {
        sessionId: normalized,
        label: (label || normalized).trim(),
        autoStart: Boolean(autoStart),
        dailyLimit: dailyLimit ?? this.config.defaultDailyLimit,
        autoReconnect: autoReconnect ?? this.config.autoReconnect,
        simulateTyping: simulateTyping ?? this.config.simulateTyping,
        createdAt: new Date().toISOString(),
      };
      draft.sessions.push(created);
      return created;
    });

    this._ensureRuntimeEntry(meta);

    if (autoStart) {
      this.startSession(normalized).catch((err) => {
        console.error(`[WA:${normalized}] Error al arrancar sesión:`, err.message);
      });
    }

    return this.getSessionStatus(normalized);
  }

  _scheduleReconnect(entry) {
    if (this.shuttingDown || entry.manualStop || !entry.autoReconnect) return;
    const maxAttempts = this.config.autoReconnectMaxAttempts ?? 5;
    if (entry.reconnectAttempts >= maxAttempts) {
      console.warn(`[WA:${entry.sessionId}] Máximo de reintentos de reconexión (${maxAttempts}) alcanzado.`);
      return;
    }

    entry.reconnectAttempts += 1;
    const delayMs = Math.min(60_000, 5000 * 2 ** (entry.reconnectAttempts - 1));
    console.log(`[WA:${entry.sessionId}] Reintento de reconexión #${entry.reconnectAttempts} en ${Math.round(delayMs / 1000)}s...`);

    clearTimeout(entry.reconnectTimer);
    entry.reconnectTimer = setTimeout(() => {
      this.restartSession(entry.sessionId).catch((err) => {
        console.error(`[WA:${entry.sessionId}] Error en reconexión automática:`, err.message);
      });
    }, delayMs);
    entry.reconnectTimer.unref();
  }

  async startSession(sessionId) {
    const id = String(sessionId || this.config.defaultSessionId).trim();
    const entry = this.runtime.get(id);
    if (!entry) {
      throw new ApiError(404, `Sesión '${id}' no encontrada.`, 'SESSION_NOT_FOUND');
    }

    if (entry.starting || entry.connected) {
      return this.getSessionStatus(id);
    }

    clearTimeout(entry.reconnectTimer);
    entry.manualStop = false;
    entry.starting = true;
    entry.status = 'initializing';
    entry.lastError = null;
    entry.qr = null;
    entry.qrDataUrl = null;

    if (this.config.whatsappTransport === 'mock') {
      entry.connected = true;
      entry.status = 'ready';
      entry.phone = '5219990000000';
      entry.pushname = `MockBot (${id})`;
      entry.readyAt = new Date().toISOString();
      entry.starting = false;
      entry.reconnectAttempts = 0;
      if (this.hooks.onSessionReady) {
        Promise.resolve(this.hooks.onSessionReady(id)).catch(() => {});
      }
      return this.getSessionStatus(id);
    }

    try {
      await fs.mkdir(this.config.sessionsDir, { recursive: true });

      const puppeteerOpts = {
        headless: this.config.puppeteerHeadless,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu',
        ],
      };

      if (this.config.chromeExecutablePath) {
        puppeteerOpts.executablePath = this.config.chromeExecutablePath;
      }

      const client = new Client({
        authStrategy: new LocalAuth({
          clientId: id,
          dataPath: this.config.sessionsDir,
        }),
        puppeteer: puppeteerOpts,
      });

      entry.client = client;

      client.on('qr', async (qr) => {
        entry.status = 'qr';
        entry.connected = false;
        entry.qr = qr;
        entry.qrUpdatedAt = new Date().toISOString();
        entry.lastError = null;
        try {
          entry.qrDataUrl = await QRCode.toDataURL(qr, { width: 320, margin: 2 });
        } catch {
          entry.qrDataUrl = null;
        }
        console.log(`[WA:${id}] Código QR generado. Escanea en /panel.`);
      });

      client.on('authenticated', () => {
        entry.status = 'authenticated';
        entry.qr = null;
        entry.qrDataUrl = null;
        entry.lastError = null;
      });

      client.on('ready', () => {
        entry.status = 'ready';
        entry.connected = true;
        entry.starting = false;
        entry.reconnectAttempts = 0;
        entry.qr = null;
        entry.qrDataUrl = null;
        entry.lastError = null;
        entry.readyAt = new Date().toISOString();
        entry.phone = client.info?.wid?.user || null;
        entry.pushname = client.info?.pushname || null;
        console.log(`[WA:${id}] Conectado como ${entry.pushname || ''} (${entry.phone || 'N/A'}).`);
        if (this.hooks.onSessionReady) {
          Promise.resolve(this.hooks.onSessionReady(id)).catch(() => {});
        }
      });

      client.on('auth_failure', (msg) => {
        entry.status = 'auth_failure';
        entry.connected = false;
        entry.starting = false;
        entry.lastError = `Fallo de autenticación: ${msg}`;
        if (this.hooks.onSessionDisconnected) {
          Promise.resolve(this.hooks.onSessionDisconnected(id, `auth_failure: ${msg}`)).catch(() => {});
        }
      });

      client.on('disconnected', (reason) => {
        entry.status = 'disconnected';
        entry.connected = false;
        entry.starting = false;
        entry.readyAt = null;
        entry.lastError = `Desconectado: ${reason}`;
        console.warn(`[WA:${id}] Desconectado:`, reason);
        if (this.hooks.onSessionDisconnected) {
          Promise.resolve(this.hooks.onSessionDisconnected(id, String(reason))).catch(() => {});
        }
        this._scheduleReconnect(entry);
      });

      // Delivery & read receipts (✓, ✓✓, blue ✓✓)
      client.on('message_ack', (msg, ack) => {
        const messageId = msg?.id?._serialized || msg?.id?.id;
        if (messageId && this.hooks.onMessageAck) {
          Promise.resolve(this.hooks.onMessageAck({ sessionId: id, messageId, ack })).catch(() => {});
        }
      });

      // Incoming messages from customers / contacts
      client.on('message', async (msg) => {
        if (!msg || msg.fromMe || msg.from === 'status@broadcast') return;
        if (!this.hooks.onIncomingMessage) return;

        let pushname = null;
        try {
          const contact = await msg.getContact();
          pushname = contact?.pushname || contact?.name || null;
        } catch {
          // Optional metadata
        }

        const payload = {
          sessionId: id,
          messageId: msg.id?._serialized || null,
          from: msg.from,
          phone: String(msg.from || '').replace(/@.+$/, ''),
          isGroup: String(msg.from || '').endsWith('@g.us'),
          pushname,
          body: msg.body || '',
          type: msg.type || 'chat',
          hasMedia: Boolean(msg.hasMedia),
          timestamp: msg.timestamp ? new Date(msg.timestamp * 1000).toISOString() : new Date().toISOString(),
        };

        Promise.resolve(this.hooks.onIncomingMessage(payload)).catch((err) => {
          console.error(`[WA:${id}] Error procesando mensaje entrante:`, err.message);
        });
      });

      await client.initialize();
    } catch (error) {
      entry.status = 'error';
      entry.connected = false;
      entry.starting = false;
      entry.lastError = error.message;
      throw error;
    }

    return this.getSessionStatus(id);
  }

  async restartSession(sessionId) {
    const id = String(sessionId || this.config.defaultSessionId).trim();
    const entry = this.runtime.get(id);
    if (!entry) {
      throw new ApiError(404, `Sesión '${id}' no encontrada.`, 'SESSION_NOT_FOUND');
    }

    clearTimeout(entry.reconnectTimer);
    if (entry.client) {
      try {
        await entry.client.destroy();
      } catch {
        // Ignore cleanup errors
      }
      entry.client = null;
    }

    entry.connected = false;
    entry.starting = false;
    entry.status = 'idle';
    entry.qr = null;
    entry.qrDataUrl = null;

    this.startSession(id).catch((err) => {
      console.error(`[WA:${id}] Error al reiniciar sesión:`, err.message);
    });

    return this.getSessionStatus(id);
  }

  async logoutSession(sessionId) {
    const id = String(sessionId || this.config.defaultSessionId).trim();
    const entry = this.runtime.get(id);
    if (!entry) {
      throw new ApiError(404, `Sesión '${id}' no encontrada.`, 'SESSION_NOT_FOUND');
    }

    entry.manualStop = true;
    clearTimeout(entry.reconnectTimer);

    if (entry.client) {
      try {
        await entry.client.logout();
      } catch {
        // Fallback to destroy
      }
      try {
        await entry.client.destroy();
      } catch {
        // Ignore
      }
      entry.client = null;
    }

    const authPath = path.join(this.config.sessionsDir, `session-${id}`);
    await fs.rm(authPath, { recursive: true, force: true }).catch(() => {});

    entry.connected = false;
    entry.starting = false;
    entry.status = 'disconnected';
    entry.phone = null;
    entry.pushname = null;
    entry.qr = null;
    entry.qrDataUrl = null;
    entry.readyAt = null;

    return this.getSessionStatus(id);
  }

  async deleteSession(sessionId) {
    const id = String(sessionId || '').trim();
    if (id === this.config.defaultSessionId) {
      throw new ApiError(400, 'No se puede eliminar la sesión por defecto.', 'CANNOT_DELETE_DEFAULT_SESSION');
    }

    if (!this.runtime.has(id)) {
      throw new ApiError(404, `Sesión '${id}' no encontrada.`, 'SESSION_NOT_FOUND');
    }

    await this.logoutSession(id);
    this.runtime.delete(id);

    await this.store.update((draft) => {
      draft.sessions = draft.sessions.filter((s) => s.sessionId !== id);
    });

    return { sessionId: id, deleted: true };
  }

  /**
   * Lists WhatsApp groups (@g.us) available on a connected session.
   */
  async listGroups(sessionId) {
    const id = String(sessionId || this.config.defaultSessionId).trim();
    const entry = this.runtime.get(id);
    if (!entry) {
      throw new ApiError(404, `Sesión '${id}' no encontrada.`, 'SESSION_NOT_FOUND');
    }
    if (!entry.connected) {
      throw new ApiError(503, `La sesión '${id}' no está conectada.`, 'WHATSAPP_NOT_CONNECTED');
    }

    if (entry.transport === 'mock') {
      return [
        { id: '120363001122334455@g.us', name: 'Alertas Operación y Caja', participantsCount: 8, description: 'Grupo interno de prueba' },
        { id: '120363009988776655@g.us', name: 'Administración y Cobranza', participantsCount: 5, description: 'Equipo administrativo' },
      ];
    }

    const chats = await entry.client.getChats();
    return chats
      .filter((c) => c.isGroup)
      .map((g) => ({
        id: g.id?._serialized,
        name: g.name || 'Grupo sin nombre',
        participantsCount: Array.isArray(g.participants) ? g.participants.length : 0,
        description: g.description || '',
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async resolveChatId(sessionId, rawPhone, defaultCountryCode) {
    const entry = this.runtime.get(sessionId);
    if (!entry) {
      throw new ApiError(404, `Sesión '${sessionId}' no encontrada.`, 'SESSION_NOT_FOUND');
    }
    if (!entry.connected) {
      throw new ApiError(
        503,
        `La sesión de WhatsApp '${sessionId}' no está conectada (estado: ${entry.status}). Escanea el QR primero.`,
        'WHATSAPP_NOT_CONNECTED'
      );
    }

    const normalized = normalizePhoneInput(rawPhone, defaultCountryCode);
    if (normalized.explicitJid) {
      return {
        chatId: normalized.explicitJid,
        registered: true,
        normalizedNumber: normalized.primaryDigits,
      };
    }

    if (entry.transport === 'mock') {
      return {
        chatId: `${normalized.primaryDigits}@c.us`,
        registered: true,
        normalizedNumber: normalized.primaryDigits,
      };
    }

    for (const candidate of normalized.candidates) {
      const numberId = await entry.client.getNumberId(candidate);
      if (numberId?._serialized) {
        return {
          chatId: numberId._serialized,
          registered: true,
          normalizedNumber: numberId.user || candidate,
        };
      }
    }

    return {
      chatId: null,
      registered: false,
      normalizedNumber: normalized.primaryDigits,
    };
  }

  async checkNumber(sessionId, rawPhone, defaultCountryCode) {
    return this.resolveChatId(sessionId, rawPhone, defaultCountryCode);
  }

  async _buildMediaObject(mediaInput) {
    if (mediaInput.base64) {
      const parsed = parseBase64Media(mediaInput);
      return new MessageMedia(parsed.mimetype, parsed.data, parsed.filename);
    }
    if (mediaInput.url) {
      try {
        return await MessageMedia.fromUrl(mediaInput.url, {
          unsafeMime: true,
          filename: mediaInput.filename,
        });
      } catch (error) {
        throw new ApiError(
          400,
          `No se pudo descargar el adjunto desde URL (${mediaInput.url}): ${error.message}`,
          'MEDIA_DOWNLOAD_FAILED'
        );
      }
    }
    throw new ApiError(400, 'Cada adjunto debe incluir "base64" o "url".', 'INVALID_MEDIA');
  }

  async dispatch({ sessionId, to, defaultCountryCode, text, attachments = [] }) {
    const resolved = await this.resolveChatId(sessionId, to, defaultCountryCode);
    if (!resolved.registered || !resolved.chatId) {
      throw new ApiError(422, `El número '${to}' no está registrado en WhatsApp.`, 'NUMBER_NOT_REGISTERED');
    }

    const entry = this.runtime.get(sessionId);

    if (entry.transport === 'mock') {
      const fakeId = `mock_${crypto.randomBytes(8).toString('hex')}`;
      const record = {
        messageId: fakeId,
        sessionId,
        chatId: resolved.chatId,
        normalizedTo: resolved.normalizedNumber,
        text,
        attachmentsCount: attachments.length,
        attachmentFilenames: attachments.map((a) => a.filename || a.url || 'adjunto'),
        sentAt: new Date().toISOString(),
      };
      this.mockSentHistory.push(record);
      return {
        messageId: fakeId,
        messageIds: [fakeId],
        chatId: resolved.chatId,
        normalizedTo: resolved.normalizedNumber,
        sentAt: record.sentAt,
      };
    }

    // Natural anti-ban typing simulation before sending
    if (entry.simulateTyping) {
      try {
        const chat = await entry.client.getChatById(resolved.chatId);
        await chat.sendStateTyping();
        await sleep(450 + Math.floor(Math.random() * 450));
        await chat.clearState();
      } catch {
        // Non-fatal if chat doesn't exist yet on WhatsApp Web
      }
    }

    const sentIds = [];
    const hasText = Boolean(text && text.trim().length > 0);

    if (attachments.length === 0) {
      const sent = await entry.client.sendMessage(resolved.chatId, text);
      sentIds.push(sent.id?._serialized || sent.id?.id || null);
    } else {
      let textSentAsCaption = false;
      if (hasText && text.length > 1000) {
        const sentText = await entry.client.sendMessage(resolved.chatId, text);
        sentIds.push(sentText.id?._serialized || sentText.id?.id || null);
      }

      for (let i = 0; i < attachments.length; i += 1) {
        const item = attachments[i];
        const mediaObj = await this._buildMediaObject(item);
        const options = {};

        if (item.caption) {
          options.caption = item.caption;
        } else if (i === 0 && hasText && text.length <= 1000 && !textSentAsCaption) {
          options.caption = text;
          textSentAsCaption = true;
        }

        const sentMedia = await entry.client.sendMessage(resolved.chatId, mediaObj, options);
        sentIds.push(sentMedia.id?._serialized || sentMedia.id?.id || null);
      }
    }

    return {
      messageId: sentIds[0] || null,
      messageIds: sentIds.filter(Boolean),
      chatId: resolved.chatId,
      normalizedTo: resolved.normalizedNumber,
      sentAt: new Date().toISOString(),
    };
  }

  /** Test helpers for mock transport */
  async simulateAck(messageId, ack, sessionId = this.config.defaultSessionId) {
    if (this.hooks.onMessageAck) {
      await this.hooks.onMessageAck({ sessionId, messageId, ack });
    }
  }

  async simulateIncoming({ sessionId = this.config.defaultSessionId, from, body, pushname = 'Cliente Prueba', hasMedia = false }) {
    if (this.hooks.onIncomingMessage) {
      await this.hooks.onIncomingMessage({
        sessionId,
        messageId: `in_${crypto.randomBytes(6).toString('hex')}`,
        from,
        phone: String(from || '').replace(/@.+$/, ''),
        isGroup: String(from || '').endsWith('@g.us'),
        pushname,
        body,
        type: 'chat',
        hasMedia,
        timestamp: new Date().toISOString(),
      });
    }
  }

  async shutdownAll() {
    this.shuttingDown = true;
    for (const entry of this.runtime.values()) {
      clearTimeout(entry.reconnectTimer);
      if (entry.client) {
        try {
          await entry.client.destroy();
        } catch {
          // Ignore shutdown errors
        }
        entry.client = null;
      }
    }
  }
}
