<div align="center">

<img src="docs/banner.jpg" alt="WhatsApp Bot Multi-Project API" width="100%" />

# 💬 WhatsApp Bot Multi-Project API

**Gateway centralizado y gratuito de WhatsApp basado en `whatsapp-web.js`**
*Envía mensajes, PDFs, alertas y avisos con plantillas personalizables por proyecto y por tenant desde una sola API.*

<p>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D%2018-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-4.x-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/whatsapp--web.js-1.34-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="whatsapp-web.js" />
  <img src="https://img.shields.io/badge/OpenAPI-3.0.3-6BA539?style=for-the-badge&logo=openapiinitiative&logoColor=white" alt="OpenAPI 3.0.3" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker Ready" />
  <img src="https://img.shields.io/badge/PM2-Ready-2B037A?style=for-the-badge&logo=pm2&logoColor=white" alt="PM2 Ready" />
</p>

<p>
  <a href="#-características-principales">Características</a> •
  <a href="#-arquitectura">Arquitectura</a> •
  <a href="#-inicio-rápido">Inicio rápido</a> •
  <a href="#-panel-web-y-documentación">Panel y Docs</a> •
  <a href="#-endpoints-principales">API REST</a> •
  <a href="#-despliegue-en-producción-vps">Despliegue VPS</a> •
  <a href="#-integración-con-laravel--php">Laravel</a>
</p>

</div>

---

## ✨ Características principales

| Área | Qué incluye |
| :--- | :--- |
| **🏢 Multi-Proyecto y Multi-Tenant** | Aislamiento por `X-API-Key`, firma/branding heredable por negocio y resolución de plantillas en cascada **`(proyecto, tenant) → (proyecto) → (_global)`**. |
| **🎨 Panel Web Visual (`/panel`)** | Vinculación por QR en vivo, editor de plantillas con **fichas visuales** (sin escribir código), vista previa real de WhatsApp, envío de prueba, métricas y modo claro/oscuro. |
| **📎 Adjuntos y Plantillas Fijas** | Envío de PDF, XML e imágenes vía **Base64** o **URL**, adjuntos fijos por plantilla (ej. datos bancarios o folletos) y **exportación/importación JSON** en 1 clic. |
| **🛡️ Cola Persistente y Anti-Baneo** | Cola en disco resistente a reinicios, pausas aleatorias entre envíos, simulación natural de *"escribiendo..."*, cupo diario por línea, deduplicación (`idempotencyKey`) y horario laboral automático. |
| **🕐 Envíos Programados y Masivos** | Programación por fecha/hora (`sendAt`), cancelación antes de salida y lotes masivos (`/send-bulk`) con seguimiento por `batchId`. |
| **🔁 Bidireccional y Grupos (`@g.us`)** | Palomitas reales de entrega y lectura (`message_ack`), listado de **grupos de WhatsApp**, respuestas automáticas por palabra clave / fuera de horario y **opt-out automático** (`BAJA` / `STOP`). |
| **🔐 Webhooks Firmados (HMAC)** | Eventos `message.sent`, `message.ack`, `message.incoming`, `contact.opt_out` y `session.disconnected` firmados con **HMAC-SHA256** (`X-Webhook-Signature`). |
| **📘 OpenAPI 3.0 + Postman** | Documentación interactiva con **Scalar** (`/docs`) y **Swagger UI** (`/swagger`), especificación dinámica (`/openapi.json`) y colección Postman v3 lista para correr. |

---

## 🧭 Arquitectura

```mermaid
flowchart LR
  A["Tus Proyectos<br/>(Laravel · Node · Python · SaaS)"] -->|"X-API-Key"| B["WhatsApp Bot API<br/>(Express + OpenAPI 3.0)"]
  P["Operador<br/>Panel Visual /panel"] -->|"X-Admin-Key"| B
  B --> T["Motor de Plantillas<br/>Tenant → Proyecto → Global"]
  B --> Q["Cola Persistente<br/>sendAt · Horario · Cupo"]
  Q --> W["whatsapp-web.js<br/>LocalAuth Multi-Sesión"]
  W -->|"Envíos · PDF · Grupos"| WA["WhatsApp"]
  WA -->|"message_ack · Entrantes · BAJA"| W
  W -->|"Webhooks HMAC-SHA256"| A
```

---

## 🚀 Inicio rápido

### Requisitos
- **Node.js `>= 18`**
- **Google Chrome** o **Chromium** instalado en el sistema *(o dejar que Puppeteer descargue Chromium omitiendo `PUPPETEER_SKIP_DOWNLOAD=true`)*

### Instalación local

```bash
# 1. Clonar el repositorio
git clone https://github.com/DavidFranco3/whatsapp_bot.git
cd whatsapp_bot

# 2. Instalar dependencias (si ya tienes Chrome/Chromium en tu máquina)
PUPPETEER_SKIP_DOWNLOAD=true npm install

# 3. Configurar variables de entorno
cp .env.example .env

# 4. Iniciar con WhatsApp real (abre Chrome headless y genera el QR)
npm start
```

> [!TIP]
> ¿Quieres probar toda la API y el panel sin abrir Chrome ni escanear un QR todavía? Arranca en **modo simulado**:
> ```bash
> npm run dev:mock
> ```

---

## 🖥️ Panel Web y Documentación

Una vez iniciado el servidor en el puerto configurado (`3001` por defecto):

| Recurso | URL | Descripción |
| :--- | :--- | :--- |
| **Panel de Control** | `http://localhost:3001/panel` | Vincula tu QR, personaliza plantillas visualmente, gestiona negocios, automatizaciones e historial. |
| **Documentación Scalar** | `http://localhost:3001/docs` | Interfaz moderna interactiva con **Test Request** y ejemplos automáticos en PHP, cURL y JS. |
| **Swagger UI** | `http://localhost:3001/swagger` | Explorador OpenAPI clásico (funciona 100% offline). |
| **OpenAPI JSON / YAML** | `http://localhost:3001/openapi.json` | Especificación lista para importar en Postman o Insomnia. |
| **Health Check** | `http://localhost:3001/health` | Estado del servicio y sesiones conectadas. |

---

## 🔌 Ejemplo rápido de uso (API)

Envía una plantilla personalizada autenticándote con la `X-API-Key` de tu proyecto (disponible en `/panel` → **Negocios**):

```bash
curl -X POST http://localhost:3001/api/v1/messages/send \
  -H "Content-Type: application/json" \
  -H "X-API-Key: wproj_tu_clave_aqui" \
  -d '{
    "to": "5551234567",
    "template": "recordatorio_pago",
    "variables": {
      "nombre": "María López",
      "monto": 1850,
      "fecha_limite": "15/12/2026",
      "referencia": "FAC-2026-089"
    },
    "idempotencyKey": "fac-2026-089-rec1"
  }'
```

---

## 📚 Endpoints principales

| Grupo | Rutas clave |
| :--- | :--- |
| **Mensajes** | `POST /api/v1/messages/send` · `POST /api/v1/messages/send-bulk` · `GET/DELETE /api/v1/messages/queue` · `GET /api/v1/messages/logs` · `POST /api/v1/messages/check-number` |
| **Plantillas** | `GET/POST/PUT/DELETE /api/v1/projects/:id/templates` · `POST .../preview` · `POST .../clone` · `GET /api/v1/templates/export` · `POST /api/v1/templates/import` |
| **Proyectos** | `GET/POST/PUT/DELETE /api/v1/projects` · `POST /api/v1/projects/:id/rotate-key` |
| **Sesiones** | `GET/POST /api/v1/sessions` · `GET .../:id/status` · `GET .../:id/qr` · `GET .../:id/groups` · `PUT .../:id/settings` · `POST .../:id/restart` · `POST .../:id/logout` |
| **Automatización** | `GET/POST/DELETE /api/v1/optouts` · `GET/POST/PUT/DELETE /api/v1/auto-replies` · `GET /api/v1/metrics` |

---

## 🚢 Despliegue en producción (VPS)

> [!IMPORTANT]
> Cambia `ADMIN_API_KEY` en `.env` por un secreto fuerte (`openssl rand -hex 32`) antes de exponer tu servidor. Todos los datos persistentes y sesiones de WhatsApp se guardan localmente en `./data`.

### Opción A: PM2 (recomendado en VPS Linux con Node.js)

```bash
npm install -g pm2
pm2 start ecosystem.config.cjs
pm2 save
```

### Opción B: Docker Compose (Chromium preconfigurado)

```bash
docker compose up -d --build
```

---

## 🧩 Integración con Laravel / PHP

Incluye un cliente listo para copiar en cualquier proyecto Laravel 9 / 10 / 11 (con soporte para plantillas, PDFs en Base64, envíos programados, grupos y validación de webhooks HMAC):

👉 Consulta la guía completa en [**`integrations/laravel/README.md`**](integrations/laravel/README.md).

---

## 🧪 Pruebas y validación

```bash
# Ejecutar suite automatizada (unitarias + integración)
npm test

# Validar colección y entorno Postman v3
npm run lint:postman
```

---

<div align="center">

Hecho por [**David Franco**](https://github.com/DavidFranco3)

</div>
