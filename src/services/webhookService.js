import crypto from 'node:crypto';

export function signWebhookPayload(rawBody, secret, timestamp) {
  if (!secret) return null;
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(`${timestamp}.${rawBody}`);
  return `sha256=${hmac.digest('hex')}`;
}

export class WebhookService {
  constructor(config) {
    this.config = config;
  }

  /**
   * Sends a JSON webhook signed with HMAC-SHA256 (X-Webhook-Signature).
   */
  async dispatch(url, event, data, secret = null) {
    const targetUrl = (url || '').trim();
    if (!targetUrl) return { delivered: false, skipped: true };

    const timestamp = String(Math.floor(Date.now() / 1000));
    const envelope = {
      event,
      timestamp: new Date().toISOString(),
      data,
    };
    const rawBody = JSON.stringify(envelope);
    const signingSecret = secret || this.config.webhookSecret || '';
    const signature = signWebhookPayload(rawBody, signingSecret, timestamp);

    const headers = {
      'Content-Type': 'application/json',
      'X-Webhook-Event': event,
      'X-Webhook-Timestamp': timestamp,
    };
    if (signature) {
      headers['X-Webhook-Signature'] = signature;
    }

    try {
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers,
        body: rawBody,
        signal: AbortSignal.timeout(6000),
      });
      return { delivered: res.ok, status: res.status };
    } catch (error) {
      console.warn(`[Webhook:${event}] Fallo enviando a ${targetUrl}:`, error.message);
      return { delivered: false, error: error.message };
    }
  }
}
