(() => {
  const STORAGE_KEY = 'wabot_admin_api_key';
  const THEME_KEY = 'wabot_panel_theme';
  const DEFAULT_DEV_KEY = 'wabot_admin_dev_change_me';

  const FIELD_META = {
    nombre: { label: 'Nombre', icon: '👤', sample: 'Carlos Ramírez' },
    cliente: { label: 'Cliente', icon: '👤', sample: 'Carlos Ramírez' },
    'cliente.nombre': { label: 'Nombre del cliente', icon: '👤', sample: 'Carlos Ramírez' },
    'cliente.saldo': { label: 'Saldo pendiente', icon: '💰', sample: 1200, currency: true },
    'cliente.dia_corte': { label: 'Día de corte', icon: '📅', sample: '15' },
    receptor_nombre: { label: 'Nombre del cliente', icon: '👤', sample: 'Comercializadora del Norte' },
    emisor_nombre: { label: 'Emisor', icon: '🏢', sample: 'Mi Negocio S.A.' },
    cliente_nombre: { label: 'Nombre del cliente', icon: '👤', sample: 'Empresa Ejemplo S.A.' },
    firmante_nombre: { label: 'Quien firma', icon: '👤', sample: 'Miguel Herrera' },
    usuario: { label: 'Usuario', icon: '👤', sample: 'Laura Martínez' },
    usuario_origen: { label: 'Registrado por', icon: '👤', sample: 'Administrador' },
    aprobador: { label: 'Aprobador', icon: '👤', sample: 'Patricia Vega' },
    solicitante: { label: 'Solicitante', icon: '👤', sample: 'Fernando Ruiz' },
    proveedor: { label: 'Proveedor', icon: '🏢', sample: 'Proveedor Ejemplo' },
    empresa: { label: 'Empresa', icon: '🏢', sample: 'Comercial Ejemplo' },
    nombre_comercial: { label: 'Nombre comercial', icon: '🏢', sample: 'Mi Negocio' },
    tenant: { label: 'Empresa', icon: '🏢', sample: 'Empresa Demo S.A.' },
    sucursal: { label: 'Sucursal', icon: '🏪', sample: 'Sucursal Centro' },
    cajero: { label: 'Cajero', icon: '👤', sample: 'Luis Gómez' },
    turno: { label: 'Turno', icon: '🔢', sample: '142' },
    folio: { label: 'Folio', icon: '🧾', sample: 'F-1042' },
    uuid: { label: 'Folio fiscal (UUID)', icon: '🧾', sample: '8F3A9C10-4D2B-4E11' },
    rfc: { label: 'RFC', icon: '🏛️', sample: 'XAXX010101000' },
    razon_social: { label: 'Razón social', icon: '🏢', sample: 'Servicios del Sur S.A.' },
    situacion: { label: 'Situación SAT', icon: '⚠️', sample: 'Definitivo' },
    codigo: { label: 'Código', icon: '🔐', sample: '482910' },
    minutos: { label: 'Minutos', icon: '⏱️', sample: 10 },
    vigencia_horas: { label: 'Horas de vigencia', icon: '⏱️', sample: 72 },
    dias_atraso: { label: 'Días de atraso', icon: '⏱️', sample: 3 },
    dia_corte: { label: 'Día de corte', icon: '📅', sample: '15' },
    total: { label: 'Total', icon: '💰', sample: 1250, currency: true },
    monto: { label: 'Monto', icon: '💰', sample: 1250, currency: true },
    monto_total: { label: 'Monto total', icon: '💰', sample: 12500, currency: true },
    saldo: { label: 'Saldo', icon: '💰', sample: 1200, currency: true },
    saldo_total: { label: 'Saldo total', icon: '💰', sample: 34250.75, currency: true },
    costo: { label: 'Importe', icon: '💰', sample: '$1,499.00 MXN' },
    total_ventas: { label: 'Ventas totales', icon: '💰', sample: 15840.5, currency: true },
    efectivo: { label: 'Efectivo', icon: '💵', sample: 6420, currency: true },
    tarjeta: { label: 'Tarjeta / Transf.', icon: '💳', sample: 9420.5, currency: true },
    diferencia: { label: 'Diferencia', icon: '⚖️', sample: 0, currency: true },
    cantidad_cfdis: { label: 'CFDIs afectados', icon: '🔢', sample: 4 },
    fecha: { label: 'Fecha', icon: '📅', sample: '02/12/2026' },
    fecha_timbrado: { label: 'Fecha de timbrado', icon: '📅', sample: '02/12/2026 10:30' },
    fecha_limite: { label: 'Fecha límite', icon: '📅', sample: '15/12/2026' },
    periodo: { label: 'Periodo', icon: '📅', sample: 'Noviembre 2026' },
    titulo: { label: 'Título', icon: '📌', sample: 'Aviso Importante' },
    mensaje: { label: 'Mensaje', icon: '💬', sample: 'Tu solicitud fue atendida.' },
    comentario: { label: 'Nota', icon: '💬', sample: 'Gracias por tu seguimiento.' },
    motivo: { label: 'Motivo', icon: '🔧', sample: 'Mantenimiento preventivo' },
    equipo: { label: 'Equipo', icon: '🚜', sample: 'Montacargas Toyota 3T' },
    serie: { label: 'Serie', icon: '🔢', sample: 'MC-204' },
    estatus: { label: 'Estatus', icon: '🔔', sample: 'Aprobada' },
    categoria: { label: 'Categoría', icon: '🏷️', sample: 'Operación' },
    referencia: { label: 'Referencia', icon: '🔖', sample: 'FAC-2026-089' },
    email: { label: 'Correo', icon: '✉️', sample: 'cliente@empresa.mx' },
    url: { label: 'Enlace', icon: '🔗', sample: 'https://mi-negocio.mx/ver' },
    url_firma: { label: 'Enlace de firma', icon: '🔗', sample: 'https://mi-negocio.mx/firmar' },
    url_facturacion: { label: 'Enlace para facturar', icon: '🔗', sample: 'https://mi-negocio.mx/facturar' },
    url_acceso: { label: 'Enlace de acceso', icon: '🔗', sample: 'https://mi-negocio.mx/login' },
    url_sistema: { label: 'Enlace al sistema', icon: '🔗', sample: 'https://mi-negocio.mx/facturas' },
    url_pago: { label: 'Enlace de pago', icon: '🔗', sample: 'https://mi-negocio.mx/pagar' },
    login_url: { label: 'Enlace de acceso', icon: '🔗', sample: 'https://mi-negocio.mx/login' },
    pdf_url: { label: 'Enlace PDF', icon: '📄', sample: 'https://mi-negocio.mx/factura.pdf' },
    xml_url: { label: 'Enlace XML', icon: '📄', sample: 'https://mi-negocio.mx/factura.xml' },
    facturas: { label: 'Facturas', icon: '📋' },
    productos: { label: 'Productos', icon: '📦' },
    'project.branding.companyName': { label: 'Nombre del negocio', icon: '🏢', kind: 'brand' },
    'project.branding.signature': { label: 'Tu firma', icon: '✍️', kind: 'brand' },
    'project.branding.footer': { label: 'Pie de mensaje', icon: '📌', kind: 'brand' },
    'project.branding.website': { label: 'Sitio web', icon: '🌐', kind: 'brand' },
  };

  const STARTER_TEMPLATES = {
    cobranza: {
      name: 'Recordatorio de Pago',
      description: 'Aviso amigable antes de la fecha límite',
      category: 'cobranza',
      body:
        '👋 Hola *{{nombre}}*,\n\n' +
        'Te recordamos que tienes un pago pendiente por *{{currency monto}}* con fecha límite *{{fecha}}*.\n\n' +
        '_{{{project.branding.footer}}}_',
      requiredVariables: ['nombre', 'monto'],
      sampleData: { nombre: 'Carlos Ramírez', monto: 1250, fecha: '15/12/2026' },
    },
    documento: {
      name: 'Envío de Factura',
      description: 'Mensaje para entregar un comprobante o enlace',
      category: 'facturacion',
      body:
        '🧾 Hola *{{nombre}}*,\n\n' +
        'Te compartimos tu comprobante con folio *{{folio}}* por *{{currency total}}*.\n\n' +
        '🔗 Descárgalo aquí: {{url}}\n\n' +
        '_{{project.branding.signature}}_',
      requiredVariables: ['nombre', 'folio'],
      sampleData: { nombre: 'Ana Torres', folio: 'F-1048', total: 2490.5, url: 'https://mi-negocio.mx/doc/1048' },
    },
    aviso: {
      name: 'Aviso o Confirmación',
      description: 'Notificación rápida para clientes o personal',
      category: 'general',
      body:
        '✅ *{{titulo}}*\n\n' +
        'Hola *{{nombre}}*,\n\n' +
        '{{mensaje}}\n\n' +
        '_{{project.branding.signature}}_',
      requiredVariables: ['nombre', 'mensaje'],
      sampleData: {
        titulo: 'Confirmación recibida',
        nombre: 'Sofía Méndez',
        mensaje: 'Tu solicitud fue registrada correctamente.',
      },
    },
    blanco: {
      name: 'Mi Nueva Plantilla',
      description: '',
      category: 'general',
      body: 'Hola *{{nombre}}*,\n\nEscribe aquí tu mensaje...\n\n_{{project.branding.signature}}_',
      requiredVariables: ['nombre'],
      sampleData: { nombre: 'Juan Pérez' },
    },
  };

  const state = {
    adminKey: localStorage.getItem(STORAGE_KEY) || DEFAULT_DEV_KEY,
    activeTab: 'templates',
    logsView: 'history',
    projects: [],
    templates: [],
    selectedProject: null,
    selectedTenant: '',
    selectedTemplate: null,
    tplAttachments: [],
    isCreatingNew: false,
    codeMode: false,
    savedRange: null,
    sampleObj: {},
    sendVarsObj: {},
    sendAttachment: null,
    editingProjectSlug: null,
    previewTimer: null,
    sendPreviewTimer: null,
    pollTimer: null,
    qrPollTimer: null,
  };

  const $ = (id) => document.getElementById(id);

  // ==================== THEME ====================
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved || (prefersDark ? 'dark' : 'light'));
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
    $('btnThemeToggle').textContent = theme === 'dark' ? 'Claro' : 'Oscuro';
  }

  $('btnThemeToggle').addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });

  // ==================== UTILITIES ====================
  function showToast(message, isError = false) {
    const el = $('toast');
    el.textContent = message;
    el.className = `toast ${isError ? 'toast-error' : ''}`;
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function formatWhatsAppText(raw) {
    let html = escapeHtml(raw);
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');
    html = html.replace(/_([^_\n]+)_/g, '<em>$1</em>');
    html = html.replace(/~([^~\n]+)~/g, '<del>$1</del>');
    return html;
  }

  function getFieldInfo(keyPath) {
    if (FIELD_META[keyPath]) return FIELD_META[keyPath];
    const last = keyPath.split('.').pop() || keyPath;
    if (FIELD_META[last]) return FIELD_META[last];
    const label = last
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return { label, icon: '✨', sample: label };
  }

  function slugify(text) {
    return String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60);
  }

  function setNested(obj, dotPath, value) {
    const parts = dotPath.split('.');
    let cursor = obj;
    for (let i = 0; i < parts.length - 1; i += 1) {
      if (!cursor[parts[i]] || typeof cursor[parts[i]] !== 'object') {
        cursor[parts[i]] = {};
      }
      cursor = cursor[parts[i]];
    }
    cursor[parts[parts.length - 1]] = value;
  }

  function getNested(obj, dotPath) {
    return dotPath.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
  }

  function flattenLeafPaths(obj, prefix = '') {
    const entries = [];
    if (!obj || typeof obj !== 'object') return entries;
    for (const [k, v] of Object.entries(obj)) {
      const full = prefix ? `${prefix}.${k}` : k;
      if (Array.isArray(v)) {
        entries.push({ path: full, type: 'array', value: v });
      } else if (v !== null && typeof v === 'object') {
        entries.push(...flattenLeafPaths(v, full));
      } else {
        entries.push({ path: full, type: typeof v, value: v });
      }
    }
    return entries;
  }

  async function api(url, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'X-Admin-Key': state.adminKey,
      ...(options.headers || {}),
    };
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      openAdminKeyDialog();
      throw new Error(data.error || 'Clave de acceso inválida.');
    }
    if (!res.ok) {
      throw new Error(data.error || `Error HTTP ${res.status}`);
    }
    return data;
  }

  function openAdminKeyDialog() {
    $('adminKeyInput').value = state.adminKey || '';
    $('adminKeyDialog').showModal();
  }

  // ==================== METRICS STRIP ====================
  async function loadMetrics() {
    try {
      const m = await api('/api/v1/metrics');
      $('metricSentToday').textContent = String(m.today?.sent ?? 0);
      $('metricAckToday').textContent = `${m.today?.delivered ?? 0} / ${m.today?.read ?? 0}`;
      $('metricQueue').textContent = String(m.queue?.total ?? 0);
      $('metricFailedToday').textContent = String(m.today?.failed ?? 0);
    } catch {
      // Ignore while unauthenticated
    }
  }

  $('tileQueueShortcut').addEventListener('click', () => {
    state.logsView = 'queue';
    switchTab('logs');
  });

  // ==================== VISUAL PILL COMPOSER ====================
  function describeExpression(expr) {
    const eachMatch = expr.match(/^\{\{#each\s+([a-zA-Z0-9_.]+)\}\}/);
    if (eachMatch) {
      const info = getFieldInfo(eachMatch[1]);
      return {
        icon: info.icon || '📋',
        label: `Lista automática de ${info.label.toLowerCase()}`,
        kind: 'list',
      };
    }

    const inner = expr.replace(/^\{\{\{?/, '').replace(/\}?\}\}$/, '').trim();
    if (inner.startsWith('project.branding.')) {
      const info = getFieldInfo(inner);
      return { icon: info.icon, label: info.label, kind: 'brand' };
    }

    const currencyMatch = inner.match(/^currency\s+([a-zA-Z0-9_.]+)/);
    if (currencyMatch) {
      const info = getFieldInfo(currencyMatch[1]);
      return { icon: '💰', label: `${info.label} ($)`, kind: 'data' };
    }

    const countMatch = inner.match(/^count\s+([a-zA-Z0-9_.]+)/);
    if (countMatch) {
      const info = getFieldInfo(countMatch[1]);
      return { icon: '🔢', label: `Cantidad de ${info.label.toLowerCase()}`, kind: 'data' };
    }

    const defaultMatch = inner.match(/^default\s+([a-zA-Z0-9_.]+)/);
    if (defaultMatch) {
      const info = getFieldInfo(defaultMatch[1]);
      return { icon: info.icon, label: info.label, kind: 'data' };
    }

    if (/^[a-zA-Z0-9_.]+$/.test(inner)) {
      const info = getFieldInfo(inner);
      return { icon: info.icon, label: info.label, kind: info.kind || 'data' };
    }

    return { icon: '⚙️', label: inner, kind: 'data' };
  }

  function createVarChipElement(expr) {
    const meta = describeExpression(expr);
    const span = document.createElement('span');
    span.className = `var-chip kind-${meta.kind}`;
    span.contentEditable = 'false';
    span.dataset.expr = expr;
    span.title = 'Dato dinámico (se rellena al enviar)';

    const label = document.createElement('span');
    label.textContent = `${meta.icon} ${meta.label}`;
    span.appendChild(label);

    const xBtn = document.createElement('button');
    xBtn.type = 'button';
    xBtn.className = 'var-chip-x';
    xBtn.tabIndex = -1;
    xBtn.textContent = '×';
    xBtn.title = 'Quitar este dato';
    xBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      span.remove();
      syncComposerToBody(true);
    });
    span.appendChild(xBtn);
    return span;
  }

  function renderVisualComposer(bodyText) {
    const el = $('visualComposer');
    el.innerHTML = '';
    const text = String(bodyText || '');
    const tokenRegex = /(\{\{#each\s+[a-zA-Z0-9_.]+\}\}[\s\S]*?\{\{\/each\}\}|\{\{\{?[^}]+\}?\}\})/g;
    let lastIdx = 0;
    let match;

    const appendPlain = (chunk) => {
      if (!chunk) return;
      const lines = chunk.split('\n');
      lines.forEach((line, idx) => {
        if (idx > 0) el.appendChild(document.createElement('br'));
        if (line) el.appendChild(document.createTextNode(line));
      });
    };

    while ((match = tokenRegex.exec(text)) !== null) {
      appendPlain(text.slice(lastIdx, match.index));
      el.appendChild(createVarChipElement(match[0]));
      lastIdx = match.index + match[0].length;
    }
    appendPlain(text.slice(lastIdx));
    el.appendChild(document.createTextNode(''));
  }

  function serializeVisualComposer() {
    const el = $('visualComposer');
    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) return (node.nodeValue || '').replace(/\u200B/g, '');
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      if (node.dataset && node.dataset.expr) return node.dataset.expr;
      if (node.tagName === 'BR') return '\n';
      let inner = '';
      for (const child of node.childNodes) inner += walk(child);
      if (node.tagName === 'DIV' || node.tagName === 'P') return `\n${inner}`;
      return inner;
    };
    let out = '';
    for (const child of el.childNodes) out += walk(child);
    return out.replace(/^\n/, '').replace(/\r/g, '');
  }

  function syncComposerToBody(refreshVars = false) {
    const text = state.codeMode ? $('tplBody').value : serializeVisualComposer();
    if (!state.codeMode) $('tplBody').value = text;
    schedulePreview(refreshVars);
  }

  function captureComposerSelection() {
    const sel = window.getSelection();
    const el = $('visualComposer');
    if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      state.savedRange = sel.getRangeAt(0).cloneRange();
    }
  }

  const composerEl = $('visualComposer');
  composerEl.addEventListener('keyup', captureComposerSelection);
  composerEl.addEventListener('mouseup', captureComposerSelection);
  composerEl.addEventListener('input', () => {
    captureComposerSelection();
    syncComposerToBody(false);
  });

  composerEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const br = document.createElement('br');
      range.insertNode(br);
      const after = document.createTextNode('\u200B');
      br.after(after);
      range.setStart(after, 1);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      captureComposerSelection();
      syncComposerToBody(false);
    }
  });

  composerEl.addEventListener('paste', (e) => {
    e.preventDefault();
    const plain = (e.clipboardData || window.clipboardData).getData('text/plain');
    if (!plain) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    range.deleteContents();
    const frag = document.createDocumentFragment();
    const lines = plain.replace(/\r/g, '').split('\n');
    let lastNode = null;
    lines.forEach((line, idx) => {
      if (idx > 0) {
        lastNode = document.createElement('br');
        frag.appendChild(lastNode);
      }
      if (line) {
        lastNode = document.createTextNode(line);
        frag.appendChild(lastNode);
      }
    });
    range.insertNode(frag);
    if (lastNode) {
      range.setStartAfter(lastNode);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    captureComposerSelection();
    syncComposerToBody(false);
  });

  function insertIntoActiveEditor({ expr = null, plainText = null, wrapMarker = null, sampleKey = null, sampleVal = null }) {
    if (sampleKey && !sampleKey.startsWith('project.') && getNested(state.sampleObj, sampleKey) === undefined) {
      const info = getFieldInfo(sampleKey);
      setNested(state.sampleObj, sampleKey, sampleVal ?? info.sample ?? info.label);
      $('tplSampleData').value = JSON.stringify(state.sampleObj, null, 2);
      rebuildSampleFieldsPanel();
    }

    if (state.codeMode) {
      const ta = $('tplBody');
      const start = ta.selectionStart ?? ta.value.length;
      const end = ta.selectionEnd ?? ta.value.length;
      let insertStr = expr || plainText || '';
      if (wrapMarker) {
        const selected = ta.value.slice(start, end) || 'texto';
        insertStr = wrapMarker + selected + wrapMarker;
      }
      ta.value = ta.value.slice(0, start) + insertStr + ta.value.slice(end);
      ta.focus();
      ta.selectionStart = ta.selectionEnd = start + insertStr.length;
      syncComposerToBody(true);
      return;
    }

    const el = $('visualComposer');
    el.focus();
    const sel = window.getSelection();
    let range = state.savedRange && el.contains(state.savedRange.startContainer) ? state.savedRange.cloneRange() : null;
    if (!range) {
      range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
    }

    if (wrapMarker) {
      if (range.collapsed) {
        const node = document.createTextNode(`${wrapMarker}texto${wrapMarker}`);
        range.insertNode(node);
        range.setStart(node, wrapMarker.length);
        range.setEnd(node, wrapMarker.length + 5);
      } else {
        const endRange = range.cloneRange();
        endRange.collapse(false);
        const endMarker = document.createTextNode(wrapMarker);
        endRange.insertNode(endMarker);

        const startRange = range.cloneRange();
        startRange.collapse(true);
        const startMarker = document.createTextNode(wrapMarker);
        startRange.insertNode(startMarker);

        range.setStartAfter(endMarker);
        range.collapse(true);
      }
      sel.removeAllRanges();
      sel.addRange(range);
      captureComposerSelection();
      syncComposerToBody(false);
      return;
    }

    if (plainText) {
      range.deleteContents();
      const node = document.createTextNode(plainText);
      range.insertNode(node);
      range.setStartAfter(node);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      captureComposerSelection();
      syncComposerToBody(false);
      return;
    }

    if (expr) {
      range.deleteContents();
      const frag = document.createDocumentFragment();
      if (range.startContainer.nodeType === Node.TEXT_NODE && range.startOffset > 0) {
        const prevChar = range.startContainer.nodeValue[range.startOffset - 1];
        if (prevChar && !/\s/.test(prevChar) && prevChar !== '*' && prevChar !== '_') {
          frag.appendChild(document.createTextNode(' '));
        }
      }
      const chip = createVarChipElement(expr);
      const trail = document.createTextNode(' ');
      frag.appendChild(chip);
      frag.appendChild(trail);
      range.insertNode(frag);
      range.setStart(trail, 1);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      captureComposerSelection();
      syncComposerToBody(true);
    }
  }

  $('btnToggleCodeMode').addEventListener('click', () => {
    state.codeMode = !state.codeMode;
    if (state.codeMode) {
      $('tplBody').value = serializeVisualComposer();
      $('visualComposer').classList.add('hidden');
      $('tplBody').classList.remove('hidden');
      $('btnToggleCodeMode').textContent = 'Modo visual';
    } else {
      renderVisualComposer($('tplBody').value);
      $('tplBody').classList.add('hidden');
      $('visualComposer').classList.remove('hidden');
      $('btnToggleCodeMode').textContent = 'Ver código';
    }
  });

  $('tplBody').addEventListener('input', () => syncComposerToBody(true));
  document.querySelectorAll('.fmt-btn[data-wrap]').forEach((btn) => {
    btn.addEventListener('click', () => insertIntoActiveEditor({ wrapMarker: btn.dataset.wrap }));
  });
  document.querySelectorAll('.fmt-btn[data-emoji]').forEach((btn) => {
    btn.addEventListener('click', () => insertIntoActiveEditor({ plainText: btn.dataset.emoji }));
  });

  function renderContextualInsertChips() {
    const bar = $('contextualChips');
    bar.innerHTML = '';
    const seen = new Set();
    const addChip = (label, icon, expr, sampleKey) => {
      if (seen.has(expr)) return;
      seen.add(expr);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = `+ ${icon} ${label}`;
      btn.addEventListener('click', () => insertIntoActiveEditor({ expr, sampleKey }));
      bar.appendChild(btn);
    };

    const leaves = flattenLeafPaths(state.sampleObj);
    for (const f of leaves) {
      if (f.type === 'array') continue;
      const info = getFieldInfo(f.path);
      const expr = info.currency ? `{{currency ${f.path}}}` : `{{${f.path}}}`;
      addChip(info.label, info.icon, expr, f.path);
      if (seen.size >= 4) break;
    }

    addChip('Tu negocio', '🏢', '{{project.branding.companyName}}', null);
    addChip('Tu firma', '✍️', '{{project.branding.signature}}', null);
  }

  $('moreVarsSelect').addEventListener('change', (e) => {
    const val = e.target.value;
    e.target.value = '';
    if (!val) return;
    if (val === '__custom__') {
      const name = prompt('¿Cómo se llama el dato que quieres insertar? (ej. dirección, horario)');
      if (!name || !name.trim()) return;
      const key = slugify(name);
      if (!key) return;
      insertIntoActiveEditor({ expr: `{{${key}}}`, sampleKey: key, sampleVal: name.trim() });
      renderContextualInsertChips();
      return;
    }
    if (val.startsWith('currency:')) {
      const key = val.slice(9);
      insertIntoActiveEditor({ expr: `{{currency ${key}}}`, sampleKey: key });
    } else {
      insertIntoActiveEditor({ expr: `{{${val}}}`, sampleKey: val });
    }
    renderContextualInsertChips();
  });

  // ==================== TEMPLATE FIXED ATTACHMENTS ====================
  function renderTemplateAttachments() {
    const list = $('tplAttachmentsList');
    const previewBox = $('previewFixedAttach');
    list.innerHTML = '';

    if (!state.tplAttachments.length) {
      previewBox.classList.add('hidden');
      return;
    }

    previewBox.textContent = state.tplAttachments.map((a) => `📎 ${a.filename || 'archivo adjunto'}`).join(' · ');
    previewBox.classList.remove('hidden');

    state.tplAttachments.forEach((att, idx) => {
      const span = document.createElement('span');
      span.className = 'var-chip kind-list';
      span.innerHTML = `<span>📎 ${escapeHtml(att.filename || 'adjunto')}</span>`;
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'var-chip-x';
      x.textContent = '×';
      x.title = 'Quitar adjunto fijo';
      x.addEventListener('click', () => {
        state.tplAttachments.splice(idx, 1);
        renderTemplateAttachments();
      });
      span.appendChild(x);
      list.appendChild(span);
    });
  }

  $('tplAttachInput').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.tplAttachments.push({
        base64: String(reader.result || ''),
        mimetype: file.type || 'application/octet-stream',
        filename: file.name,
      });
      $('tplAttachInput').value = '';
      renderTemplateAttachments();
      showToast(`Adjunto "${file.name}" agregado. Recuerda pulsar "Guardar cambios".`);
    };
    reader.readAsDataURL(file);
  });

  // ==================== EXPORT / IMPORT TEMPLATES ====================
  $('btnExportTemplates').addEventListener('click', async () => {
    try {
      const bundle = await api('/api/v1/templates/export');
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `plantillas-whatsapp-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exportadas ${bundle.count} plantillas.`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('importTemplatesInput').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const templates = Array.isArray(parsed) ? parsed : parsed.templates;
        const res = await api('/api/v1/templates/import', {
          method: 'POST',
          body: JSON.stringify({ templates, overwrite: true }),
        });
        showToast(`Importación lista: ${res.created} nuevas, ${res.updated} actualizadas.`);
        await loadTemplatesForSelectedProject();
      } catch (err) {
        showToast(`No se pudo importar: ${err.message}`, true);
      } finally {
        $('importTemplatesInput').value = '';
      }
    };
    reader.readAsText(file);
  });

  // ==================== NAVIGATION ====================
  function switchTab(target) {
    state.activeTab = target;
    document.querySelectorAll('.tab').forEach((b) => {
      const active = b.dataset.tab === target;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${target}`);
    });

    clearInterval(state.qrPollTimer);
    state.qrPollTimer = null;

    if (target === 'sessions') {
      loadSessions();
      state.qrPollTimer = setInterval(loadSessions, 4000);
    }
    if (target === 'projects') loadProjectsTable();
    if (target === 'logs') refreshLogsOrQueue();
    if (target === 'automation') loadAutomationTab();
    if (target === 'tester') syncTesterTemplates();
    pollGlobalHealth();
    loadMetrics();
  }

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('globalSessionPill').addEventListener('click', () => switchTab('sessions'));
  $('btnBannerGoQr').addEventListener('click', () => switchTab('sessions'));
  $('btnAdminKey').addEventListener('click', openAdminKeyDialog);
  $('btnCancelKey').addEventListener('click', () => $('adminKeyDialog').close());

  $('adminKeyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    state.adminKey = $('adminKeyInput').value.trim();
    localStorage.setItem(STORAGE_KEY, state.adminKey);
    $('adminKeyDialog').close();
    showToast('Clave guardada.');
    await bootstrap();
  });

  // ==================== GLOBAL HEALTH ====================
  async function pollGlobalHealth() {
    try {
      const res = await fetch('/health');
      const data = await res.json();
      const pill = $('globalSessionPill');
      const text = $('globalSessionText');
      const banner = $('qrBanner');
      const main = (data.sessions || [])[0];

      if (!main) {
        pill.className = 'status-pill status-idle';
        text.textContent = 'Sin línea';
        banner.classList.toggle('hidden', state.activeTab === 'sessions');
        return;
      }

      if (main.connected) {
        pill.className = 'status-pill status-ready';
        text.textContent = data.transport === 'mock' ? 'WhatsApp (prueba)' : 'WhatsApp conectado';
        banner.classList.add('hidden');
      } else if (main.status === 'qr') {
        pill.className = 'status-pill status-qr';
        text.textContent = 'Conectar WhatsApp (QR)';
        banner.classList.toggle('hidden', state.activeTab === 'sessions');
      } else {
        pill.className = 'status-pill status-error';
        text.textContent = main.status === 'initializing' ? 'Iniciando WhatsApp...' : 'Conectar WhatsApp';
        banner.classList.toggle('hidden', state.activeTab === 'sessions');
      }
    } catch {
      $('globalSessionPill').className = 'status-pill status-error';
      $('globalSessionText').textContent = 'Sin conexión';
    }
  }

  // ==================== FRIENDLY SAMPLE FIELDS ====================
  function renderFriendlyVariableFields(container, dataObj, onChange) {
    container.innerHTML = '';
    const normalized = structuredClone(dataObj || {});
    const leaves = flattenLeafPaths(normalized);

    if (leaves.length === 0) {
      container.innerHTML = '<p class="muted-text">Este mensaje no usa datos variables.</p>';
      return normalized;
    }

    for (const field of leaves) {
      const info = getFieldInfo(field.path);
      if (field.type === 'array') {
        const box = document.createElement('div');
        box.className = 'array-editor';
        const header = document.createElement('div');
        header.className = 'label-row';
        header.innerHTML = `<span>${escapeHtml(info.icon)} ${escapeHtml(info.label)}</span>`;
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn btn-ghost btn-xs';
        addBtn.textContent = '+ Fila';
        addBtn.addEventListener('click', () => {
          const arr = getNested(normalized, field.path) || [];
          const proto = arr[0] && typeof arr[0] === 'object' ? Object.fromEntries(Object.keys(arr[0]).map((k) => [k, ''])) : { nombre: '' };
          arr.push(proto);
          setNested(normalized, field.path, arr);
          renderFriendlyVariableFields(container, normalized, onChange);
          onChange(normalized);
        });
        header.appendChild(addBtn);
        box.appendChild(header);

        const arr = Array.isArray(field.value) ? field.value : [];
        arr.forEach((rowItem, rowIndex) => {
          const rowEl = document.createElement('div');
          rowEl.className = 'array-row';
          if (rowItem && typeof rowItem === 'object') {
            for (const [subKey, subVal] of Object.entries(rowItem)) {
              const inp = document.createElement('input');
              inp.type = typeof subVal === 'number' ? 'number' : 'text';
              inp.step = 'any';
              inp.placeholder = getFieldInfo(subKey).label;
              inp.value = subVal ?? '';
              inp.addEventListener('input', () => {
                arr[rowIndex][subKey] = typeof subVal === 'number' && inp.value !== '' ? Number(inp.value) : inp.value;
                onChange(normalized);
              });
              rowEl.appendChild(inp);
            }
          }
          const rmBtn = document.createElement('button');
          rmBtn.type = 'button';
          rmBtn.className = 'btn btn-danger-ghost btn-xs';
          rmBtn.textContent = '×';
          rmBtn.addEventListener('click', () => {
            arr.splice(rowIndex, 1);
            renderFriendlyVariableFields(container, normalized, onChange);
            onChange(normalized);
          });
          rowEl.appendChild(rmBtn);
          box.appendChild(rowEl);
        });

        container.appendChild(box);
        continue;
      }

      const label = document.createElement('label');
      label.className = 'field';
      const title = document.createElement('span');
      title.textContent = info.currency ? `${info.label} ($)` : info.label;
      label.appendChild(title);

      const input = document.createElement('input');
      input.type = field.type === 'number' ? 'number' : 'text';
      input.step = 'any';
      input.value = field.value ?? '';
      input.addEventListener('input', () => {
        const val = field.type === 'number' && input.value !== '' ? Number(input.value) : input.value;
        setNested(normalized, field.path, val);
        onChange(normalized);
      });
      label.appendChild(input);
      container.appendChild(label);
    }

    return normalized;
  }

  function rebuildSampleFieldsPanel() {
    state.sampleObj = renderFriendlyVariableFields($('friendlySampleFields'), state.sampleObj, (updated) => {
      state.sampleObj = updated;
      $('tplSampleData').value = JSON.stringify(updated, null, 2);
      schedulePreview(false);
    });
  }

  // ==================== PROJECTS ====================
  async function loadProjects() {
    const reveal = $('toggleRevealKeys')?.checked ? '?revealKeys=true' : '';
    const { projects } = await api(`/api/v1/projects${reveal}`);
    state.projects = projects;

    const tplSelect = $('tplProjectSelect');
    const prev = state.selectedProject;
    tplSelect.innerHTML = '';
    for (const p of projects) {
      const opt = document.createElement('option');
      opt.value = p.slug;
      opt.textContent = p.name;
      tplSelect.appendChild(opt);
    }
    const globalOpt = document.createElement('option');
    globalOpt.value = '_global';
    globalOpt.textContent = 'Plantillas compartidas (base)';
    tplSelect.appendChild(globalOpt);

    tplSelect.value =
      prev === '_global' || projects.some((p) => p.slug === prev)
        ? prev
        : projects[0]?.slug || '_global';
    state.selectedProject = tplSelect.value;

    const testProj = $('testProject');
    const prevTest = testProj.value;
    testProj.innerHTML = '';
    for (const p of projects) {
      const opt = document.createElement('option');
      opt.value = p.slug;
      opt.textContent = p.name;
      testProj.appendChild(opt);
    }
    if (prevTest && projects.some((p) => p.slug === prevTest)) {
      testProj.value = prevTest;
    }

    const logsFilter = $('logsProjectFilter');
    const prevLogProj = logsFilter.value;
    logsFilter.innerHTML = '<option value="">Todos los negocios</option>';
    for (const p of projects) {
      const opt = document.createElement('option');
      opt.value = p.slug;
      opt.textContent = p.name;
      logsFilter.appendChild(opt);
    }
    logsFilter.value = prevLogProj;
  }

  // ==================== TEMPLATES ====================
  async function loadTemplatesForSelectedProject() {
    const projectId = state.selectedProject;
    const tenantQuery = state.selectedTenant ? `&tenantId=${encodeURIComponent(state.selectedTenant)}` : '';
    const { templates } = await api(
      `/api/v1/projects/${encodeURIComponent(projectId)}/templates?includeGlobal=true${tenantQuery}`
    );
    state.templates = templates;
    renderTemplateList();

    if (templates.length > 0) {
      const keep = templates.find((t) => t.slug === state.selectedTemplate?.slug);
      selectTemplate(keep || templates[0]);
    } else {
      startNewTemplate();
    }
  }

  function renderTemplateList() {
    const list = $('tplList');
    const query = ($('tplSearchInput').value || '').trim().toLowerCase();
    list.innerHTML = '';

    const filtered = state.templates.filter((t) => {
      if (!query) return true;
      return (
        String(t.name || '').toLowerCase().includes(query) ||
        String(t.description || '').toLowerCase().includes(query)
      );
    });

    if (filtered.length === 0) {
      list.innerHTML = '<p class="muted-text">Sin resultados.</p>';
      return;
    }

    for (const tpl of filtered) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tpl-item ${!state.isCreatingNew && state.selectedTemplate?.slug === tpl.slug ? 'active' : ''}`;
      const isTenant = tpl.resolvedScope?.startsWith('tenant:');
      const isOwn = tpl.resolvedScope === 'project';
      const dotClass = isTenant ? 'tpl-dot-tenant' : isOwn ? 'tpl-dot-project' : 'tpl-dot-global';
      const dotTitle = isTenant ? 'Personalizada para sucursal' : isOwn ? 'Personalizada para este negocio' : 'Plantilla base';

      btn.innerHTML = `
        <span class="tpl-item-name">${escapeHtml(tpl.name)}${(tpl.defaultAttachments || []).length ? ' 📎' : ''}</span>
        <span class="tpl-dot ${dotClass}" title="${dotTitle}"></span>
      `;
      btn.addEventListener('click', () => selectTemplate(tpl));
      list.appendChild(btn);
    }
  }

  function selectTemplate(tpl) {
    state.isCreatingNew = false;
    state.selectedTemplate = tpl;
    state.savedRange = null;
    state.tplAttachments = structuredClone(tpl.defaultAttachments || []);
    $('newTemplateStarters').classList.add('hidden');
    renderTemplateList();

    $('tplName').value = tpl.name || '';
    $('tplDescription').value = tpl.description || '';
    $('tplSlug').value = tpl.slug || '';
    $('tplCategory').value = tpl.category || 'general';
    $('tplActive').value = String(tpl.active !== false);
    $('tplBody').value = tpl.body || '';
    $('tplRequiredVars').value = (tpl.requiredVariables || []).join(', ');
    state.sampleObj = structuredClone(tpl.sampleData || {});
    $('tplSampleData').value = JSON.stringify(state.sampleObj, null, 2);

    renderVisualComposer(tpl.body || '');
    renderTemplateAttachments();

    const isInherited = tpl.inheritedFrom === '_global' && state.selectedProject !== '_global';
    const isOverride = Boolean(tpl.isOverride);
    const proj = state.projects.find((p) => p.slug === state.selectedProject);
    const projLabel = proj ? proj.name : 'Plantillas base';

    $('editorScopeHint').textContent = state.selectedTenant
      ? `Editando versión especial para "${state.selectedTenant}" (${projLabel}).`
      : isInherited
        ? `Plantilla compartida: al guardar se creará una copia exclusiva para ${projLabel}.`
        : 'Las fichas de color se reemplazan solas con los datos reales de cada cliente.';

    $('btnRestoreDefault').classList.toggle('hidden', !isOverride);
    $('btnDeleteTemplate').classList.toggle('hidden', isInherited || isOverride);

    renderContextualInsertChips();
    rebuildSampleFieldsPanel();
    refreshLivePreview(false);
  }

  function startNewTemplate(starterKey = 'aviso') {
    state.isCreatingNew = true;
    state.selectedTemplate = null;
    state.savedRange = null;
    state.tplAttachments = [];
    $('newTemplateStarters').classList.remove('hidden');
    renderTemplateList();

    const preset = STARTER_TEMPLATES[starterKey] || STARTER_TEMPLATES.aviso;
    $('tplName').value = preset.name;
    $('tplDescription').value = preset.description;
    $('tplSlug').value = slugify(preset.name);
    $('tplCategory').value = preset.category;
    $('tplActive').value = 'true';
    $('tplBody').value = preset.body;
    $('tplRequiredVars').value = (preset.requiredVariables || []).join(', ');
    state.sampleObj = structuredClone(preset.sampleData || {});
    $('tplSampleData').value = JSON.stringify(state.sampleObj, null, 2);

    renderVisualComposer(preset.body);
    renderTemplateAttachments();
    $('btnRestoreDefault').classList.add('hidden');
    $('btnDeleteTemplate').classList.add('hidden');
    $('editorScopeHint').textContent = 'Edita el texto y haz clic en "Guardar cambios" cuando esté lista.';

    renderContextualInsertChips();
    rebuildSampleFieldsPanel();
    refreshLivePreview(false);
  }

  async function refreshLivePreview(syncNewVars = false) {
    const projectId = state.selectedProject;
    const slug = $('tplSlug').value.trim() || slugify($('tplName').value) || 'nueva_plantilla';
    const bodyOverride = state.codeMode ? $('tplBody').value : serializeVisualComposer();
    const alerts = $('previewAlerts');
    alerts.innerHTML = '';

    try {
      const data = await api(
        `/api/v1/projects/${encodeURIComponent(projectId)}/templates/${encodeURIComponent(slug)}/preview`,
        {
          method: 'POST',
          body: JSON.stringify({
            tenantId: state.selectedTenant || null,
            bodyOverride,
            variables: state.sampleObj,
          }),
        }
      );

      const proj = state.projects.find((p) => p.slug === projectId);
      const displayName = proj?.branding?.companyName || proj?.name || 'Mi Negocio';
      $('previewSenderName').textContent = displayName;
      $('previewAvatar').textContent = displayName.slice(0, 2).toUpperCase();
      $('previewBubbleContent').innerHTML = formatWhatsAppText(data.renderedText);
      $('previewTime').textContent = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

      if (syncNewVars && Array.isArray(data.detectedVariables)) {
        let added = false;
        for (const v of data.detectedVariables) {
          const root = v.split('.')[0];
          if (!Array.isArray(state.sampleObj[root]) && getNested(state.sampleObj, v) === undefined) {
            const info = getFieldInfo(v);
            setNested(state.sampleObj, v, info.sample ?? info.label);
            added = true;
          }
        }
        if (added) {
          $('tplSampleData').value = JSON.stringify(state.sampleObj, null, 2);
          rebuildSampleFieldsPanel();
          renderContextualInsertChips();
        }
      }

      if (data.missingVariables?.length) {
        const missing = data.missingVariables.map((k) => getFieldInfo(k).label).join(', ');
        alerts.innerHTML = `<div class="alert-warn">Falta un ejemplo para: <strong>${escapeHtml(missing)}</strong></div>`;
      }

      const curlPayload = {
        to: '9981234567',
        ...(state.selectedTenant ? { tenantId: state.selectedTenant } : {}),
        template: slug,
        variables: state.sampleObj,
      };
      $('curlSnippet').textContent =
        `curl -X POST ${window.location.origin}/api/v1/messages/send \\\n` +
        `  -H "Content-Type: application/json" \\\n` +
        `  -H "X-API-Key: <API_KEY_DE_${projectId.toUpperCase()}>" \\\n` +
        `  -d '${JSON.stringify(curlPayload, null, 2)}'`;
    } catch (err) {
      alerts.innerHTML = `<div class="alert-err">${escapeHtml(err.message)}</div>`;
    }
  }

  function schedulePreview(syncVars = false) {
    clearTimeout(state.previewTimer);
    state.previewTimer = setTimeout(() => refreshLivePreview(syncVars), 200);
  }

  $('tplName').addEventListener('input', () => {
    if (state.isCreatingNew) $('tplSlug').value = slugify($('tplName').value);
  });

  $('tplProjectSelect').addEventListener('change', async (e) => {
    state.selectedProject = e.target.value;
    state.selectedTemplate = null;
    await loadTemplatesForSelectedProject();
  });

  $('tplSearchInput').addEventListener('input', renderTemplateList);
  $('btnApplyTenant').addEventListener('click', async () => {
    state.selectedTenant = $('tplTenantInput').value.trim().toLowerCase();
    $('btnClearTenant').classList.toggle('hidden', !state.selectedTenant);
    await loadTemplatesForSelectedProject();
  });
  $('btnClearTenant').addEventListener('click', async () => {
    state.selectedTenant = '';
    $('tplTenantInput').value = '';
    $('btnClearTenant').classList.add('hidden');
    await loadTemplatesForSelectedProject();
  });

  $('btnNewTemplate').addEventListener('click', () => startNewTemplate('aviso'));
  document.querySelectorAll('[data-starter]').forEach((btn) => {
    btn.addEventListener('click', () => startNewTemplate(btn.dataset.starter));
  });

  $('tplSampleData').addEventListener('input', () => {
    try {
      state.sampleObj = JSON.parse($('tplSampleData').value || '{}');
      rebuildSampleFieldsPanel();
      schedulePreview(false);
    } catch {
      // Wait for valid JSON
    }
  });

  $('btnSaveTemplate').addEventListener('click', async () => {
    const name = $('tplName').value.trim();
    const slug = ($('tplSlug').value.trim() || slugify(name)).toLowerCase();
    if (!name || !slug) {
      showToast('Escribe un nombre para la plantilla antes de guardar.', true);
      return;
    }

    const body = state.codeMode ? $('tplBody').value : serializeVisualComposer();
    const requiredVariables = $('tplRequiredVars')
      .value.split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await api(`/api/v1/projects/${encodeURIComponent(state.selectedProject)}/templates/${encodeURIComponent(slug)}`, {
        method: 'PUT',
        body: JSON.stringify({
          name,
          description: $('tplDescription').value.trim(),
          category: $('tplCategory').value,
          active: $('tplActive').value === 'true',
          tenantId: state.selectedTenant || null,
          body,
          requiredVariables,
          sampleData: state.sampleObj,
          defaultAttachments: state.tplAttachments,
        }),
      });
      showToast(`Guardado: "${name}".`);
      state.isCreatingNew = false;
      state.selectedTemplate = { slug };
      await loadTemplatesForSelectedProject();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  async function removeCurrentTemplate(isRestore) {
    const slug = state.selectedTemplate?.slug;
    if (!slug) return;
    const msg = isRestore
      ? `¿Restaurar "${state.selectedTemplate.name}" a su texto original?`
      : `¿Eliminar la plantilla "${state.selectedTemplate.name}"?`;
    if (!confirm(msg)) return;
    try {
      const tenantQuery = state.selectedTenant ? `?tenantId=${encodeURIComponent(state.selectedTenant)}` : '';
      await api(
        `/api/v1/projects/${encodeURIComponent(state.selectedProject)}/templates/${encodeURIComponent(slug)}${tenantQuery}`,
        { method: 'DELETE' }
      );
      showToast(isRestore ? 'Restaurada al texto original.' : 'Plantilla eliminada.');
      state.selectedTemplate = null;
      await loadTemplatesForSelectedProject();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  $('btnRestoreDefault').addEventListener('click', () => removeCurrentTemplate(true));
  $('btnDeleteTemplate').addEventListener('click', () => removeCurrentTemplate(false));
  $('btnCopyCurl').addEventListener('click', async () => {
    await navigator.clipboard.writeText($('curlSnippet').textContent);
    showToast('cURL copiado.');
  });

  $('quickTestForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const to = $('quickTestPhone').value.trim();
    if (!to) return;

    const projectId = state.selectedProject === '_global' ? state.projects[0]?.slug : state.selectedProject;
    const bodyOverride = state.codeMode ? $('tplBody').value : serializeVisualComposer();
    const btn = $('btnQuickSend');
    btn.disabled = true;
    btn.textContent = '...';

    try {
      const slug = $('tplSlug').value.trim() || 'preview_temp';
      const rendered = await api(
        `/api/v1/projects/${encodeURIComponent(projectId)}/templates/${encodeURIComponent(slug)}/preview`,
        {
          method: 'POST',
          body: JSON.stringify({
            tenantId: state.selectedTenant || null,
            bodyOverride,
            variables: state.sampleObj,
          }),
        }
      );

      await api('/api/v1/messages/send', {
        method: 'POST',
        body: JSON.stringify({
          project: projectId,
          tenantId: state.selectedTenant || null,
          to,
          message: rendered.renderedText,
          attachments: state.tplAttachments,
        }),
      });
      showToast(`Mensaje de prueba enviado a ${to}.`);
      loadMetrics();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Enviar';
    }
  });

  // ==================== TAB 2: ENVIAR MENSAJE (GRUPOS + PROGRAMADO) ====================
  async function syncTesterTemplates(preselectSlug = null) {
    const projectId = $('testProject').value;
    if (!projectId) return;
    try {
      const { templates } = await api(`/api/v1/projects/${encodeURIComponent(projectId)}/templates?includeGlobal=true`);
      const sel = $('testTemplate');
      sel.innerHTML = '<option value="">Escribir mensaje libre</option>';
      sel._templates = templates;
      for (const t of templates) {
        const opt = document.createElement('option');
        opt.value = t.slug;
        opt.textContent = t.name;
        sel.appendChild(opt);
      }
      if (preselectSlug && templates.some((t) => t.slug === preselectSlug)) {
        sel.value = preselectSlug;
      } else if (templates.length > 0 && !sel.value) {
        sel.value = templates[0].slug;
      }
      onTesterTemplateChange();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function onTesterTemplateChange() {
    const sel = $('testTemplate');
    const tpl = (sel._templates || []).find((t) => t.slug === sel.value);
    if (!tpl) {
      $('testDynamicVarsWrap').classList.add('hidden');
      $('testRawMessageWrap').classList.remove('hidden');
      state.sendVarsObj = {};
      updateSendPreview();
      return;
    }

    $('testDynamicVarsWrap').classList.remove('hidden');
    $('testRawMessageWrap').classList.add('hidden');
    state.sendVarsObj = renderFriendlyVariableFields($('testDynamicVars'), tpl.sampleData || {}, (updated) => {
      state.sendVarsObj = updated;
      clearTimeout(state.sendPreviewTimer);
      state.sendPreviewTimer = setTimeout(updateSendPreview, 180);
    });
    updateSendPreview();
  }

  async function updateSendPreview() {
    $('sendPreviewTo').textContent = $('testTo').value.trim() || 'Destinatario';
    const attachEl = $('sendPreviewFile');
    const mediaUrl = $('testMediaUrl').value.trim();

    if (state.sendAttachment) {
      attachEl.textContent = `📎 ${state.sendAttachment.filename} (${Math.round(state.sendAttachment.size / 1024)} KB)`;
      attachEl.classList.remove('hidden');
    } else if (mediaUrl) {
      attachEl.textContent = `📎 Enlace: ${mediaUrl}`;
      attachEl.classList.remove('hidden');
    } else {
      attachEl.classList.add('hidden');
    }

    const slug = $('testTemplate').value;
    if (!slug) {
      const raw = $('testRawMessage').value.trim();
      $('sendPreviewText').innerHTML = raw ? formatWhatsAppText(raw) : 'Escribe un mensaje a la izquierda...';
      return;
    }

    try {
      const data = await api(
        `/api/v1/projects/${encodeURIComponent($('testProject').value)}/templates/${encodeURIComponent(slug)}/preview`,
        {
          method: 'POST',
          body: JSON.stringify({ variables: state.sendVarsObj }),
        }
      );
      $('sendPreviewText').innerHTML = formatWhatsAppText(data.renderedText);
    } catch (err) {
      $('sendPreviewText').textContent = err.message;
    }
  }

  $('btnPickGroup').addEventListener('click', async () => {
    const box = $('groupsPickerBox');
    if (!box.classList.contains('hidden')) {
      box.classList.add('hidden');
      return;
    }
    const proj = state.projects.find((p) => p.slug === $('testProject').value);
    const sid = proj?.sessionId || 'default';
    box.innerHTML = '<span class="muted-text">Cargando grupos de WhatsApp...</span>';
    box.classList.remove('hidden');

    try {
      const { groups } = await api(`/api/v1/sessions/${encodeURIComponent(sid)}/groups`);
      box.innerHTML = '';
      if (!groups.length) {
        box.innerHTML = '<span class="muted-text">No se encontraron grupos en esta línea.</span>';
        return;
      }
      for (const g of groups) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'group-opt';
        b.innerHTML = `<strong>👥 ${escapeHtml(g.name)}</strong><span class="muted-text">${g.participantsCount} miembros</span>`;
        b.addEventListener('click', () => {
          $('testTo').value = g.id;
          box.classList.add('hidden');
          updateSendPreview();
        });
        box.appendChild(b);
      }
    } catch (err) {
      box.innerHTML = `<span style="color:var(--danger);font-size:12px;">${escapeHtml(err.message)}</span>`;
    }
  });

  $('testScheduleToggle').addEventListener('change', () => {
    const on = $('testScheduleToggle').checked;
    $('testScheduleWrap').classList.toggle('hidden', !on);
    $('btnSubmitSend').textContent = on ? 'Programar envío' : 'Enviar por WhatsApp';
  });

  $('testProject').addEventListener('change', () => syncTesterTemplates());
  $('testTemplate').addEventListener('change', onTesterTemplateChange);
  $('testTo').addEventListener('input', updateSendPreview);
  $('testRawMessage').addEventListener('input', updateSendPreview);
  $('testMediaUrl').addEventListener('input', updateSendPreview);

  $('testFileInput').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.sendAttachment = {
        base64: String(reader.result || ''),
        mimetype: file.type || 'application/octet-stream',
        filename: file.name,
        size: file.size,
      };
      $('testFileLabel').textContent = `${file.name} (${Math.round(file.size / 1024)} KB)`;
      $('btnClearAttachment').classList.remove('hidden');
      updateSendPreview();
    };
    reader.readAsDataURL(file);
  });

  $('btnClearAttachment').addEventListener('click', () => {
    state.sendAttachment = null;
    $('testFileInput').value = '';
    $('testFileLabel').textContent = 'Ningún archivo';
    $('btnClearAttachment').classList.add('hidden');
    updateSendPreview();
  });

  $('testSendForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('btnSubmitSend');
    const card = $('sendResultCard');
    const slug = $('testTemplate').value || null;
    const mediaUrl = $('testMediaUrl').value.trim();

    let sendAt = null;
    if ($('testScheduleToggle').checked && $('testSendAt').value) {
      sendAt = new Date($('testSendAt').value).toISOString();
    }

    const media = state.sendAttachment
      ? { base64: state.sendAttachment.base64, mimetype: state.sendAttachment.mimetype, filename: state.sendAttachment.filename }
      : mediaUrl
        ? { url: mediaUrl }
        : null;

    btn.disabled = true;
    btn.textContent = sendAt ? 'Programando...' : 'Enviando...';
    card.classList.add('hidden');

    try {
      const result = await api('/api/v1/messages/send', {
        method: 'POST',
        body: JSON.stringify({
          project: $('testProject').value,
          to: $('testTo').value.trim(),
          template: slug,
          variables: slug ? state.sendVarsObj : {},
          message: slug ? null : $('testRawMessage').value.trim(),
          media,
          sendAt,
        }),
      });
      card.className = 'result-card ok';
      if (result.scheduled) {
        const when = new Date(result.scheduledFor).toLocaleString('es-MX');
        card.innerHTML = `<strong>🕐 Mensaje programado</strong><p class="muted-text">Saldrá automáticamente el ${escapeHtml(when)}.</p>`;
        showToast('Envío programado.');
      } else {
        card.innerHTML = `<strong>✅ Mensaje enviado</strong><p class="muted-text">Destino: <code>${escapeHtml(result.normalizedTo || result.to)}</code></p>`;
        showToast('Mensaje enviado por WhatsApp.');
      }
      loadMetrics();
    } catch (err) {
      card.className = 'result-card err';
      card.innerHTML = `<strong>No se pudo enviar</strong><p style="margin:4px 0 0;">${escapeHtml(err.message)}</p>`;
      showToast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = $('testScheduleToggle').checked ? 'Programar envío' : 'Enviar por WhatsApp';
    }
  });

  // ==================== TAB 3: HISTORIAL Y COLA PROGRAMADA ====================
  function renderAckCell(item) {
    if (item.status === 'sent') {
      if ((item.ack ?? 1) >= 3) return '<span class="ack-read">✓✓ Leído</span>';
      if ((item.ack ?? 1) === 2) return '<span class="ack-delivered">✓✓ Entregado</span>';
      return '<span class="badge badge-sent">✓ Enviado</span>';
    }
    if (item.status === 'scheduled') {
      const when = item.scheduledFor ? new Date(item.scheduledFor).toLocaleString('es-MX') : '';
      return `<span class="badge badge-queued">🕐 Programado</span><div class="muted-text">${escapeHtml(when)}</div>`;
    }
    if (item.status === 'cancelled') return '<span class="badge badge-global">✕ Cancelado</span>';
    if (item.status === 'failed') return '<span class="badge badge-failed">⚠️ Error</span>';
    return `<span class="badge badge-queued">${escapeHtml(item.status)}</span>`;
  }

  async function refreshLogsOrQueue() {
    const isQueue = state.logsView === 'queue';
    $('btnViewLogsHistory').classList.toggle('active', !isQueue);
    $('btnViewLogsQueue').classList.toggle('active', isQueue);
    $('logsHistoryWrap').classList.toggle('hidden', isQueue);
    $('logsQueueWrap').classList.toggle('hidden', !isQueue);
    $('logsStatusFilter').classList.toggle('hidden', isQueue);

    if (isQueue) await loadQueueTable();
    else await loadLogs();
  }

  async function loadLogs() {
    try {
      const params = new URLSearchParams({ limit: '60' });
      if ($('logsProjectFilter').value) params.set('project', $('logsProjectFilter').value);
      if ($('logsStatusFilter').value) params.set('status', $('logsStatusFilter').value);

      const { items } = await api(`/api/v1/messages/logs?${params.toString()}`);
      const tbody = $('logsTableBody');
      tbody.innerHTML = '';

      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="muted-text">Aún no hay mensajes registrados.</td></tr>';
        return;
      }

      for (const item of items) {
        const proj = state.projects.find((p) => p.slug === item.projectId);
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${escapeHtml(new Date(item.createdAt).toLocaleString('es-MX'))}</td>
          <td><strong>${escapeHtml(proj?.name || item.projectId)}</strong></td>
          <td class="mono">${escapeHtml(item.normalizedTo || item.to)}</td>
          <td>${escapeHtml(item.template || 'Mensaje libre')}</td>
          <td>${renderAckCell(item)}</td>
          <td>
            <div>${escapeHtml((item.renderedMessage || '').slice(0, 120))}${(item.renderedMessage || '').length > 120 ? '…' : ''}</div>
            ${item.error ? `<div style="color:var(--danger);font-size:12px;">${escapeHtml(item.error)}</div>` : ''}
          </td>
        `;
        tbody.appendChild(tr);
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function loadQueueTable() {
    try {
      const proj = $('logsProjectFilter').value;
      const query = proj ? `?project=${encodeURIComponent(proj)}` : '';
      const { jobs } = await api(`/api/v1/messages/queue${query}`);
      const tbody = $('queueTableBody');
      tbody.innerHTML = '';

      if (!jobs.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="muted-text">No hay mensajes pendientes en cola ni programados.</td></tr>';
        return;
      }

      for (const job of jobs) {
        const projObj = state.projects.find((p) => p.slug === job.projectId);
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${escapeHtml(new Date(job.runAt).toLocaleString('es-MX'))}</td>
          <td><strong>${escapeHtml(projObj?.name || job.projectId)}</strong></td>
          <td class="mono">${escapeHtml(job.to)}</td>
          <td>${escapeHtml((job.renderedMessage || '').slice(0, 110))}</td>
          <td><button class="btn btn-danger-ghost btn-xs" data-cancel-job="${escapeHtml(job.jobId)}">Cancelar</button></td>
        `;
        tbody.appendChild(tr);
      }

      tbody.querySelectorAll('[data-cancel-job]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('¿Cancelar este envío antes de que salga?')) return;
          try {
            await api(`/api/v1/messages/queue/${encodeURIComponent(btn.dataset.cancelJob)}`, { method: 'DELETE' });
            showToast('Envío cancelado.');
            await loadQueueTable();
            loadMetrics();
          } catch (err) {
            showToast(err.message, true);
          }
        });
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  $('btnViewLogsHistory').addEventListener('click', () => {
    state.logsView = 'history';
    refreshLogsOrQueue();
  });
  $('btnViewLogsQueue').addEventListener('click', () => {
    state.logsView = 'queue';
    refreshLogsOrQueue();
  });
  $('btnReloadLogs').addEventListener('click', refreshLogsOrQueue);
  $('logsProjectFilter').addEventListener('change', refreshLogsOrQueue);
  $('logsStatusFilter').addEventListener('change', refreshLogsOrQueue);

  // ==================== TAB 4: AUTOMATIZACIÓN (AUTO-REPLIES + OPT-OUT) ====================
  $('arMatchType').addEventListener('change', () => {
    $('arKeywordsWrap').classList.toggle('hidden', $('arMatchType').value === 'outside_hours');
  });

  async function loadAutomationTab() {
    await Promise.all([loadAutoReplies(), loadOptOuts()]);
  }

  async function loadAutoReplies() {
    try {
      const { rules } = await api('/api/v1/auto-replies');
      const box = $('autoRepliesList');
      box.innerHTML = '';

      if (!rules.length) {
        box.innerHTML = '<p class="muted-text">Aún no has creado reglas automáticas.</p>';
        return;
      }

      const matchLabels = {
        contains: 'Contiene',
        exact: 'Igual a',
        startsWith: 'Empieza con',
        regex: 'Patrón',
        outside_hours: 'Fuera de horario laboral',
      };

      for (const r of rules) {
        const card = document.createElement('div');
        card.className = 'rule-card';
        const kwText = r.matchType === 'outside_hours' ? 'Automática fuera de horario' : (r.keywords || []).join(', ');
        card.innerHTML = `
          <div class="label-row">
            <strong>${escapeHtml(r.name)}</strong>
            <div class="btn-row">
              <button class="btn btn-xs ${r.active ? 'btn-primary' : 'btn-ghost'}" data-toggle-rule="${escapeHtml(r.id)}" data-active="${r.active}">
                ${r.active ? 'Activa' : 'Inactiva'}
              </button>
              <button class="btn btn-danger-ghost btn-xs" data-del-rule="${escapeHtml(r.id)}">Eliminar</button>
            </div>
          </div>
          <div class="muted-text">${escapeHtml(matchLabels[r.matchType] || r.matchType)}: <code>${escapeHtml(kwText)}</code></div>
          <div style="font-size:13px;">${escapeHtml(r.replyText)}</div>
        `;
        box.appendChild(card);
      }

      box.querySelectorAll('[data-toggle-rule]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const next = btn.dataset.active !== 'true';
          await api(`/api/v1/auto-replies/${encodeURIComponent(btn.dataset.toggleRule)}`, {
            method: 'PUT',
            body: JSON.stringify({ active: next }),
          });
          showToast(next ? 'Regla activada.' : 'Regla pausada.');
          await loadAutoReplies();
        });
      });

      box.querySelectorAll('[data-del-rule]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('¿Eliminar esta regla automática?')) return;
          await api(`/api/v1/auto-replies/${encodeURIComponent(btn.dataset.delRule)}`, { method: 'DELETE' });
          showToast('Regla eliminada.');
          await loadAutoReplies();
        });
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  $('autoReplyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const matchType = $('arMatchType').value;
    const keywords = $('arKeywords')
      .value.split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    try {
      await api('/api/v1/auto-replies', {
        method: 'POST',
        body: JSON.stringify({
          name: $('arName').value.trim(),
          matchType,
          keywords,
          replyText: $('arReplyText').value.trim(),
          active: true,
        }),
      });
      $('autoReplyForm').reset();
      $('arKeywordsWrap').classList.remove('hidden');
      showToast('Regla automática guardada.');
      await loadAutoReplies();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  async function loadOptOuts() {
    try {
      const { optouts } = await api('/api/v1/optouts');
      const tbody = $('optOutsTableBody');
      tbody.innerHTML = '';

      if (!optouts.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="muted-text">Ningún número en lista de exclusión.</td></tr>';
        return;
      }

      for (const item of optouts) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="mono"><strong>${escapeHtml(item.phone)}</strong></td>
          <td>${escapeHtml(item.reason)}</td>
          <td class="muted-text">${escapeHtml(item.projectId === '_global' ? 'Todos' : item.projectId)}</td>
          <td><button class="btn btn-ghost btn-xs" data-unblock="${escapeHtml(item.id)}">Reactivar</button></td>
        `;
        tbody.appendChild(tr);
      }

      tbody.querySelectorAll('[data-unblock]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await api(`/api/v1/optouts/${encodeURIComponent(btn.dataset.unblock)}`, { method: 'DELETE' });
          showToast('Número reactivado.');
          await loadOptOuts();
        });
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  $('optOutForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/v1/optouts', {
        method: 'POST',
        body: JSON.stringify({
          phone: $('optOutPhone').value.trim(),
          reason: $('optOutReason').value.trim() || 'Agregado desde el panel',
        }),
      });
      $('optOutForm').reset();
      showToast('Número agregado a la lista de exclusión.');
      await loadOptOuts();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // ==================== TAB 5: CONECTAR WHATSAPP (QR + ANTI-BANEO) ====================
  async function loadSessions() {
    try {
      const { sessions } = await api('/api/v1/sessions');
      const grid = $('sessionsGrid');
      grid.innerHTML = '';

      const statusText = {
        ready: 'Conectado',
        qr: 'Listo para escanear',
        initializing: 'Iniciando...',
        authenticated: 'Autenticando...',
        disconnected: 'Desconectado',
        error: 'Error',
      };

      for (const s of sessions) {
        let qrData = null;
        if (!s.connected) {
          try {
            qrData = await api(`/api/v1/sessions/${encodeURIComponent(s.sessionId)}/qr`);
          } catch {
            qrData = null;
          }
        }

        const quotaLabel = s.dailyLimit > 0 ? `${s.sentToday || 0} / ${s.dailyLimit} hoy` : `${s.sentToday || 0} hoy (sin tope)`;

        const card = document.createElement('div');
        card.className = 'session-card';
        card.innerHTML = `
          <div class="card-head compact">
            <div>
              <h2>${escapeHtml(s.label || s.sessionId)}</h2>
              <p class="muted-text">${s.phone ? `Número: ${escapeHtml(s.phone)}` : 'Sin vincular'} · ${escapeHtml(quotaLabel)}</p>
            </div>
            <span class="badge ${s.connected ? 'badge-sent' : s.status === 'qr' ? 'badge-queued' : 'badge-failed'}">
              ${escapeHtml(statusText[s.status] || s.status)}
            </span>
          </div>
          <div class="qr-box">
            ${
              s.connected
                ? `<div>
                     <strong style="font-size:15px;">✅ WhatsApp conectado</strong>
                     <p class="muted-text">${escapeHtml(s.pushname || '')} ${s.phone ? `(${escapeHtml(s.phone)})` : ''}</p>
                     <p class="muted-text">Pendientes en cola: ${s.queueSize ?? 0}</p>
                   </div>`
                : qrData?.qrDataUrl
                  ? `<div class="qr-img-wrap"><img src="${qrData.qrDataUrl}" alt="Código QR de WhatsApp" /></div>
                     <span class="muted-text">Se actualiza solo cada pocos segundos.</span>`
                  : `<p class="muted-text">${escapeHtml(qrData?.message || s.lastError || 'Generando código QR...')}</p>`
            }
          </div>
          <details class="subtle-details" style="margin-top:0;">
            <summary>Protección anti-baneo y cupo diario</summary>
            <form class="stack-xs details-body" data-session-settings="${escapeHtml(s.sessionId)}">
              <label class="field">
                <span>Cupo máximo diario (0 = ilimitado)</span>
                <input type="number" name="dailyLimit" min="0" value="${Number(s.dailyLimit || 0)}" />
              </label>
              <label class="checkbox-inline" style="color:var(--ink);">
                <input type="checkbox" name="simulateTyping" ${s.simulateTyping ? 'checked' : ''} />
                <span>Simular "escribiendo..." antes de enviar</span>
              </label>
              <label class="checkbox-inline" style="color:var(--ink);">
                <input type="checkbox" name="autoReconnect" ${s.autoReconnect ? 'checked' : ''} />
                <span>Reconexión automática ante caídas</span>
              </label>
              <button type="submit" class="btn btn-secondary btn-xs">Guardar protección</button>
            </form>
          </details>
          <div class="btn-row">
            <button class="btn btn-secondary btn-sm" data-action="restart" data-id="${escapeHtml(s.sessionId)}">Reiniciar</button>
            <button class="btn btn-danger-ghost btn-sm" data-action="logout" data-id="${escapeHtml(s.sessionId)}">Desvincular</button>
            ${
              s.sessionId !== 'default'
                ? `<button class="btn btn-danger-ghost btn-sm" data-action="delete" data-id="${escapeHtml(s.sessionId)}">Eliminar</button>`
                : ''
            }
          </div>
        `;
        grid.appendChild(card);
      }

      grid.querySelectorAll('form[data-session-settings]').forEach((form) => {
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const sid = form.dataset.sessionSettings;
          try {
            await api(`/api/v1/sessions/${encodeURIComponent(sid)}/settings`, {
              method: 'PUT',
              body: JSON.stringify({
                dailyLimit: Number(form.elements.dailyLimit.value || 0),
                simulateTyping: form.elements.simulateTyping.checked,
                autoReconnect: form.elements.autoReconnect.checked,
              }),
            });
            showToast('Configuración anti-baneo guardada.');
            await loadSessions();
          } catch (err) {
            showToast(err.message, true);
          }
        });
      });

      grid.querySelectorAll('button[data-action]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const { action, id } = btn.dataset;
          if (action === 'logout' && !confirm('¿Desvincular este teléfono?')) return;
          try {
            if (action === 'delete') {
              await api(`/api/v1/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
              showToast('Línea eliminada.');
            } else {
              await api(`/api/v1/sessions/${encodeURIComponent(id)}/${action}`, { method: 'POST' });
              showToast(action === 'restart' ? 'Reiniciando conexión...' : 'Teléfono desvinculado.');
            }
            await loadSessions();
            await pollGlobalHealth();
          } catch (err) {
            showToast(err.message, true);
          }
        });
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  $('btnRefreshSessions').addEventListener('click', loadSessions);
  $('newSessionForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/v1/sessions', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: slugify($('newSessionId').value),
          label: $('newSessionLabel').value.trim() || $('newSessionId').value.trim(),
          autoStart: true,
        }),
      });
      $('newSessionId').value = '';
      $('newSessionLabel').value = '';
      showToast('Línea creada.');
      await loadSessions();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // ==================== TAB 6: NEGOCIOS ====================
  async function loadProjectsTable() {
    try {
      await loadProjects();
      const tbody = $('projectsTableBody');
      tbody.innerHTML = '';

      for (const p of state.projects) {
        const bhText = p.businessHours?.enabled
          ? `Horario: ${p.businessHours.start}–${p.businessHours.end}`
          : 'Envío 24/7';
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <strong>${escapeHtml(p.name)}</strong>
            <div class="muted-text mono">${escapeHtml(p.slug)}</div>
          </td>
          <td>
            <div>${escapeHtml(p.branding?.companyName || p.name)}</div>
            <div class="muted-text">${escapeHtml(bhText)}</div>
          </td>
          <td>
            <div>
              <code class="mono">${escapeHtml(p.apiKey || p.apiKeyMasked)}</code>
              ${p.apiKey ? `<button class="btn btn-ghost btn-xs" data-copy-key="${escapeHtml(p.apiKey)}">Copiar</button>` : ''}
            </div>
            ${
              p.webhookSecret
                ? `<div class="muted-text" style="margin-top:3px;">HMAC: <code class="mono">${escapeHtml(p.webhookSecret)}</code> <button class="btn btn-ghost btn-xs" data-copy-key="${escapeHtml(p.webhookSecret)}">Copiar</button></div>`
                : ''
            }
          </td>
          <td>
            <div class="btn-row">
              <button class="btn btn-secondary btn-xs" data-edit-proj="${escapeHtml(p.slug)}">Editar</button>
              <button class="btn btn-ghost btn-xs" data-rotate-proj="${escapeHtml(p.slug)}">Nueva clave</button>
            </div>
          </td>
        `;
        tbody.appendChild(tr);
      }

      tbody.querySelectorAll('[data-copy-key]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await navigator.clipboard.writeText(btn.dataset.copyKey);
          showToast('Clave copiada al portapapeles.');
        });
      });

      tbody.querySelectorAll('[data-edit-proj]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = state.projects.find((x) => x.slug === btn.dataset.editProj);
          if (!p) return;
          state.editingProjectSlug = p.slug;
          $('projectFormTitle').textContent = `Editar: ${p.name}`;
          $('btnResetProjectForm').classList.remove('hidden');
          $('projSlug').value = p.slug;
          $('projSlug').disabled = true;
          $('projName').value = p.name;
          $('projDescription').value = p.description || '';
          $('projSessionId').value = p.sessionId || 'default';
          $('projCountryCode').value = p.defaultCountryCode || '52';
          $('projCompanyName').value = p.branding?.companyName || '';
          $('projSignature').value = p.branding?.signature || '';
          $('projFooter').value = p.branding?.footer || '';
          $('projWebhookUrl').value = p.webhookUrl || '';
          $('projBhEnabled').checked = Boolean(p.businessHours?.enabled);
          $('projBhStart').value = p.businessHours?.start || '08:00';
          $('projBhEnd').value = p.businessHours?.end || '20:00';
        });
      });

      tbody.querySelectorAll('[data-rotate-proj]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const slug = btn.dataset.rotateProj;
          if (!confirm(`¿Generar una nueva clave API para "${slug}"?`)) return;
          try {
            const { project } = await api(`/api/v1/projects/${encodeURIComponent(slug)}/rotate-key`, { method: 'POST' });
            await navigator.clipboard.writeText(project.apiKey).catch(() => {});
            showToast('Nueva clave API generada y copiada.');
            await loadProjectsTable();
          } catch (err) {
            showToast(err.message, true);
          }
        });
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function resetProjectForm() {
    state.editingProjectSlug = null;
    $('projectFormTitle').textContent = 'Agregar negocio';
    $('btnResetProjectForm').classList.add('hidden');
    $('projectForm').reset();
    $('projSlug').disabled = false;
    $('projSessionId').value = 'default';
    $('projCountryCode').value = '52';
    $('projBhStart').value = '08:00';
    $('projBhEnd').value = '20:00';
  }

  $('projName').addEventListener('input', () => {
    if (!state.editingProjectSlug) {
      $('projSlug').value = slugify($('projName').value).replace(/_/g, '-');
    }
  });

  $('btnResetProjectForm').addEventListener('click', resetProjectForm);
  $('toggleRevealKeys').addEventListener('change', loadProjectsTable);
  $('btnReloadProjects').addEventListener('click', loadProjectsTable);

  $('projectForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      slug: ($('projSlug').value.trim() || slugify($('projName').value).replace(/_/g, '-')).toLowerCase(),
      name: $('projName').value.trim(),
      description: $('projDescription').value.trim(),
      sessionId: $('projSessionId').value.trim() || 'default',
      defaultCountryCode: $('projCountryCode').value.trim() || '52',
      branding: {
        companyName: $('projCompanyName').value.trim() || $('projName').value.trim(),
        signature: $('projSignature').value.trim() || $('projName').value.trim(),
        footer: $('projFooter').value.trim(),
      },
      businessHours: {
        enabled: $('projBhEnabled').checked,
        start: $('projBhStart').value || '08:00',
        end: $('projBhEnd').value || '20:00',
      },
      webhookUrl: $('projWebhookUrl').value.trim() || null,
    };

    try {
      if (state.editingProjectSlug) {
        delete body.slug;
        await api(`/api/v1/projects/${encodeURIComponent(state.editingProjectSlug)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
        showToast('Negocio actualizado.');
      } else {
        const { project } = await api('/api/v1/projects', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        await navigator.clipboard.writeText(project.apiKey).catch(() => {});
        showToast('Negocio creado y clave API copiada.');
      }
      resetProjectForm();
      await loadProjectsTable();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // ==================== BOOTSTRAP ====================
  async function bootstrap() {
    initTheme();
    await pollGlobalHealth();
    try {
      await loadProjects();
      await loadTemplatesForSelectedProject();
      await loadMetrics();
    } catch (err) {
      showToast(err.message, true);
    }
    if (!state.pollTimer) {
      state.pollTimer = setInterval(() => {
        pollGlobalHealth();
        loadMetrics();
      }, 6000);
    }
  }

  bootstrap();
})();
