<?php

return [
    /*
    |--------------------------------------------------------------------------
    | URL base de la API centralizada de WhatsApp Bot
    |--------------------------------------------------------------------------
    */
    'base_url' => rtrim(env('WHATSAPP_BOT_URL', 'http://127.0.0.1:3001'), '/'),

    /*
    |--------------------------------------------------------------------------
    | X-API-Key asignada a este proyecto en el panel (/panel -> Proyectos)
    |--------------------------------------------------------------------------
    */
    'api_key' => env('WHATSAPP_BOT_API_KEY', ''),

    /*
    |--------------------------------------------------------------------------
    | Slug del proyecto (opcional: la API lo deduce de X-API-Key automáticamente)
    |--------------------------------------------------------------------------
    */
    'project' => env('WHATSAPP_BOT_PROJECT', ''),

    /*
    |--------------------------------------------------------------------------
    | Sesión de WhatsApp por defecto (opcional, usa la configurada en el proyecto)
    |--------------------------------------------------------------------------
    */
    'session_id' => env('WHATSAPP_BOT_SESSION', 'default'),

    /*
    |--------------------------------------------------------------------------
    | Secreto HMAC-SHA256 del proyecto para validar webhooks (X-Webhook-Signature)
    |--------------------------------------------------------------------------
    */
    'webhook_secret' => env('WHATSAPP_BOT_WEBHOOK_SECRET', ''),

    /*
    |--------------------------------------------------------------------------
    | Timeout HTTP en segundos
    |--------------------------------------------------------------------------
    */
    'timeout' => (int) env('WHATSAPP_BOT_TIMEOUT', 20),
];
