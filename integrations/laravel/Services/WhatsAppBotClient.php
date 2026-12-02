<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Cliente reutilizable para consumir la API centralizada de WhatsApp Bot
 * desde cualquier proyecto Laravel 9/10.
 *
 * Soporta plantillas personalizadas por proyecto/tenant, envíos programados (sendAt),
 * adjuntos PDF/XML Base64, grupos (@g.us), lista de exclusión (opt-out),
 * métricas y verificación de firma HMAC-SHA256 para webhooks entrantes.
 */
class WhatsAppBotClient
{
    protected string $baseUrl;
    protected string $apiKey;
    protected string $project;
    protected string $sessionId;
    protected string $webhookSecret;
    protected int $timeout;

    public function __construct(?string $apiKey = null, ?string $baseUrl = null)
    {
        $this->baseUrl       = rtrim($baseUrl ?? config('whatsapp_bot.base_url', 'http://127.0.0.1:3001'), '/');
        $this->apiKey        = $apiKey ?? (string) config('whatsapp_bot.api_key', '');
        $this->project       = (string) config('whatsapp_bot.project', '');
        $this->sessionId     = (string) config('whatsapp_bot.session_id', 'default');
        $this->webhookSecret = (string) config('whatsapp_bot.webhook_secret', '');
        $this->timeout       = (int) config('whatsapp_bot.timeout', 20);
    }

    protected function client(): PendingRequest
    {
        return Http::baseUrl($this->baseUrl)
            ->timeout($this->timeout)
            ->acceptJson()
            ->withHeaders([
                'X-API-Key' => $this->apiKey,
            ]);
    }

    /**
     * Verifica la firma HMAC-SHA256 de un webhook recibido desde WhatsApp Bot API.
     */
    public function verifyWebhookSignature(Request $request, ?string $secret = null): bool
    {
        $key = $secret ?? $this->webhookSecret;
        if ($key === '') {
            return false;
        }

        $signature = (string) $request->header('X-Webhook-Signature', '');
        $timestamp = (string) $request->header('X-Webhook-Timestamp', '');
        if ($signature === '' || $timestamp === '') {
            return false;
        }

        $expected = 'sha256=' . hash_hmac('sha256', "{$timestamp}.{$request->getContent()}", $key);
        return hash_equals($expected, $signature);
    }

    public function status(?string $sessionId = null): array
    {
        $sid = $sessionId ?? $this->sessionId;
        return $this->client()->get("/api/v1/sessions/{$sid}/status")->json() ?? ['connected' => false];
    }

    public function qr(?string $sessionId = null): array
    {
        $sid = $sessionId ?? $this->sessionId;
        return $this->client()->get("/api/v1/sessions/{$sid}/qr")->json() ?? ['available' => false];
    }

    /**
     * Lista los grupos de WhatsApp (@g.us) disponibles en la línea vinculada.
     */
    public function listGroups(?string $sessionId = null): array
    {
        $sid = $sessionId ?? $this->sessionId;
        return $this->client()->get("/api/v1/sessions/{$sid}/groups")->json() ?? ['success' => false, 'groups' => []];
    }

    public function metrics(): array
    {
        return $this->client()->get('/api/v1/metrics')->json() ?? ['success' => false];
    }

    public function sendTemplate(
        string $to,
        string $templateSlug,
        array $variables = [],
        array $options = []
    ): array {
        $payload = array_filter([
            'to'                  => $to,
            'template'            => $templateSlug,
            'variables'           => $variables,
            'tenantId'            => $options['tenantId'] ?? null,
            'media'               => $options['media'] ?? null,
            'attachments'         => $options['attachments'] ?? null,
            'sessionId'           => $options['sessionId'] ?? null,
            'async'               => $options['async'] ?? false,
            'sendAt'              => $options['sendAt'] ?? null,
            'ignoreBusinessHours' => $options['ignoreBusinessHours'] ?? false,
            'skipOptOutCheck'     => $options['skipOptOutCheck'] ?? false,
            'idempotencyKey'      => $options['idempotencyKey'] ?? null,
            'metadata'            => $options['metadata'] ?? null,
        ], fn ($v) => $v !== null);

        return $this->postMessage('/api/v1/messages/send', $payload);
    }

    /**
     * Programa el envío de una plantilla para una fecha/hora futura (ISO 8601 o Carbon).
     */
    public function scheduleTemplate(
        string $to,
        string $templateSlug,
        array $variables,
        string|\DateTimeInterface $sendAt,
        array $options = []
    ): array {
        $options['sendAt'] = $sendAt instanceof \DateTimeInterface
            ? $sendAt->format(\DateTimeInterface::ATOM)
            : $sendAt;

        return $this->sendTemplate($to, $templateSlug, $variables, $options);
    }

    public function sendText(string $to, string $message, array $options = []): array
    {
        $payload = array_filter([
            'to'                  => $to,
            'message'             => $message,
            'tenantId'            => $options['tenantId'] ?? null,
            'media'               => $options['media'] ?? null,
            'attachments'         => $options['attachments'] ?? null,
            'sessionId'           => $options['sessionId'] ?? null,
            'async'               => $options['async'] ?? false,
            'sendAt'              => $options['sendAt'] ?? null,
            'ignoreBusinessHours' => $options['ignoreBusinessHours'] ?? false,
            'idempotencyKey'      => $options['idempotencyKey'] ?? null,
            'metadata'            => $options['metadata'] ?? null,
        ], fn ($v) => $v !== null);

        return $this->postMessage('/api/v1/messages/send', $payload);
    }

    public function sendTemplateWithPdfBase64(
        string $to,
        string $templateSlug,
        array $variables,
        string $pdfBase64,
        string $filename = 'documento.pdf',
        array $options = []
    ): array {
        $options['media'] = [
            'base64'   => $pdfBase64,
            'mimetype' => 'application/pdf',
            'filename' => $filename,
        ];

        return $this->sendTemplate($to, $templateSlug, $variables, $options);
    }

    public function sendBulk(string $templateSlug, array $recipients, array $options = []): array
    {
        $payload = array_filter([
            'template'            => $templateSlug,
            'tenantId'            => $options['tenantId'] ?? null,
            'sessionId'           => $options['sessionId'] ?? null,
            'sendAt'              => $options['sendAt'] ?? null,
            'ignoreBusinessHours' => $options['ignoreBusinessHours'] ?? false,
            'recipients'          => $recipients,
        ], fn ($v) => $v !== null);

        return $this->postMessage('/api/v1/messages/send-bulk', $payload);
    }

    public function listQueue(): array
    {
        return $this->client()->get('/api/v1/messages/queue')->json() ?? ['success' => false, 'jobs' => []];
    }

    public function cancelQueued(string $jobId): array
    {
        return $this->client()->delete("/api/v1/messages/queue/{$jobId}")->json() ?? ['success' => false];
    }

    public function optOut(string $phone, string $reason = 'Solicitud del cliente'): array
    {
        return $this->postMessage('/api/v1/optouts', ['phone' => $phone, 'reason' => $reason]);
    }

    public function saveTemplate(string $slug, array $templateData, ?string $projectSlug = null): array
    {
        $project = $projectSlug ?: $this->project;
        return $this->client()->put("/api/v1/projects/{$project}/templates/{$slug}", $templateData)->json() ?? ['success' => false];
    }

    public function previewTemplate(string $slug, array $variables = [], ?string $tenantId = null, ?string $projectSlug = null): array
    {
        $project = $projectSlug ?: $this->project;
        return $this->client()->post("/api/v1/projects/{$project}/templates/{$slug}/preview", [
            'tenantId'  => $tenantId,
            'variables' => $variables,
        ])->json() ?? ['success' => false];
    }

    protected function postMessage(string $endpoint, array $payload): array
    {
        try {
            $response = $this->client()->post($endpoint, $payload);
            $json = $response->json() ?? [];

            if (!$response->successful()) {
                Log::warning('WhatsAppBotClient: fallo en petición', [
                    'endpoint' => $endpoint,
                    'status'   => $response->status(),
                    'error'    => $json['error'] ?? $response->body(),
                ]);
            }

            return array_merge(['http_status' => $response->status()], $json);
        } catch (\Throwable $e) {
            Log::warning('WhatsAppBotClient: excepción de conexión', [
                'endpoint' => $endpoint,
                'message'  => $e->getMessage(),
            ]);

            return [
                'success'     => false,
                'error'       => $e->getMessage(),
                'http_status' => 500,
            ];
        }
    }
}
