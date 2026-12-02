import crypto from 'node:crypto';

export function generateApiKey(slug) {
  const prefix = String(slug || 'proj')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8);
  return `wproj_${prefix}_${crypto.randomBytes(20).toString('hex')}`;
}

export function createInitialProjects() {
  const now = new Date().toISOString();
  return [
    {
      slug: 'mi-negocio',
      name: 'Mi Negocio (Demo)',
      description: 'Proyecto de ejemplo inicial — puedes editarlo o crear todos los que necesites.',
      sessionId: 'default',
      defaultCountryCode: '52',
      active: true,
      apiKey: generateApiKey('mi-negocio'),
      branding: {
        companyName: 'Mi Negocio',
        signature: 'Equipo de Atención a Clientes',
        footer: 'Este mensaje fue enviado automáticamente.',
        website: 'https://ejemplo.com',
        supportPhone: '',
      },
      rateLimitPerMinute: 30,
      webhookUrl: null,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createInitialTemplates() {
  const now = new Date().toISOString();
  const make = (projectId, slug, name, category, description, body, requiredVariables, sampleData) => ({
    id: `${projectId}::default::${slug}`,
    projectId,
    tenantId: null,
    slug,
    name,
    category,
    description,
    body: body.trim(),
    requiredVariables,
    sampleData,
    defaultAttachments: [],
    active: true,
    createdAt: now,
    updatedAt: now,
  });

  return [
    // =========================================================================
    // _global: Plantillas base reutilizables / personalizables por proyecto
    // =========================================================================
    make(
      '_global',
      'notificacion_general',
      'Notificación General',
      'general',
      'Aviso rápido para comunicar noticias o actualizaciones.',
      `*{{titulo}}* — {{project.branding.companyName}}

Hola *{{nombre}}*,

{{mensaje}}

🔗 Ver detalle: {{url}}

_{{project.branding.footer}}_`,
      ['mensaje'],
      {
        titulo: 'Aviso del Sistema',
        nombre: 'Juan Pérez',
        mensaje: 'Tu solicitud ha sido procesada correctamente.',
        url: 'https://ejemplo.com/detalle/102',
      }
    ),
    make(
      '_global',
      'codigo_2fa',
      'Código de Verificación',
      'seguridad',
      'Envía un código temporal para iniciar sesión de forma segura.',
      `🔐 *Código de verificación — {{project.branding.companyName}}*

Hola *{{nombre}}*, tu código de acceso es:

*{{codigo}}*

⏱️ Este código vence en *{{minutos}} minutos*.
No compartas este código con nadie.`,
      ['codigo'],
      {
        nombre: 'Ana García',
        codigo: '482910',
        minutos: 10,
      }
    ),
    make(
      '_global',
      'recordatorio_pago',
      'Recordatorio de Pago',
      'cobranza',
      'Recuerda al cliente un saldo pendiente y su fecha límite.',
      `💳 *Recordatorio de Pago* — {{project.branding.companyName}}

Hola *{{nombre}}*, te recordamos que tienes un saldo pendiente de *{{currency monto}}* con fecha límite *{{fecha_limite}}*.

• *Referencia:* {{referencia}}

_{{project.branding.footer}}_`,
      ['nombre', 'monto'],
      {
        nombre: 'María López',
        monto: 1850,
        fecha_limite: '15/12/2026',
        referencia: 'FAC-2026-089',
      }
    ),
    make(
      '_global',
      'factura_cfdi',
      'Factura Electrónica',
      'facturacion',
      'Envía al cliente su factura con folio fiscal, total y enlace de descarga.',
      `🧾 *Factura Electrónica* — {{emisor_nombre}}

Hola *{{receptor_nombre}}*, tu factura ya está lista:

• *Folio fiscal:* \`{{uuid}}\`
• *Fecha:* {{fecha_timbrado}}
• *Total:* {{currency total}}
• *Descargar PDF:* {{pdf_url}}

Gracias por tu preferencia.
_{{project.branding.signature}}_`,
      ['receptor_nombre', 'uuid', 'total'],
      {
        emisor_nombre: 'Mi Negocio S.A. de C.V.',
        receptor_nombre: 'Cliente Ejemplo S.A.',
        uuid: '8F3A9C10-4D2B-4E11-9A12-123456789ABC',
        fecha_timbrado: '02/12/2026 10:30',
        total: 2450.5,
        pdf_url: 'https://ejemplo.com/facturas/8F3A9C10.pdf',
      }
    ),
    make(
      '_global',
      'ticket_compra',
      'Ticket de Compra',
      'facturacion',
      'Envía el ticket de venta con enlace para facturar en línea.',
      `🧾 *Ticket de Compra — {{sucursal}}*

Hola *{{cliente}}*, gracias por tu compra:

• *Folio:* {{folio}}
• *Fecha:* {{fecha}}
• *Total:* {{currency total}}

🔗 Factura tu compra aquí:
{{url_facturacion}}

_{{project.branding.footer}}_`,
      ['folio', 'total'],
      {
        sucursal: 'Sucursal Centro',
        cliente: 'Ana Torres',
        folio: 'TKT-004821',
        fecha: '02/12/2026 11:15',
        total: 489.0,
        url_facturacion: 'https://ejemplo.com/facturar/TKT-004821',
      }
    ),
    make(
      '_global',
      'estado_cuenta',
      'Envío de Estado de Cuenta',
      'cobranza',
      'Acompaña el PDF del estado de cuenta actualizado del cliente.',
      `📄 *Estado de Cuenta — {{project.branding.companyName}}*

Hola *{{cliente_nombre}}*, adjuntamos tu estado de cuenta correspondiente a *{{periodo}}*.

• *Saldo total:* {{currency saldo_total}}

Quedamos atentos a cualquier duda.
_{{project.branding.signature}}_`,
      ['cliente_nombre'],
      {
        cliente_nombre: 'Empresa Ejemplo S.A.',
        periodo: 'Noviembre 2026',
        saldo_total: 14250.75,
      }
    ),
    make(
      '_global',
      'recordatorio_pendientes',
      'Resumen de Pendientes (Lista)',
      'operacion',
      'Envía una lista dinámica de folios o elementos pendientes.',
      `📋 *Resumen de Pendientes* — {{project.branding.companyName}}

Hola *{{usuario}}*, actualmente tienes *{{count facturas}}* elementos pendientes:
{{#each facturas}}
• Folio *{{this.folio}}* — {{this.cliente}} ({{currency this.monto}})
{{/each}}

🔗 Ir al sistema: {{url_sistema}}

_{{project.branding.footer}}_`,
      ['usuario', 'facturas'],
      {
        usuario: 'Laura Martínez',
        facturas: [
          { folio: 'F-1042', cliente: 'Cliente A', monto: 8500 },
          { folio: 'F-1049', cliente: 'Cliente B', monto: 4200 },
        ],
        url_sistema: 'https://ejemplo.com/pendientes',
      }
    ),
    make(
      '_global',
      'alerta_sistema',
      'Alerta Operativa',
      'alertas',
      'Notifica alertas importantes de operación o seguridad a tu equipo o grupo.',
      `🔔 *{{titulo}}*

{{mensaje}}

• *Categoría:* {{categoria}}
• *Registrado por:* {{usuario_origen}}

🔗 Ver detalle: {{url}}

_{{project.branding.footer}}_`,
      ['titulo', 'mensaje'],
      {
        titulo: 'Aviso de Operación',
        mensaje: 'Se registró un evento importante que requiere revisión.',
        categoria: 'Operación',
        usuario_origen: 'Administrador',
        url: 'https://ejemplo.com/alertas',
      }
    ),
  ];
}
