import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const CHROME_CANDIDATES = [
  process.env.CHROME_EXECUTABLE_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/snap/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);

export function detectChromeExecutable() {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore permission or stat errors
    }
  }
  return undefined;
}

function parseBool(value, fallback) {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function parseIntSafe(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseList(value, fallback) {
  if (value === undefined || value === '') return fallback;
  return String(value)
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function loadConfig(overrides = {}) {
  const rootDir = process.cwd();
  const dataDir = path.resolve(rootDir, overrides.dataDir ?? process.env.DATA_DIR ?? './data');

  const corsRaw = overrides.corsOrigins ?? process.env.CORS_ORIGINS ?? '*';
  const corsOrigins =
    corsRaw === '*'
      ? '*'
      : corsRaw
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);

  return {
    nodeEnv: overrides.nodeEnv ?? process.env.NODE_ENV ?? 'development',
    port: parseIntSafe(overrides.port ?? process.env.PORT, 3001),
    host: overrides.host ?? process.env.HOST ?? '0.0.0.0',
    adminApiKey: overrides.adminApiKey ?? process.env.ADMIN_API_KEY ?? 'wabot_admin_dev_change_me',
    whatsappTransport: (overrides.whatsappTransport ?? process.env.WHATSAPP_TRANSPORT ?? 'whatsapp').toLowerCase(),
    defaultSessionId: overrides.defaultSessionId ?? process.env.DEFAULT_SESSION_ID ?? 'default',
    autoStartSessions: parseBool(overrides.autoStartSessions ?? process.env.AUTO_START_SESSIONS, true),
    chromeExecutablePath: overrides.chromeExecutablePath ?? detectChromeExecutable(),
    puppeteerHeadless: parseBool(overrides.puppeteerHeadless ?? process.env.PUPPETEER_HEADLESS, true),
    defaultCountryCode: String(overrides.defaultCountryCode ?? process.env.DEFAULT_COUNTRY_CODE ?? '52').replace(/\D/g, ''),
    queueMinDelayMs: parseIntSafe(overrides.queueMinDelayMs ?? process.env.QUEUE_MIN_DELAY_MS, 1500),
    queueMaxDelayMs: parseIntSafe(overrides.queueMaxDelayMs ?? process.env.QUEUE_MAX_DELAY_MS, 3000),
    queueMaxRetries: parseIntSafe(overrides.queueMaxRetries ?? process.env.QUEUE_MAX_RETRIES, 2),
    schedulerPollMs: parseIntSafe(overrides.schedulerPollMs ?? process.env.SCHEDULER_POLL_MS, 2000),
    simulateTyping: parseBool(overrides.simulateTyping ?? process.env.SIMULATE_TYPING, true),
    autoReconnect: parseBool(overrides.autoReconnect ?? process.env.AUTO_RECONNECT, true),
    autoReconnectMaxAttempts: parseIntSafe(overrides.autoReconnectMaxAttempts ?? process.env.AUTO_RECONNECT_MAX_ATTEMPTS, 5),
    defaultDailyLimit: parseIntSafe(overrides.defaultDailyLimit ?? process.env.DEFAULT_DAILY_LIMIT, 0),
    webhookSecret: overrides.webhookSecret ?? process.env.WEBHOOK_SECRET ?? '',
    alertWebhookUrl: overrides.alertWebhookUrl ?? process.env.ALERT_WEBHOOK_URL ?? '',
    incomingWebhookUrl: overrides.incomingWebhookUrl ?? process.env.INCOMING_WEBHOOK_URL ?? '',
    optOutKeywords: parseList(
      overrides.optOutKeywords ?? process.env.OPT_OUT_KEYWORDS,
      ['baja', 'stop', 'cancelar avisos', 'no molestar', 'unsubscribe']
    ),
    optOutReplyText:
      overrides.optOutReplyText ??
      process.env.OPT_OUT_REPLY_TEXT ??
      'Entendido. Hemos dado de baja tu número y no recibirás más avisos automáticos.',
    defaultTimezone: overrides.defaultTimezone ?? process.env.DEFAULT_TIMEZONE ?? 'America/Mexico_City',
    dataDir,
    sessionsDir: path.join(dataDir, 'sessions'),
    corsOrigins,
    jsonBodyLimit: overrides.jsonBodyLimit ?? process.env.JSON_BODY_LIMIT ?? '25mb',
  };
}
