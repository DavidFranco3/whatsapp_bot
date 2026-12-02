<div align="center">

# 🧩 Integración con Laravel / PHP

**Cliente oficial listo para copiar en cualquier proyecto Laravel 9, 10 u 11**

<p>
  <img src="https://img.shields.io/badge/Laravel-9%20%7C%2010%20%7C%2011-FF2D20?style=for-the-badge&logo=laravel&logoColor=white" alt="Laravel" />
  <img src="https://img.shields.io/badge/PHP-%3E%3D%208.1-777BB4?style=for-the-badge&logo=php&logoColor=white" alt="PHP" />
  <img src="https://img.shields.io/badge/Webhooks-HMAC--SHA256-0F7A4D?style=for-the-badge" alt="HMAC" />
</p>

</div>

---

## ⚡ Instalación en 2 pasos

### 1. Copia los archivos a tu proyecto Laravel

| Archivo origen | Destino en tu proyecto Laravel |
| :--- | :--- |
| [`config/whatsapp_bot.php`](config/whatsapp_bot.php) | `config/whatsapp_bot.php` |
| [`Services/WhatsAppBotClient.php`](Services/WhatsAppBotClient.php) | `app/Services/WhatsAppBotClient.php` |

### 2. Configura tu `.env`

Obtén tu `X-API-Key` y tu `HMAC Secret` desde el panel (`http://localhost:3001/panel` → **Negocios** → activar *Mostrar claves*):

```env
WHATSAPP_BOT_URL=http://127.0.0.1:3001
WHATSAPP_BOT_API_KEY=wproj_tu_clave_generada
WHATSAPP_BOT_WEBHOOK_SECRET=wabot_wh_tu_secreto_hmac
WHATSAPP_BOT_PROJECT=mi-negocio
WHATSAPP_BOT_SESSION=default
```

---

## 📖 Ejemplos de uso

### 1. Envío con plantilla personalizada

```php
use App\Services\WhatsAppBotClient;

$wa = app(WhatsAppBotClient::class);

$wa->sendTemplate($cliente->telefono, 'recordatorio_pago', [
    'nombre'       => $cliente->nombre,
    'monto'        => 1250.00,
    'fecha_limite' => '15/12/2026',
    'referencia'   => 'FAC-2026-089',
]);
```

---

### 2. Multi-Tenant + Factura (PDF y XML en Base64)

```php
$wa->sendTemplate($cliente->telefono, 'factura_cfdi', [
    'emisor_nombre'   => $empresa->nombre,
    'receptor_nombre' => $cliente->razon_social,
    'uuid'            => $cfdi->uuid,
    'fecha_timbrado'  => $cfdi->fecha_timbrado,
    'total'           => $cfdi->total,
    'pdf_url'         => $pdfUrl,
], [
    'tenantId'       => $empresa->slug, // Usa la plantilla del tenant si fue personalizada
    'async'          => true,           // No bloquea la petición HTTP del usuario
    'idempotencyKey' => "cfdi-{$cfdi->uuid}",
    'attachments'    => [
        [
            'base64'   => base64_encode($pdfBytes),
            'mimetype' => 'application/pdf',
            'filename' => "{$cfdi->uuid}.pdf",
        ],
        [
            'base64'   => base64_encode($xmlBytes),
            'mimetype' => 'application/xml',
            'filename' => "{$cfdi->uuid}.xml",
        ],
    ],
]);
```

---

### 3. PDF Base64 rápido y envíos programados (`sendAt`)

```php
// Estado de cuenta con PDF adjunto
$wa->sendTemplateWithPdfBase64(
    $cliente->telefono,
    'estado_cuenta',
    [
        'cliente_nombre' => $cliente->nombre,
        'periodo'        => 'Noviembre 2026',
        'saldo_total'    => $saldo,
    ],
    $pdfBase64,
    'estado-cuenta.pdf'
);

// Programar recordatorio para mañana a las 9:00 AM
$wa->scheduleTemplate(
    $cliente->telefono,
    'recordatorio_pago',
    ['nombre' => $cliente->nombre, 'monto' => 1500],
    now()->addDay()->setTime(9, 0)
);
```

---

### 4. Envío masivo con pausas anti-baneo

```php
$wa->sendBulk('recordatorio_pendientes', $usuarios->map(fn ($u) => [
    'to'        => $u->telefono,
    'variables' => [
        'usuario'     => $u->name,
        'facturas'    => $u->pendientes->map(fn ($f) => [
            'folio'   => $f->folio,
            'cliente' => $f->cliente,
            'monto'   => $f->total,
        ])->all(),
        'url_sistema' => url('/pendientes'),
    ],
])->all());
```

---

### 5. Envío a un grupo de WhatsApp (`@g.us`)

```php
$grupos  = $wa->listGroups();
$groupId = $grupos['groups'][0]['id'] ?? null; // ej. 120363001122334455@g.us

if ($groupId) {
    $wa->sendTemplate($groupId, 'alerta_sistema', [
        'titulo'         => 'Corte del día completado',
        'mensaje'        => 'Todas las sucursales cerraron sin diferencias.',
        'categoria'      => 'Operación',
        'usuario_origen' => 'Sistema',
        'url'            => url('/reportes'),
    ]);
}
```

---

### 6. Recibir y validar Webhooks con firma HMAC-SHA256

```php
use App\Services\WhatsAppBotClient;
use Illuminate\Http\Request;

public function handleWhatsAppWebhook(Request $request, WhatsAppBotClient $wa)
{
    if (!$wa->verifyWebhookSignature($request)) {
        abort(401, 'Firma de webhook inválida');
    }

    $event = $request->header('X-Webhook-Event');
    $data  = $request->input('data');

    match ($event) {
        'message.ack'      => $this->actualizarLectura($data),      // ack: 2 = entregado, 3 = leído
        'message.incoming' => $this->procesarRespuesta($data),      // respuesta entrante del cliente
        'contact.opt_out'  => $this->marcarClienteSinAvisos($data), // el cliente respondió BAJA
        default            => null,
    };

    return response()->json(['ok' => true]);
}
```

---

<div align="center">

⬅️ [Volver al README principal](../../README.md)

</div>
