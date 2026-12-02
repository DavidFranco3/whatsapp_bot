import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { createApp } from '../src/app.js';

describe('WhatsApp Bot Multi-Project API — Full Suite', () => {
  let tmpDir;
  let runtime;
  let server;
  let baseUrl;
  const ADMIN_KEY = 'test_admin_secret_key_123';

  async function req(urlPath, { method = 'GET', headers = {}, body } = {}) {
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, headers: res.headers, text, json };
  }

  before(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wabot-test-'));
    runtime = await createApp({
      dataDir: tmpDir,
      adminApiKey: ADMIN_KEY,
      whatsappTransport: 'mock',
      autoStartSessions: true,
      queueMinDelayMs: 0,
      queueMaxDelayMs: 0,
      schedulerPollMs: 150,
    });

    await new Promise((resolve) => {
      server = runtime.app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await runtime.shutdown();
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('serves /health, /openapi.yaml, /openapi.json, /docs (Scalar), /swagger, and /panel', async () => {
    const health = await req('/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.ok, true);
    assert.equal(health.json.sessions[0].connected, true);

    const spec = await req('/openapi.yaml');
    assert.equal(spec.status, 200);
    assert.match(spec.text, /openapi: 3\.0\.3/);

    const specJson = await req('/openapi.json');
    assert.equal(specJson.status, 200);
    assert.ok(specJson.json.paths['/api/v1/messages/send']);
    assert.ok(specJson.json.paths['/api/v1/optouts']);
    assert.ok(specJson.json.paths['/api/v1/auto-replies']);
    assert.ok(specJson.json.paths['/api/v1/metrics']);

    const scalarDocs = await req('/docs');
    assert.equal(scalarDocs.status, 200);
    assert.match(scalarDocs.text, /openapi\.json/);

    const swaggerDocs = await req('/swagger/');
    assert.equal(swaggerDocs.status, 200);
    assert.match(swaggerDocs.text, /Swagger UI/i);

    const panel = await req('/panel/');
    assert.equal(panel.status, 200);
    assert.match(panel.text, /Mensajes de WhatsApp/);
  });

  it('enforces authentication and cross-project isolation', async () => {
    assert.equal((await req('/api/v1/projects')).status, 401);
    assert.equal((await req('/api/v1/messages/send', { method: 'POST', body: { to: '9981234567', message: 'Hi' } })).status, 401);

    const created = await req('/api/v1/projects', {
      method: 'POST',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: {
        slug: 'clinica-demo',
        name: 'Clínica Demo',
        branding: { companyName: 'Clínica Dental Demo', signature: 'Recepción' },
      },
    });
    assert.equal(created.status, 201);
    assert.ok(created.json.project.apiKey.startsWith('wproj_'));
    assert.ok(created.json.project.webhookSecret.startsWith('wabot_wh_'));

    const forbidden = await req('/api/v1/projects/mi-negocio/templates', {
      headers: { 'X-API-Key': created.json.project.apiKey },
    });
    assert.equal(forbidden.status, 403);
  });

  it('resolves templates in cascade (tenant -> project -> _global) and supports default attachments + export/import', async () => {
    const pdfBase64 = Buffer.from('%PDF-1.4 fixed attachment').toString('base64');

    const saved = await req('/api/v1/projects/mi-negocio/templates/con_adjunto_fijo', {
      method: 'PUT',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: {
        name: 'Aviso con Folleto',
        body: 'Hola *{{nombre}}*, te adjuntamos nuestros datos bancarios.',
        defaultAttachments: [
          { base64: pdfBase64, mimetype: 'application/pdf', filename: 'datos-bancarios.pdf' },
        ],
      },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.template.defaultAttachments.length, 1);

    // Sending with this template automatically attaches datos-bancarios.pdf
    const sent = await req('/api/v1/messages/send', {
      method: 'POST',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: {
        project: 'mi-negocio',
        to: '5551234567',
        template: 'con_adjunto_fijo',
        variables: { nombre: 'Ana' },
      },
    });
    assert.equal(sent.status, 200);
    assert.equal(sent.json.attachmentsCount, 1);

    // Tenant override cascade
    await req('/api/v1/projects/mi-negocio/templates/codigo_2fa', {
      method: 'PUT',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: {
        name: 'OTP Tenant Norte',
        tenantId: 'norte',
        body: 'Norte OTP: *{{codigo}}*',
      },
    });
    const prev = await req('/api/v1/projects/mi-negocio/templates/codigo_2fa/preview', {
      method: 'POST',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: { tenantId: 'norte', variables: { codigo: '778899' } },
    });
    assert.equal(prev.status, 200);
    assert.equal(prev.json.resolvedScope, 'tenant:norte');
    assert.match(prev.json.renderedText, /Norte OTP: \*778899\*/);

    // Export and Import round-trip
    const exported = await req('/api/v1/templates/export?project=mi-negocio', {
      headers: { 'X-Admin-Key': ADMIN_KEY },
    });
    assert.equal(exported.status, 200);
    assert.ok(exported.json.count >= 2);

    const imported = await req('/api/v1/templates/import', {
      method: 'POST',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: { templates: exported.json.templates, overwrite: true },
    });
    assert.equal(imported.status, 200);
    assert.equal(imported.json.updated, exported.json.count);
  });

  it('schedules messages (sendAt), lists persistent queue, cancels jobs, and enforces business hours', async () => {
    const futureIso = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const sched = await req('/api/v1/messages/send', {
      method: 'POST',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: {
        project: 'mi-negocio',
        to: '5552223344',
        message: 'Recordatorio programado',
        sendAt: futureIso,
      },
    });
    assert.equal(sched.status, 202);
    assert.equal(sched.json.scheduled, true);

    const queueList = await req('/api/v1/messages/queue?project=mi-negocio', {
      headers: { 'X-Admin-Key': ADMIN_KEY },
    });
    assert.equal(queueList.status, 200);
    assert.ok(queueList.json.jobs.some((j) => j.jobId === sched.json.jobId));

    const cancelled = await req(`/api/v1/messages/queue/${sched.json.jobId}`, {
      method: 'DELETE',
      headers: { 'X-Admin-Key': ADMIN_KEY },
    });
    assert.equal(cancelled.status, 200);

    const logAfterCancel = await req(`/api/v1/messages/logs/${sched.json.jobId}`, {
      headers: { 'X-Admin-Key': ADMIN_KEY },
    });
    assert.equal(logAfterCancel.json.log.status, 'cancelled');

    // Business hours deferral: set impossible 1-minute past window for today so message defers cleanly
    await req('/api/v1/projects/clinica-demo', {
      method: 'PUT',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: {
        businessHours: {
          enabled: true,
          start: '03:00',
          end: '03:01',
          days: [(new Date().getDay() + 1) % 7], // Tomorrow only -> guaranteed outside right now
          timezone: 'UTC',
        },
      },
    });

    const deferred = await req('/api/v1/messages/send', {
      method: 'POST',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: { project: 'clinica-demo', to: '9985550001', message: 'Aviso horario' },
    });
    assert.equal(deferred.status, 202);
    assert.equal(deferred.json.deferredByBusinessHours, true);
    await req(`/api/v1/messages/queue/${deferred.json.jobId}`, {
      method: 'DELETE',
      headers: { 'X-Admin-Key': ADMIN_KEY },
    });

    // Urgent OTP with ignoreBusinessHours: true sends immediately
    const urgent = await req('/api/v1/messages/send', {
      method: 'POST',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: {
        project: 'clinica-demo',
        to: '9985550001',
        message: 'Tu código urgente es 123456',
        ignoreBusinessHours: true,
      },
    });
    assert.equal(urgent.status, 200);
    assert.equal(urgent.json.status, 'sent');
  });

  it('tracks message_ack receipts, verifies HMAC-SHA256 webhooks, handles incoming opt-out ("BAJA") & keyword auto-replies', async () => {
    const receivedWebhooks = [];
    let webhookServer;
    let webhookUrl;

    await new Promise((resolve) => {
      webhookServer = http.createServer((request, response) => {
        let raw = '';
        request.on('data', (chunk) => {
          raw += chunk;
        });
        request.on('end', () => {
          receivedWebhooks.push({
            headers: request.headers,
            raw,
            json: JSON.parse(raw),
          });
          response.writeHead(200, { 'Content-Type': 'application/json' });
          response.end('{"ok":true}');
        });
      });
      webhookServer.listen(0, '127.0.0.1', () => {
        webhookUrl = `http://127.0.0.1:${webhookServer.address().port}/hook`;
        resolve();
      });
    });

    try {
      // Configure webhook on project 'mi-negocio' and read its webhookSecret
      await req('/api/v1/projects/mi-negocio', {
        method: 'PUT',
        headers: { 'X-Admin-Key': ADMIN_KEY },
        body: { webhookUrl },
      });
      const projList = await req('/api/v1/projects?revealKeys=true', {
        headers: { 'X-Admin-Key': ADMIN_KEY },
      });
      const demoProj = projList.json.projects.find((p) => p.slug === 'mi-negocio');

      // Send a message -> triggers message.sent webhook
      const sent = await req('/api/v1/messages/send', {
        method: 'POST',
        headers: { 'X-API-Key': demoProj.apiKey },
        body: { to: '5557778899', message: 'Hola cliente demo' },
      });
      assert.equal(sent.status, 200);

      // Simulate WhatsApp message_ack -> read (3)
      await runtime.services.whatsappManager.simulateAck(sent.json.messageId, 3);
      const updatedLog = await req(`/api/v1/messages/logs/${sent.json.jobId}`, {
        headers: { 'X-API-Key': demoProj.apiKey },
      });
      assert.equal(updatedLog.json.log.ack, 3);
      assert.equal(updatedLog.json.log.ackStatus, 'read');
      assert.ok(updatedLog.json.log.readAt);

      // Verify HMAC signature on the received message.ack webhook!
      const ackHook = receivedWebhooks.find((w) => w.headers['x-webhook-event'] === 'message.ack');
      assert.ok(ackHook, 'Expected message.ack webhook to be delivered');
      const expectedSig =
        'sha256=' +
        crypto
          .createHmac('sha256', demoProj.webhookSecret)
          .update(`${ackHook.headers['x-webhook-timestamp']}.${ackHook.raw}`)
          .digest('hex');
      assert.equal(ackHook.headers['x-webhook-signature'], expectedSig);

      // Add a keyword auto-reply rule and simulate incoming customer message
      const rule = await req('/api/v1/auto-replies', {
        method: 'POST',
        headers: { 'X-Admin-Key': ADMIN_KEY },
        body: {
          name: 'Consulta horario',
          matchType: 'contains',
          keywords: ['horario'],
          replyText: 'Atendemos de 8am a 8pm.',
          active: true,
        },
      });
      assert.equal(rule.status, 201);

      const historyBefore = runtime.services.whatsappManager.mockSentHistory.length;
      await runtime.services.whatsappManager.simulateIncoming({
        from: '5215557778899@c.us',
        body: 'Hola, cual es su horario?',
      });
      assert.ok(
        runtime.services.whatsappManager.mockSentHistory
          .slice(historyBefore)
          .some((m) => m.text === 'Atendemos de 8am a 8pm.'),
        'Expected keyword auto-reply to be dispatched'
      );

      // Simulate incoming "BAJA" -> auto opt-out blocks subsequent sends!
      await runtime.services.whatsappManager.simulateIncoming({
        from: '5215557778899@c.us',
        body: 'BAJA',
      });

      const blocked = await req('/api/v1/messages/send', {
        method: 'POST',
        headers: { 'X-API-Key': demoProj.apiKey },
        body: { to: '5557778899', message: 'Otro aviso' },
      });
      assert.equal(blocked.status, 422);
      assert.equal(blocked.json.code, 'CONTACT_OPTED_OUT');

      // Reactivate via DELETE /api/v1/optouts
      const reactivated = await req('/api/v1/optouts/5557778899', {
        method: 'DELETE',
        headers: { 'X-API-Key': demoProj.apiKey },
      });
      assert.equal(reactivated.status, 200);
    } finally {
      await new Promise((resolve) => webhookServer.close(resolve));
    }
  });

  it('lists WhatsApp groups, enforces daily session quota, and reports dashboard metrics', async () => {
    const groupsRes = await req('/api/v1/sessions/default/groups', {
      headers: { 'X-Admin-Key': ADMIN_KEY },
    });
    assert.equal(groupsRes.status, 200);
    assert.ok(groupsRes.json.groups.length >= 1);
    const groupId = groupsRes.json.groups[0].id;
    assert.ok(groupId.endsWith('@g.us'));

    // Send directly to a WhatsApp group
    const groupSend = await req('/api/v1/messages/send', {
      method: 'POST',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: { project: 'mi-negocio', to: groupId, message: 'Reporte completado' },
    });
    assert.equal(groupSend.status, 200);
    assert.equal(groupSend.json.chatId, groupId);

    // Daily quota enforcement
    const metricsBefore = await req('/api/v1/metrics', { headers: { 'X-Admin-Key': ADMIN_KEY } });
    const sentToday = metricsBefore.json.sessions[0].sentToday;

    await req('/api/v1/sessions/default/settings', {
      method: 'PUT',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: { dailyLimit: sentToday },
    });

    const quotaHit = await req('/api/v1/messages/send', {
      method: 'POST',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: { project: 'mi-negocio', to: '5551002003', message: 'Debe bloquear por cupo' },
    });
    assert.equal(quotaHit.status, 429);
    assert.equal(quotaHit.json.code, 'DAILY_QUOTA_EXCEEDED');

    // Restore unlimited quota
    await req('/api/v1/sessions/default/settings', {
      method: 'PUT',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: { dailyLimit: 0 },
    });

    const metrics = await req('/api/v1/metrics', { headers: { 'X-Admin-Key': ADMIN_KEY } });
    assert.equal(metrics.status, 200);
    assert.ok(metrics.json.today.sent >= 1);
    assert.ok(metrics.json.today.read >= 1);
  });

  it('recovers and dispatches persisted queued jobs after a server restart', async () => {
    const persistDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wabot-persist-'));
    try {
      const app1 = await createApp({
        dataDir: persistDir,
        adminApiKey: ADMIN_KEY,
        whatsappTransport: 'mock',
        autoStartSessions: false,
        queueMinDelayMs: 0,
        queueMaxDelayMs: 0,
        schedulerPollMs: 100,
      });

      const queued = await app1.services.messageService.sendMessage({
        projectId: 'mi-negocio',
        to: '5559991122',
        message: 'Mensaje sobreviviente al reinicio',
        async: true,
      });
      assert.equal(queued.queued, true);
      await app1.shutdown();

      // Boot 2: restart server with same dataDir and session connected -> job must drain automatically!
      const app2 = await createApp({
        dataDir: persistDir,
        adminApiKey: ADMIN_KEY,
        whatsappTransport: 'mock',
        autoStartSessions: true,
        queueMinDelayMs: 0,
        queueMaxDelayMs: 0,
        schedulerPollMs: 80,
      });

      await new Promise((r) => setTimeout(r, 250));
      const recoveredLog = await app2.services.logService.getLog(queued.jobId);
      assert.equal(recoveredLog.status, 'sent');
      assert.equal(recoveredLog.renderedMessage, 'Mensaje sobreviviente al reinicio');
      await app2.shutdown();
    } finally {
      await fs.rm(persistDir, { recursive: true, force: true });
    }
  });
});
