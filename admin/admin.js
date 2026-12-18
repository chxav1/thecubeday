/*
 * Panel de Quim · interfaz.
 * Secciones: Inicio (estadísticas y tiradas en directo), Ruleta (premios), Códigos (canjear) y Blog (admin-blog.js).
 * Datos: admin-data.js (Supabase real o modo demo en memoria).
 */
(function () {
  'use strict';

  const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
  const PRESETS = ['#ff9500', '#191a1c', '#fbeee0', '#603b2a', '#e5c6a5', '#e21b1b', '#3e1f1f', '#0b5f7a'];
  const EMOJIS = ['🧀', '🍋', '💸', '🍰', '🍹', '⭐', '🎁', '🎉', '🥳', '🍔', '🌮', '🌯', '🫓', '🥙', '🍕', '🍟',
    '🥤', '🧃', '🍺', '🍷', '🍸', '☕', '🍩', '🍪', '🍫', '🍦', '🥑', '🌽', '🥩', '🍗', '🍤', '🥟',
    '🍌', '🥥', '🍍', '🌶️', '🔥', '🏆', '🎟️', '🏷️', '💯', '❤️', '🍀', '🎲', '✨', '🙈'];
  const MIN_SEG = 2;
  const MAX_SEG = 12;
  const DAY = 864e5;

  /* ------------------------------------------------------------------ */
  /* Utilidades                                                          */
  /* ------------------------------------------------------------------ */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const icon = (name, cls = 'i') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const round1 = (n) => Math.round(n * 10) / 10;
  const fmtNum = (n) => (Math.round(n * 10) / 10).toLocaleString('es-ES');

  const DTF = {
    long: new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }),
    short: new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }),
    time: new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' }),
    wd: new Intl.DateTimeFormat('es-ES', { weekday: 'short' })
  };
  const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function timeAgo(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const s = (Date.now() - d.getTime()) / 1000;
    if (s < 45) return 'ahora mismo';
    if (s < 3600) return `hace ${Math.max(1, Math.round(s / 60))} min`;
    const today = startOfDay();
    if (d >= today) return `hace ${Math.floor(s / 3600)} h`;
    if (d >= new Date(today.getTime() - DAY)) return `ayer, ${DTF.time.format(d)}`;
    return `${DTF.short.format(d)}, ${DTF.time.format(d)}`;
  }
  const fullDate = (iso) => { const d = new Date(iso); return `${DTF.long.format(d)} a las ${DTF.time.format(d)}`; };

  function hexToRgb(h) {
    const m = /^#?([0-9a-f]{6})$/i.exec(h || '');
    if (!m) return [0, 0, 0];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance(h) {
    const [r, g, b] = hexToRgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const bestText = (bg) => (contrast(bg, '#191a1c') >= contrast(bg, '#fbeee0') ? '#191a1c' : '#fbeee0');

  function loadScript(src, timeout = 12000) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      const t = setTimeout(() => { s.remove(); reject(new Error('timeout')); }, timeout);
      s.src = src;
      s.async = true;
      s.onload = () => { clearTimeout(t); resolve(); };
      s.onerror = () => { clearTimeout(t); s.remove(); reject(new Error('load error')); };
      document.head.appendChild(s);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Avisos (toasts) y diálogos                                          */
  /* ------------------------------------------------------------------ */
  function toast(msg, opts = {}) {
    const { type = 'ok', action, onAction } = opts;
    const box = $('#toasts');
    while (box.children.length >= 3) box.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `${icon(type === 'error' ? 'alert' : type === 'info' ? 'spark' : 'check')}<span>${esc(msg)}</span>` +
      (action ? `<button type="button">${esc(action)}</button>` : '');
    const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
    if (action) $('button', el).addEventListener('click', () => { kill(); onAction && onAction(); });
    box.appendChild(el);
    setTimeout(kill, opts.duration || (action ? 7000 : type === 'error' ? 6500 : 3600));
    return el;
  }

  /* ask({ title, text, options: [{ value, label, kind }] }) → valor elegido o '' si cancela */
  function ask({ title, text, options }) {
    const dlg = $('#dlg-confirm');
    $('#dlg-confirm-title').textContent = title;
    $('#dlg-confirm-text').textContent = text || '';
    $('#dlg-confirm-text').hidden = !text;
    const acts = $('#dlg-confirm-actions');
    acts.innerHTML = '';
    const opts = options || [{ value: '', label: 'Cancelar', kind: 'ghost' }, { value: 'ok', label: 'Aceptar', kind: 'primary' }];
    opts.forEach((o) => {
      const b = document.createElement('button');
      b.className = `btn btn-${o.kind || 'ghost'}`;
      b.value = o.value;
      b.textContent = o.label;
      acts.appendChild(b);
    });
    dlg.returnValue = '';
    return new Promise((resolve) => {
      dlg.addEventListener('close', () => resolve(dlg.returnValue || ''), { once: true });
      dlg.showModal();
      const primary = acts.querySelector('.btn-primary, .btn-danger');
      (primary || acts.lastElementChild).focus();
    });
  }

  function pickEmoji(current) {
    const dlg = $('#dlg-emoji');
    const grid = $('#emoji-grid');
    grid.innerHTML = EMOJIS.map((e) => `<button type="button" class="emoji-opt${e === current ? ' on' : ''}" data-e="${e}" aria-label="${e}">${e}</button>`).join('');
    $('#emoji-own').value = current && !EMOJIS.includes(current) ? current : '';
    return new Promise((resolve) => {
      let result = null;
      const done = (v) => { result = v; dlg.close(); };
      const onClick = (e) => {
        const b = e.target.closest('[data-e]');
        if (b) done(b.dataset.e);
        else if (e.target.closest('[data-close]')) done(null);
        else if (e.target.closest('#emoji-none')) done('');
        else if (e.target.closest('#emoji-own-ok')) { const v = $('#emoji-own').value.trim(); if (v) done(Array.from(v).slice(0, 2).join('')); }
        else if (e.target === dlg) done(null); // clic fuera
      };
      const onKey = (e) => { if (e.key === 'Enter' && e.target.id === 'emoji-own') { e.preventDefault(); $('#emoji-own-ok').click(); } };
      dlg.addEventListener('click', onClick);
      dlg.addEventListener('keydown', onKey);
      dlg.addEventListener('close', () => {
        dlg.removeEventListener('click', onClick);
        dlg.removeEventListener('keydown', onKey);
        resolve(result);
      }, { once: true });
      dlg.showModal();
      const on = grid.querySelector('.on') || grid.firstElementChild;
      on && on.focus();
    });
  }

  /* ------------------------------------------------------------------ */
  /* Estado                                                              */
  /* ------------------------------------------------------------------ */
  const state = {
    db: null,
    demo: false,
    started: false,
    saved: null,          // ruleta tal como está en la base de datos
    draft: null,          // ruleta que se está editando
    ruletaError: null,
    tiradas: [],          // últimos 7 días, más recientes primero
    ganadoras: [],        // últimas tiradas con premio
    lastLoad: 0,
    live: 'connecting',
    view: 'inicio',
    filtro: 'todos',
    winsShown: 40,
    open: new Set(),      // premios desplegados
    sound: localStorage.getItem('panel-sonido') === '1',
    newIds: new Set(),
    stopLive: null,
    blog: null
  };
  let keySeq = 1;
  const withKeys = (r) => { const c = clone(r); c.premios = (c.premios || []).map((p) => Object.assign({ _k: 'p' + keySeq++ }, p)); return c; };
  const stripRuleta = (r) => ({
    activa: !!r.activa,
    dias: clamp(parseInt(r.dias, 10) || 0, 0, 60),
    mensaje_pausa: String(r.mensaje_pausa || '').trim(),
    premios: r.premios.map((p) => ({ t: String(p.t || '').trim(), emoji: p.emoji || '', win: p.win ? 1 : 0, c: p.c, f: p.f, w: round1(Math.max(0, +p.w || 0)) }))
  });
  const ruletaDirty = () => !!(state.saved && state.draft) && JSON.stringify(stripRuleta(state.draft)) !== JSON.stringify(stripRuleta(state.saved));

  function handleError(e, retry) {
    const err = window.PanelData.friendly(e);
    toast(err.friendly, { type: 'error', action: retry ? 'Reintentar' : null, onAction: retry });
    if (err.auth && state.db.mode !== 'demo') showLogin(true);
    return err;
  }

  /* ------------------------------------------------------------------ */
  /* Arranque y acceso                                                   */
  /* ------------------------------------------------------------------ */
  async function loadConfig() {
    if (window.CUBE_CONFIG) return window.CUBE_CONFIG;
    try { await loadScript('/cube-config.js', 6000); } catch (e) { return null; }
    return window.CUBE_CONFIG || null;
  }

  async function boot() {
    const params = new URLSearchParams(location.search);
    let demo = params.has('demo') && params.get('demo') !== '0';
    let cfg = null;
    if (!demo) {
      cfg = await loadConfig();
      if (!cfg || !cfg.supabaseUrl || !cfg.supabaseKey) demo = true;
    }
    state.demo = demo;
    if (demo) {
      state.db = window.PanelData.demo();
    } else {
      try {
        if (!window.supabase) await loadScript(SUPABASE_CDN);
        const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
          auth: { persistSession: true, autoRefreshToken: true, storageKey: 'cube-panel-auth' }
        });
        state.db = window.PanelData.supabase(sb, cfg);
      } catch (e) {
        $('#boot p').textContent = 'No se ha podido conectar. Revisa internet y recarga la página.';
        $('#boot').classList.add('boot-error');
        return;
      }
    }
    $$('.demo-badge').forEach((b) => { b.hidden = !demo; });
    $('#login-demo').hidden = !demo;
    state.db.onAuthLost(() => { if (state.started) showLogin(true); });

    let has = false;
    try { has = await state.db.hasSession(); } catch (e) { has = false; }
    $('#boot').hidden = true;
    if (has) enterApp(); else showLogin(false);
  }

  function showLogin(expired) {
    const login = $('#login');
    login.hidden = false;
    login.classList.toggle('over', state.started);
    $('#login-error').textContent = expired ? 'Tu sesión ha caducado. Vuelve a entrar: tus cambios siguen aquí.' : '';
    $('#login-error').classList.toggle('soft', !!expired);
    setTimeout(() => $('#login-pass').focus(), 50);
  }

  function initLogin() {
    const form = $('#login-form');
    const pass = $('#login-pass');
    const btn = $('#login-btn');
    $('#login-eye').addEventListener('click', (e) => {
      const show = pass.type === 'password';
      pass.type = show ? 'text' : 'password';
      e.currentTarget.setAttribute('aria-pressed', String(show));
      e.currentTarget.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
      $('use', e.currentTarget).setAttribute('href', show ? '#i-eye-off' : '#i-eye');
      pass.focus();
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (btn.disabled) return;
      const err = $('#login-error');
      if (!pass.value && !state.demo) { err.textContent = 'Escribe la contraseña.'; err.classList.remove('soft'); pass.focus(); return; }
      btn.disabled = true;
      btn.classList.add('loading');
      err.textContent = '';
      try {
        await state.db.signIn(pass.value);
        pass.value = '';
        pass.type = 'password';
        $('#login').hidden = true;
        if (state.started) { toast('Has vuelto a entrar. Ya puedes guardar.'); refreshData(); } else enterApp();
      } catch (ex) {
        const f = window.PanelData.friendly(ex);
        err.textContent = f.friendly;
        err.classList.remove('soft');
        const card = $('.login-card');
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
        pass.select();
      } finally {
        btn.disabled = false;
        btn.classList.remove('loading');
      }
    });
  }

  async function logout() {
    const dirty = ruletaDirty() || (state.blog && state.blog.isDirty());
    const r = await ask({
      title: '¿Salir del panel?',
      text: dirty ? 'Tienes cambios sin guardar. Si sales ahora, se pierden.' : 'Para volver a entrar necesitarás la contraseña.',
      options: [{ value: '', label: 'Quedarme', kind: 'ghost' }, { value: 'ok', label: 'Salir', kind: dirty ? 'danger' : 'primary' }]
    });
    if (r !== 'ok') return;
    try { await state.db.signOut(); } catch (e) { /* da igual: recargamos */ }
    window.removeEventListener('beforeunload', beforeUnload);
    location.reload();
  }

  function enterApp() {
    $('#login').hidden = true;
    $('#app').hidden = false;
    if (state.started) return;
    state.started = true;
    initNav();
    initInicio();
    initRuleta();
    initCodigos();
    state.blog = window.PanelBlog({
      db: state.db, demo: state.demo, root: $('#blog-root'), toast, ask, esc, icon, timeAgo, handleError,
      DTF, setNavDot: (on) => setNavDot('blog', on)
    });
    route();
    refreshData();
    startLive();
    setInterval(() => { if (state.view === 'inicio') renderInicio(); if (state.view === 'codigos') renderWins(); }, 30000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - state.lastLoad > 60000) refreshData(true);
    });
    window.addEventListener('beforeunload', beforeUnload);
  }

  function beforeUnload(e) {
    if (ruletaDirty() || (state.blog && state.blog.isDirty())) { e.preventDefault(); e.returnValue = ''; }
  }

  async function refreshData(quiet) {
    const desde = new Date(startOfDay().getTime() - 6 * DAY);
    const [r, t, g] = await Promise.allSettled([
      state.db.getRuleta(),
      state.db.listTiradas({ desde }),
      state.db.listGanadoras({ limit: 300 })
    ]);
    state.lastLoad = Date.now();
    if (r.status === 'fulfilled') {
      state.ruletaError = null;
      const keepDraft = ruletaDirty();
      state.saved = withKeys(r.value);
      if (!keepDraft) { state.draft = withKeys(r.value); renderRuleta(); } else updateDirty();
    } else if (!state.saved) {
      state.ruletaError = r.reason;
      renderRuleta();
    }
    if (t.status === 'fulfilled') state.tiradas = t.value;
    if (g.status === 'fulfilled') state.ganadoras = g.value;
    const failed = [r, t, g].find((x) => x.status === 'rejected');
    if (failed && !quiet) handleError(failed.reason, () => refreshData());
    renderInicio();
    renderWins();
    if (state.blog) state.blog.refresh(quiet);
  }

  /* ------------------------------------------------------------------ */
  /* Navegación                                                          */
  /* ------------------------------------------------------------------ */
  const TITLES = { inicio: 'Inicio', ruleta: 'Ruleta', codigos: 'Códigos', blog: 'Blog' };
  let currentHash = '';
  let ignoreHash = false;

  function initNav() {
    window.addEventListener('hashchange', async () => {
      if (ignoreHash) { ignoreHash = false; return; }
      const next = location.hash.replace(/^#/, '');
      if (currentHash.startsWith('blog/') && next !== currentHash && state.blog && state.blog.isDirty()) {
        const r = await ask({
          title: 'Tienes un post sin guardar',
          text: 'Si sales ahora, se pierden los cambios de este post.',
          options: [{ value: '', label: 'Seguir editando', kind: 'ghost' }, { value: 'ok', label: 'Salir sin guardar', kind: 'danger' }]
        });
        if (r !== 'ok') { ignoreHash = true; location.hash = currentHash; return; }
        state.blog.discard();
      }
      route();
    });
    $$('[data-action="logout"]').forEach((b) => b.addEventListener('click', logout));
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (state.view === 'ruleta') { e.preventDefault(); saveRuleta(); }
        else if (state.view === 'blog' && state.blog && state.blog.save) { e.preventDefault(); state.blog.save(); }
      }
    });
  }

  function route() {
    const hash = location.hash.replace(/^#/, '') || 'inicio';
    const [view, ...rest] = hash.split('/');
    const v = TITLES[view] ? view : 'inicio';
    const changed = v !== state.view;
    currentHash = hash;
    state.view = v;
    $$('.view').forEach((s) => { s.hidden = s.dataset.view !== v; });
    $$('[data-nav]').forEach((a) => {
      if (a.dataset.nav === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('#topbar-title').textContent = TITLES[v];
    document.title = `${TITLES[v]} · Panel de Quim`;
    if (v === 'inicio') renderInicio();
    if (v === 'codigos') renderWins();
    if (v === 'blog' && state.blog) state.blog.route(rest.join('/'));
    if (changed) {
      window.scrollTo(0, 0);
      const h = $(`#v-${v} h1`);
      if (h && document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-nav]')) {
        h.setAttribute('tabindex', '-1');
        h.focus({ preventScroll: true });
      }
    }
  }

  function setNavDot(view, on) {
    $$(`[data-nav="${view}"]`).forEach((a) => a.classList.toggle('has-dot', !!on));
  }

  /* ------------------------------------------------------------------ */
  /* Tiempo real                                                         */
  /* ------------------------------------------------------------------ */
  let retryLive = null;
  function setLive(s) {
    state.live = s;
    $$('[data-live]').forEach((el) => {
      el.dataset.live = s;
      el.title = s === 'live' ? 'En directo' : s === 'off' ? 'Sin conexión en directo' : 'Conectando';
    });
    $$('.live-text').forEach((el) => { el.textContent = s === 'live' ? 'En directo' : s === 'off' ? 'Reconectando' : 'Conectando'; });
    if (s === 'off' && !retryLive) {
      retryLive = setTimeout(() => { retryLive = null; startLive(); refreshData(true); }, 8000);
    }
  }
  function startLive() {
    if (state.stopLive) { try { state.stopLive(); } catch (e) { /* nada */ } }
    state.stopLive = state.db.onTirada(onTirada, setLive);
  }

  function upsertRow(list, row, prepend) {
    const i = list.findIndex((x) => x.id === row.id);
    if (i >= 0) list[i] = row; else if (prepend) list.unshift(row); else return false;
    return true;
  }

  function onTirada({ type, row }) {
    if (type === 'INSERT') {
      upsertRow(state.tiradas, row, true);
      if (row.gana) upsertRow(state.ganadoras, row, true);
      state.newIds.add(row.id);
      if (state.sound) chime(row.gana);
    } else {
      upsertRow(state.tiradas, row, false);
      if (row.gana) upsertRow(state.ganadoras, row, true);
      state.ganadoras.sort((a, b) => b.created_at.localeCompare(a.created_at));
      if (codeShown && codeShown.codigo === row.codigo) { codeShown = row; renderCodeResult(row); }
    }
    renderInicio();
    renderWins();
  }

  let audio = null;
  function chime(win) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime + 0.02;
      (win ? [784, 1175] : [659]).forEach((f, i) => {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        const s = t + i * 0.13;
        g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(0.12, s + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 0.6);
        o.connect(g).connect(audio.destination);
        o.start(s);
        o.stop(s + 0.65);
      });
    } catch (e) { /* sin sonido */ }
  }

  /* ------------------------------------------------------------------ */
  /* Inicio                                                              */
  /* ------------------------------------------------------------------ */
  function prizeStyle(nombre, gana) {
    const ps = (state.saved && state.saved.premios) || [];
    const p = ps.find((x) => x.t === nombre);
    if (p) return p;
    return { t: nombre, emoji: gana ? '🎁' : '', c: gana ? '#ff9500' : '#191a1c', f: gana ? '#191a1c' : '#e5c6a5', win: gana ? 1 : 0 };
  }
  function prizeBadge(nombre, gana, cls = 'pbadge') {
    const p = prizeStyle(nombre, gana);
    const inner = p.emoji ? `<span class="emo">${esc(p.emoji)}</span>` : icon(gana ? 'gift' : 'none');
    return `<span class="${cls}" style="--c:${esc(p.c)};--f:${esc(p.f)}" aria-hidden="true">${inner}</span>`;
  }

  function initInicio() {
    const sb = $('#sound-btn');
    const paint = () => {
      sb.setAttribute('aria-pressed', String(state.sound));
      $('use', sb).setAttribute('href', state.sound ? '#i-sound' : '#i-sound-off');
      sb.title = state.sound ? 'Sonido activado' : 'Sonido desactivado';
    };
    paint();
    sb.addEventListener('click', () => {
      state.sound = !state.sound;
      localStorage.setItem('panel-sonido', state.sound ? '1' : '0');
      paint();
      if (state.sound) chime(true);
      toast(state.sound ? 'Sonará un aviso con cada tirada nueva.' : 'Sonido desactivado.', { type: 'info' });
    });
    $('#ruleta-state-chip').addEventListener('click', () => { location.hash = 'ruleta'; });
  }

  function renderInicio() {
    if (!state.started) return;
    const now = new Date();
    const h = now.getHours();
    const saludo = h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
    $('#h-inicio').textContent = `${saludo}, Quim`;
    $('#hoy-fecha').textContent = cap(DTF.long.format(now));

    const chip = $('#ruleta-state-chip');
    if (state.saved) {
      chip.hidden = false;
      chip.className = 'state-chip ' + (state.saved.activa ? 'on' : 'off');
      chip.innerHTML = `<i></i>${state.saved.activa ? 'Ruleta activa' : 'Ruleta en pausa'}`;
      chip.setAttribute('role', 'link');
      chip.tabIndex = 0;
      chip.onkeydown = (e) => { if (e.key === 'Enter') location.hash = 'ruleta'; };
    } else chip.hidden = true;

    const today = startOfDay().getTime();
    const yesterday = today - DAY;
    const ts = state.tiradas;
    const hoy = ts.filter((t) => new Date(t.created_at).getTime() >= today);
    const ayer = ts.filter((t) => { const x = new Date(t.created_at).getTime(); return x >= yesterday && x < today; });
    const ganadasHoy = hoy.filter((t) => t.gana).length;
    const all = new Map();
    state.ganadoras.concat(ts).forEach((t) => all.set(t.id, t));
    const canjHoy = Array.from(all.values()).filter((t) => t.canjeado_at && new Date(t.canjeado_at).getTime() >= today).length;
    const pendientes = state.ganadoras.filter((t) => !t.canjeado_at).length;

    const set = (k, v) => { const el = $(`[data-stat="${k}"]`); if (el.textContent !== String(v)) { el.textContent = v; if (/^\d+$/.test(String(v))) bump(el); } };
    set('hoy', hoy.length);
    $('[data-stat="hoy-sub"]').textContent = `Ayer: ${ayer.length}`;
    set('premios', ganadasHoy);
    $('[data-stat="premios-sub"]').textContent = hoy.length ? `${Math.round((ganadasHoy / hoy.length) * 100)}% de las tiradas` : 'Sin tiradas todavía';
    set('canjeados', canjHoy);
    $('[data-stat="canjeados-sub"]').textContent = pendientes === 1 ? '1 premio sin canjear' : `${pendientes} premios sin canjear`;
    const last = ts[0];
    const lastEl = $('[data-stat="ultima"]');
    if (last) {
      lastEl.innerHTML = `${prizeBadge(last.premio, last.gana, 'pbadge pbadge-sm')}<span>${esc(last.premio)}</span>`;
      $('[data-stat="ultima-sub"]').textContent = timeAgo(last.created_at) + (last.codigo ? ` · ${last.codigo}` : '');
    } else {
      lastEl.textContent = 'Todavía nada';
      $('[data-stat="ultima-sub"]').textContent = 'Esta semana no ha girado nadie';
    }

    renderChart();
    renderTop();
    renderFeed();
  }

  function bump(el) {
    if (reducedMotion()) return;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }

  function renderChart() {
    const days = [];
    const today = startOfDay();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getTime() - i * DAY);
      days.push({ d, from: d.getTime(), to: d.getTime() + DAY, total: 0, win: 0 });
    }
    // días con cambio de hora: recalcula por fecha local
    days.forEach((x, i) => { if (i < 6) x.to = days[i + 1].from; });
    for (const t of state.tiradas) {
      const ms = new Date(t.created_at).getTime();
      const day = days.find((x) => ms >= x.from && ms < x.to);
      if (day) { day.total++; if (t.gana) day.win++; }
    }
    const max = Math.max(4, ...days.map((x) => x.total));
    const el = $('#chart');
    el.setAttribute('aria-label', 'Tiradas por día: ' + days.map((x) => `${DTF.wd.format(x.d)} ${x.total}`).join(', '));
    el.innerHTML = days.map((x, i) => {
      const isToday = i === 6;
      const hTot = (x.total / max) * 100;
      const hWin = x.total ? (x.win / x.total) * 100 : 0;
      const label = isToday ? 'Hoy' : cap(DTF.wd.format(x.d).replace('.', ''));
      return `<div class="bar${isToday ? ' today' : ''}" title="${esc(`${label}: ${x.total} tiradas, ${x.win} con premio`)}">
        <span class="bar-val">${x.total}</span>
        <div class="bar-track"><div class="bar-fill" style="height:${hTot}%"><div class="bar-win" style="height:${hWin}%"></div></div></div>
        <span class="bar-day">${label}<small>${x.d.getDate()}</small></span>
      </div>`;
    }).join('');
  }

  function renderTop() {
    const count = new Map();
    for (const t of state.tiradas) count.set(t.premio, { n: ((count.get(t.premio) || {}).n || 0) + 1, gana: t.gana });
    const arr = Array.from(count.entries()).sort((a, b) => b[1].n - a[1].n).slice(0, 5);
    const el = $('#top-premios');
    if (!arr.length) { el.innerHTML = '<li class="empty-line">Cuando haya tiradas verás aquí qué premios salen más.</li>'; return; }
    const max = arr[0][1].n;
    el.innerHTML = arr.map(([name, v]) => {
      const p = prizeStyle(name, v.gana);
      return `<li>${prizeBadge(name, v.gana, 'pbadge pbadge-sm')}<span class="top-name">${esc(name)}</span>
        <span class="top-bar"><i style="width:${(v.n / max) * 100}%;background:${esc(p.win ? '#ff9500' : 'rgba(251,238,224,.35)')}"></i></span><b>${v.n}</b></li>`;
    }).join('');
  }

  function renderFeed() {
    const el = $('#feed');
    const list = state.tiradas.slice(0, 14);
    if (!list.length) {
      el.innerHTML = `<li class="empty">${icon('wheel', 'i empty-ico')}<p><strong>Aún no hay tiradas</strong>En cuanto alguien gire la ruleta en la web, aparecerá aquí al momento.</p></li>`;
      return;
    }
    el.innerHTML = list.map((t) => {
      const isNew = state.newIds.has(t.id);
      const status = t.codigo ? (t.canjeado_at ? '<span class="pill pill-done">Canjeado</span>' : `<button type="button" class="code-chip" data-code="${esc(t.codigo)}" title="Comprobar este código">${esc(t.codigo)}</button>`) : '';
      return `<li class="feed-item${t.gana ? ' is-win' : ''}${isNew ? ' is-new' : ''}">
        ${prizeBadge(t.premio, t.gana)}
        <div class="feed-main"><strong>${esc(t.premio)}</strong><small>${esc(timeAgo(t.created_at))}</small></div>
        ${status}
      </li>`;
    }).join('');
    state.newIds.clear();
  }

  /* ------------------------------------------------------------------ */
  /* Ruleta                                                              */
  /* ------------------------------------------------------------------ */
  const W = { cx: 250, cy: 250, R: 214 };
  let rot = 0;
  let spinning = false;

  function polar(deg, r) {
    const a = (deg * Math.PI) / 180;
    return [W.cx + r * Math.sin(a), W.cy - r * Math.cos(a)];
  }

  function buildWheelFrame() {
    const svg = $('#wheel');
    let bulbs = '';
    const NB = 24;
    for (let i = 0; i < NB; i++) {
      const [x, y] = polar((i * 360) / NB, 233);
      bulbs += `<circle class="bulb${i % 2 ? ' alt' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2"/>`;
    }
    svg.innerHTML = `
      <defs>
        <linearGradient id="wg-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff2b0"/><stop offset=".28" stop-color="#ffcf00"/>
          <stop offset=".55" stop-color="#b9820c"/><stop offset=".78" stop-color="#ffd84a"/><stop offset="1" stop-color="#9a6a06"/>
        </linearGradient>
        <radialGradient id="wg-shade" cx=".5" cy=".5" r=".5">
          <stop offset=".72" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/>
        </radialGradient>
        <clipPath id="wg-hub"><circle cx="250" cy="250" r="40"/></clipPath>
        <filter id="wg-drop" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity=".45"/></filter>
      </defs>
      <circle cx="250" cy="250" r="247" fill="url(#wg-gold)"/>
      <circle cx="250" cy="250" r="240" fill="#2a1410"/>
      <circle cx="250" cy="250" r="${W.R + 4}" fill="url(#wg-gold)"/>
      <g id="wheel-rot" class="wheel-rot"></g>
      <circle cx="250" cy="250" r="${W.R}" fill="url(#wg-shade)" pointer-events="none"/>
      <g class="bulbs">${bulbs}</g>
      <circle cx="250" cy="250" r="50" fill="url(#wg-gold)" filter="url(#wg-drop)"/>
      <circle cx="250" cy="250" r="43" fill="#fbeee0"/>
      <image href="/img/logo-alma-emblema.webp" x="210" y="210" width="80" height="80" clip-path="url(#wg-hub)" preserveAspectRatio="xMidYMid slice"/>
      <g class="pointer" filter="url(#wg-drop)">
        <path d="M250 62 L229 14 Q250 0 271 14 Z" fill="#e21b1b" stroke="url(#wg-gold)" stroke-width="5" stroke-linejoin="round"/>
        <circle cx="250" cy="18" r="6" fill="#fff2b0"/>
      </g>`;
    const g = $('#wheel-rot');
    g.style.transformOrigin = '250px 250px';
    g.style.transformBox = 'view-box';
    g.style.transform = `rotate(${rot}deg)`;
  }

  function splitLines(text) {
    const t = String(text || '').trim();
    if (t.length <= 11 || !t.includes(' ')) return [t];
    const mid = t.length / 2;
    let best = -1;
    for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    return [t.slice(0, best), t.slice(best + 1)];
  }

  function renderWheel() {
    const g = $('#wheel-rot');
    if (!g || !state.draft) return;
    const ps = state.draft.premios;
    const n = ps.length;
    const seg = 360 / n;
    let out = '';
    ps.forEach((p, i) => {
      const a0 = i * seg;
      const a1 = (i + 1) * seg;
      const [x0, y0] = polar(a0, W.R);
      const [x1, y1] = polar(a1, W.R);
      out += `<path d="M250 250 L${x0.toFixed(2)} ${y0.toFixed(2)} A${W.R} ${W.R} 0 ${seg > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z" fill="${esc(p.c)}"/>`;
    });
    ps.forEach((p, i) => {
      const [x, y] = polar(i * seg, W.R);
      out += `<line x1="250" y1="250" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}" stroke="#e8b43a" stroke-width="2.5" stroke-opacity=".85"/>`;
    });
    // mismo tamaño de letra en todas las casillas (el que quepa en la más justa)
    const emojiSize = clamp(Math.round(((2 * Math.PI * W.R * 0.84) / n) * 0.4), 20, 38);
    const inner = 58;
    const outerE = W.R * 0.84 - emojiSize * 0.6 - 4;
    const anyEmoji = ps.some((p) => p.emoji);
    const outer = anyEmoji ? outerE : W.R - 18;
    const rc = (inner + outer) / 2;
    const layout = ps.map((p) => {
      const lines = splitLines(p.t);
      const longest = Math.max(...lines.map((l) => l.length), 1);
      const width = ((2 * Math.PI * rc) / n) * 0.78;
      return { lines, fs: Math.min((outer - inner) / (longest * 0.64), width / (lines.length * 1.15), 22) };
    });
    const fs = clamp(Math.min(...layout.map((x) => x.fs)), 9, 22);
    ps.forEach((p, i) => {
      const mid = (i + 0.5) * seg;
      const hasEmoji = !!p.emoji;
      const lines = layout[i].lines;
      const lh = fs * 1.1;
      const tspans = lines.map((l, k) => `<tspan x="0" y="${((k - (lines.length - 1) / 2) * lh).toFixed(1)}">${esc(l)}</tspan>`).join('');
      out += `<g transform="rotate(${mid.toFixed(3)} 250 250)">`;
      if (hasEmoji) out += `<text x="250" y="${(W.cy - W.R * 0.84).toFixed(1)}" font-size="${emojiSize}" text-anchor="middle" dominant-baseline="central" class="w-emoji">${esc(p.emoji)}</text>`;
      out += `<text transform="translate(250 ${(W.cy - rc).toFixed(1)}) rotate(-90)" font-size="${fs.toFixed(1)}" fill="${esc(p.f)}" text-anchor="middle" dominant-baseline="central" class="w-text">${tspans}</text>`;
      out += '</g>';
    });
    g.innerHTML = out;
    const stage = $('.wheel-stage');
    stage.classList.toggle('paused', !state.draft.activa);
    let tag = $('.pause-tag', stage);
    if (!state.draft.activa) {
      if (!tag) { tag = document.createElement('p'); tag.className = 'pause-tag'; stage.appendChild(tag); }
      tag.innerHTML = `<strong>En pausa</strong>${esc(state.draft.mensaje_pausa || 'Volvemos pronto con premios nuevos.')}`;
    } else if (tag) tag.remove();
  }

  function pickIndex(ps) {
    const total = ps.reduce((s, p) => s + Math.max(0, +p.w || 0), 0);
    if (total <= 0) return -1;
    let r = Math.random() * total;
    for (let i = 0; i < ps.length; i++) { r -= Math.max(0, +ps[i].w || 0); if (r < 0) return i; }
    return ps.length - 1;
  }

  function spin() {
    if (spinning || !state.draft) return;
    const ps = state.draft.premios;
    const i = pickIndex(ps);
    if (i < 0) { toast('Todas las probabilidades están a 0%. Sube alguna para probar.', { type: 'error' }); return; }
    const premio = clone(ps[i]);
    const n = ps.length;
    const seg = 360 / n;
    const within = (Math.random() - 0.5) * seg * 0.7;
    const target = -((i + 0.5) * seg + within);
    const turns = reducedMotion() ? 1 : 6;
    const delta = (((target - rot) % 360) + 360) % 360;
    const final = rot + turns * 360 + delta;
    const dur = reducedMotion() ? 900 : 4800;
    const g = $('#wheel-rot');
    const stage = $('.wheel-stage');
    const btn = $('#spin-btn');
    spinning = true;
    btn.disabled = true;
    stage.classList.remove('is-win');
    stage.classList.add('is-spinning');
    $('#spin-result').textContent = 'Girando…';
    g.style.transition = `transform ${dur}ms cubic-bezier(.12,.72,.1,1)`;
    requestAnimationFrame(() => { g.style.transform = `rotate(${final}deg)`; });
    rot = final;
    setTimeout(() => {
      spinning = false;
      btn.disabled = false;
      stage.classList.remove('is-spinning');
      g.style.transition = 'none';
      rot = rot % 360;
      g.style.transform = `rotate(${rot}deg)`;
      const r = $('#spin-result');
      if (premio.win) {
        stage.classList.add('is-win');
        r.innerHTML = `Ha salido <strong>${esc(premio.emoji ? premio.emoji + ' ' : '')}${esc(premio.t)}</strong>. El cliente recibiría un código CUBE.`;
      } else {
        r.innerHTML = `Ha salido <strong>${esc(premio.t)}</strong>. Esta vez, sin premio.`;
      }
    }, dur + 60);
  }

  function initRuleta() {
    buildWheelFrame();
    $('#spin-btn').addEventListener('click', spin);

    const activa = $('#r-activa');
    activa.addEventListener('change', () => { state.draft.activa = activa.checked; paintSettings(); renderWheel(); updateDirty(); });
    const dias = $('#r-dias');
    dias.addEventListener('input', () => {
      if (dias.value === '') return;
      state.draft.dias = clamp(parseInt(dias.value, 10) || 0, 0, 60);
      paintSettings(false);
      updateDirty();
    });
    dias.addEventListener('blur', () => { dias.value = state.draft.dias; });
    $$('.stepper .step').forEach((b) => b.addEventListener('click', () => {
      state.draft.dias = clamp((parseInt(state.draft.dias, 10) || 0) + +b.dataset.step, 0, 60);
      paintSettings();
      updateDirty();
    }));
    const pausa = $('#r-pausa');
    pausa.addEventListener('input', () => { state.draft.mensaje_pausa = pausa.value; renderWheel(); updateDirty(); });

    $('#prize-add').addEventListener('click', addPrize);
    $('#sum-fix').addEventListener('click', () => { normalize(state.draft.premios); renderPrizes(); renderWheel(); updateDirty(); toast('Listo: ahora suman 100%.'); });
    $('#r-save').addEventListener('click', saveRuleta);
    $('#r-discard').addEventListener('click', async () => {
      const r = await ask({ title: '¿Descartar los cambios?', text: 'La ruleta volverá a estar como está ahora en la web.', options: [{ value: '', label: 'Cancelar', kind: 'ghost' }, { value: 'ok', label: 'Descartar', kind: 'danger' }] });
      if (r !== 'ok') return;
      state.draft = withKeys(stripRuleta(state.saved));
      renderRuleta();
    });

    const list = $('#prizes');
    list.addEventListener('input', onPrizeInput);
    list.addEventListener('change', onPrizeInput);
    list.addEventListener('click', onPrizeClick);
    list.addEventListener('keydown', onPrizeKey);
    list.addEventListener('pointerdown', onGripDown);
    renderRuleta();
  }

  function paintSettings(setDias = true) {
    const d = state.draft;
    $('#r-activa').checked = !!d.activa;
    $('#r-activa-help').textContent = d.activa ? 'Los clientes pueden tirar.' : 'En pausa: la web enseña tu mensaje en vez de la ruleta.';
    if (setDias) $('#r-dias').value = d.dias;
    const n = +d.dias;
    $('#r-dias-help').textContent = n === 0 ? 'Sin límite: pueden tirar siempre que quieran.' : n === 1 ? 'Cada cliente puede tirar una vez al día.' : `Cada cliente puede tirar una vez cada ${n} días.`;
    if (document.activeElement !== $('#r-pausa')) $('#r-pausa').value = d.mensaje_pausa || '';
    $('#r-pausa-box').classList.toggle('highlight', !d.activa);
  }

  function renderRuleta() {
    const grid = $('.ruleta-grid');
    let err = $('#ruleta-error');
    if (!state.draft) {
      grid.hidden = true;
      $('#r-savebar').hidden = true;
      if (!err) {
        err = document.createElement('div');
        err.id = 'ruleta-error';
        err.className = 'card empty-card';
        grid.parentNode.insertBefore(err, grid);
      }
      err.innerHTML = state.ruletaError
        ? `${icon('alert', 'i empty-ico')}<h2>No hemos podido cargar la ruleta</h2><p>Revisa la conexión y vuelve a intentarlo.</p><button class="btn btn-primary" type="button" id="ruleta-retry">Reintentar</button>`
        : `<div class="loader" aria-label="Cargando"></div>`;
      const b = $('#ruleta-retry');
      if (b) b.addEventListener('click', () => { state.ruletaError = null; renderRuleta(); refreshData(); });
      return;
    }
    if (err) err.remove();
    grid.hidden = false;
    $('#r-savebar').hidden = false;
    paintSettings();
    renderPrizes();
    renderWheel();
    updateDirty();
  }

  function prizeCard(p, i, n) {
    const k = p._k;
    const open = state.open.has(k);
    const swatches = (field) => PRESETS.map((c) => `<button type="button" class="sw${(p[field] || '').toLowerCase() === c ? ' on' : ''}" data-act="color" data-field="${field}" data-v="${c}" style="--s:${c}" aria-label="${c}" aria-pressed="${(p[field] || '').toLowerCase() === c}"></button>`).join('') +
      `<label class="sw sw-custom${PRESETS.includes((p[field] || '').toLowerCase()) ? '' : ' on'}" style="--s:${esc(p[field])}" title="Otro color"><span class="sr-only">Otro color</span><input type="color" data-f="${field}" value="${esc(p[field])}"></label>`;
    const low = contrast(p.c, p.f) < 3;
    return `<li class="prize${open ? ' open' : ''}" data-k="${k}" style="--c:${esc(p.c)};--f:${esc(p.f)}">
      <div class="prize-main">
        <button type="button" class="grip" data-act="grip" aria-label="Mover ${esc(p.t || 'premio')} (posición ${i + 1} de ${n}). Usa las flechas arriba y abajo.">${icon('grip')}</button>
        <button type="button" class="emoji-btn" data-act="emoji" aria-label="Cambiar emoji${p.emoji ? ' (' + esc(p.emoji) + ')' : ''}">${p.emoji ? esc(p.emoji) : icon('plus')}</button>
        <label class="sr-only" for="pt-${k}">Texto del premio ${i + 1}</label>
        <input class="prize-text" id="pt-${k}" data-f="t" value="${esc(p.t)}" maxlength="40" placeholder="Nombre del premio" autocomplete="off">
        <button type="button" class="icon-btn expand" data-act="toggle" aria-expanded="${open}" aria-controls="pd-${k}" aria-label="Más opciones de ${esc(p.t || 'este premio')}">${icon('sliders')}</button>
      </div>
      <div class="prize-odds">
        <input type="range" min="0" max="100" step="1" data-f="w" value="${+p.w || 0}" aria-label="Probabilidad de ${esc(p.t || 'este premio')}" style="--v:${clamp(+p.w || 0, 0, 100)}%">
        <span class="pct"><input type="number" min="0" max="100" step="0.1" inputmode="decimal" data-f="w" value="${fmtW(p.w)}" aria-label="Porcentaje de ${esc(p.t || 'este premio')}"><span aria-hidden="true">%</span></span>
        <span class="kind ${p.win ? 'kind-win' : ''}">${p.win ? 'Premio' : 'Sin premio'}</span>
      </div>
      <p class="prize-zero" ${+p.w > 0 ? 'hidden' : ''}>Con 0% nunca sale, aunque se vea en la ruleta.</p>
      <div class="prize-more" id="pd-${k}" ${open ? '' : 'hidden'}>
        <div class="setting">
          <div><label class="setting-title" for="pw-${k}">¿Es un premio de verdad?</label>
          <p class="setting-help">Si está activado, el cliente recibe un código CUBE para canjearlo aquí.</p></div>
          <input type="checkbox" role="switch" class="switch" id="pw-${k}" data-f="win" ${p.win ? 'checked' : ''}>
        </div>
        <fieldset class="colors"><legend>Color de la casilla</legend><div class="sws">${swatches('c')}</div></fieldset>
        <fieldset class="colors"><legend>Color del texto</legend><div class="sws">${swatches('f')}</div></fieldset>
        <p class="contrast-warn" ${low ? '' : 'hidden'}>${icon('alert')}Poco contraste: en la ruleta costará leerlo.</p>
        <div class="prize-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-act="up" ${i === 0 ? 'disabled' : ''}>${icon('up')}Subir</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="down" ${i === n - 1 ? 'disabled' : ''}>${icon('down')}Bajar</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="dup" ${n >= MAX_SEG ? 'disabled' : ''}>${icon('copy')}Duplicar</button>
          <button type="button" class="btn btn-ghost btn-sm btn-del" data-act="del" ${n <= MIN_SEG ? 'disabled' : ''}>${icon('trash')}Quitar</button>
        </div>
      </div>
    </li>`;
  }
  const fmtW = (w) => String(round1(+w || 0));

  function renderPrizes(focusSel) {
    const ps = state.draft.premios;
    $('#prizes').innerHTML = ps.map((p, i) => prizeCard(p, i, ps.length)).join('');
    $('#prize-count').textContent = `${ps.length} casillas`;
    const add = $('#prize-add');
    add.disabled = ps.length >= MAX_SEG;
    add.title = ps.length >= MAX_SEG ? `Máximo ${MAX_SEG} casillas` : '';
    renderSum();
    if (focusSel) { const el = $(focusSel); if (el) el.focus(); }
  }

  function renderSum() {
    const ps = state.draft.premios;
    const sum = round1(ps.reduce((s, p) => s + Math.max(0, +p.w || 0), 0));
    const ok = Math.abs(sum - 100) < 0.05;
    const box = $('#sum-box');
    box.classList.toggle('ok', ok);
    box.classList.toggle('warn', !ok);
    const base = Math.max(sum, 100);
    $('#sum-bar').innerHTML = ps.map((p) => `<i style="flex-basis:${(Math.max(0, +p.w || 0) / base) * 100}%;background:${esc(p.c)}" title="${esc(p.t)}: ${fmtW(p.w)}%"></i>`).join('');
    const diff = round1(Math.abs(100 - sum));
    $('#sum-text').innerHTML = ok
      ? `${icon('check')}<span>Suman <strong>100%</strong>. Perfecto.</span>`
      : `${icon('alert')}<span>Suman <strong>${fmtNum(sum)}%</strong>: ${sum < 100 ? 'faltan' : 'sobran'} ${fmtNum(diff)}%. Deben sumar 100%.</span>`;
    $('#sum-fix').hidden = ok;
    const winW = ps.reduce((s, p) => s + (p.win ? Math.max(0, +p.w || 0) : 0), 0);
    $('#sum-odds').textContent = sum > 0 ? `De cada 100 tiradas, unas ${Math.round((winW / sum) * 100)} ganan un premio.` : 'Sube alguna probabilidad para que la ruleta pueda dar algo.';
  }

  function normalize(ps) {
    const n = ps.length;
    const total = ps.reduce((s, p) => s + Math.max(0, +p.w || 0), 0);
    const raw = total > 0 ? ps.map((p) => (Math.max(0, +p.w || 0) / total) * 100) : ps.map(() => 100 / n);
    const fl = raw.map(Math.floor);
    let rest = 100 - fl.reduce((a, b) => a + b, 0);
    raw.map((v, i) => [v - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest > 0) { fl[i]++; rest--; } });
    ps.forEach((p, i) => { p.w = fl[i]; });
  }

  function updateDirty() {
    const dirty = ruletaDirty();
    const bar = $('#r-savebar');
    bar.dataset.dirty = String(dirty);
    $('#r-save').disabled = !dirty;
    $('#r-discard').hidden = !dirty;
    const when = state.saved && state.saved.updated_at;
    $('#r-save-state').textContent = dirty ? 'Cambios sin guardar' : when ? `Publicado · ${timeAgo(when)}` : 'Todo guardado';
    setNavDot('ruleta', dirty);
  }

  const findPrize = (el) => {
    const li = el.closest('.prize');
    if (!li) return [null, -1, null];
    const i = state.draft.premios.findIndex((p) => p._k === li.dataset.k);
    return [state.draft.premios[i], i, li];
  };

  function onPrizeInput(e) {
    const f = e.target.dataset.f;
    if (!f) return;
    const [p, , li] = findPrize(e.target);
    if (!p) return;
    if (f === 't') {
      p.t = e.target.value;
      e.target.classList.remove('invalid');
    } else if (f === 'w') {
      if (e.target.value === '' && e.type === 'input') return;
      const v = clamp(parseFloat(String(e.target.value).replace(',', '.')) || 0, 0, 100);
      p.w = round1(v);
      const range = $('input[type=range]', li);
      const num = $('input[type=number]', li);
      if (e.target !== range) range.value = p.w;
      if (e.target !== num || e.type === 'change') num.value = fmtW(p.w);
      range.style.setProperty('--v', `${p.w}%`);
      $('.prize-zero', li).hidden = p.w > 0;
      renderSum();
    } else if (f === 'win') {
      p.win = e.target.checked ? 1 : 0;
      const kind = $('.kind', li);
      kind.textContent = p.win ? 'Premio' : 'Sin premio';
      kind.classList.toggle('kind-win', !!p.win);
      renderSum();
    } else if (f === 'c' || f === 'f') {
      setColor(p, li, f, e.target.value);
      return;
    }
    renderWheel();
    updateDirty();
  }

  function setColor(p, li, field, v) {
    p[field] = v.toLowerCase();
    li.style.setProperty(field === 'c' ? '--c' : '--f', p[field]);
    $$(`.sw[data-field="${field}"]`, li).forEach((b) => { const on = b.dataset.v === p[field]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    const custom = $(`.sw-custom input[data-f="${field}"]`, li).parentNode;
    custom.classList.toggle('on', !PRESETS.includes(p[field]));
    custom.style.setProperty('--s', p[field]);
    $(`.sw-custom input[data-f="${field}"]`, li).value = p[field];
    $('.contrast-warn', li).hidden = contrast(p.c, p.f) >= 3;
    renderSum();
    renderWheel();
    updateDirty();
  }

  function move(i, to) {
    const ps = state.draft.premios;
    if (to < 0 || to >= ps.length) return;
    const [p] = ps.splice(i, 1);
    ps.splice(to, 0, p);
    renderPrizes();
    renderWheel();
    updateDirty();
    return p;
  }

  async function onPrizeClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const [p, i, li] = findPrize(b);
    if (!p) return;
    const act = b.dataset.act;
    const ps = state.draft.premios;
    if (act === 'toggle') {
      const open = !state.open.has(p._k);
      if (open) state.open.add(p._k); else state.open.delete(p._k);
      li.classList.toggle('open', open);
      $('.prize-more', li).hidden = !open;
      b.setAttribute('aria-expanded', String(open));
    } else if (act === 'emoji') {
      const v = await pickEmoji(p.emoji);
      if (v === null) { b.focus(); return; }
      p.emoji = v;
      renderPrizes(`[data-k="${p._k}"] .emoji-btn`);
      renderWheel();
      updateDirty();
    } else if (act === 'color') {
      setColor(p, li, b.dataset.field, b.dataset.v);
    } else if (act === 'up' || act === 'down') {
      const moved = move(i, act === 'up' ? i - 1 : i + 1);
      if (moved) { const nb = $(`[data-k="${moved._k}"] [data-act="${act}"]`); (nb && !nb.disabled ? nb : $(`[data-k="${moved._k}"] .grip`)).focus(); }
    } else if (act === 'dup') {
      if (ps.length >= MAX_SEG) return;
      const c = Object.assign(clone(p), { _k: 'p' + keySeq++ });
      ps.splice(i + 1, 0, c);
      renderPrizes(`[data-k="${c._k}"] .prize-text`);
      renderWheel();
      updateDirty();
      toast('Premio duplicado. Revisa los porcentajes.', { type: 'info' });
    } else if (act === 'del') {
      if (ps.length <= MIN_SEG) { toast(`La ruleta necesita al menos ${MIN_SEG} casillas.`, { type: 'error' }); return; }
      const removed = ps.splice(i, 1)[0];
      renderPrizes();
      renderWheel();
      updateDirty();
      toast(`Has quitado «${removed.t || 'premio'}».`, {
        type: 'info', action: 'Deshacer',
        onAction: () => {
          if (state.draft.premios.length >= MAX_SEG) return;
          state.draft.premios.splice(Math.min(i, state.draft.premios.length), 0, removed);
          renderPrizes(); renderWheel(); updateDirty();
        }
      });
    }
  }

  function onPrizeKey(e) {
    const grip = e.target.closest('.grip');
    if (!grip || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const [, i] = findPrize(grip);
    const moved = move(i, e.key === 'ArrowUp' ? i - 1 : i + 1);
    if (moved) $(`[data-k="${moved._k}"] .grip`).focus();
  }

  function onGripDown(e) {
    const grip = e.target.closest('.grip');
    if (!grip || e.button > 0) return;
    const list = $('#prizes');
    const li = grip.closest('.prize');
    let moved = false;
    let startY = e.clientY;
    let started = false;
    grip.setPointerCapture(e.pointerId);
    const onMove = (ev) => {
      if (!started) {
        if (Math.abs(ev.clientY - startY) < 6) return;
        started = true;
        li.classList.add('dragging');
        list.classList.add('is-dragging');
      }
      const y = ev.clientY;
      const items = $$('.prize', list).filter((x) => x !== li);
      let before = null;
      for (const it of items) { const r = it.getBoundingClientRect(); if (y < r.top + r.height / 2) { before = it; break; } }
      if (before !== li.nextElementSibling && before !== li) {
        list.insertBefore(li, before);
        moved = true;
        const order = $$('.prize', list).map((x) => x.dataset.k);
        state.draft.premios.sort((a, b) => order.indexOf(a._k) - order.indexOf(b._k));
        renderWheel();
      }
      if (y < 80) window.scrollBy(0, -12); else if (y > innerHeight - 120) window.scrollBy(0, 12);
    };
    const end = () => {
      grip.removeEventListener('pointermove', onMove);
      grip.removeEventListener('pointerup', end);
      grip.removeEventListener('pointercancel', end);
      li.classList.remove('dragging');
      list.classList.remove('is-dragging');
      if (moved) { const k = li.dataset.k; renderPrizes(); updateDirty(); const g = $(`[data-k="${k}"] .grip`); g && g.focus({ preventScroll: true }); }
    };
    grip.addEventListener('pointermove', onMove);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  }

  function addPrize() {
    const ps = state.draft.premios;
    if (ps.length >= MAX_SEG) { toast(`Máximo ${MAX_SEG} casillas: si no, no se leen.`, { type: 'error' }); return; }
    const used = ps.map((p) => p.c);
    const c = PRESETS.find((x) => !used.includes(x)) || PRESETS[ps.length % PRESETS.length];
    const p = { _k: 'p' + keySeq++, t: 'Nuevo premio', emoji: '🎁', win: 1, c, f: bestText(c), w: 0 };
    ps.push(p);
    state.open.add(p._k);
    renderPrizes();
    renderWheel();
    updateDirty();
    const input = $(`#pt-${p._k}`);
    if (input) { input.focus(); input.select(); input.closest('.prize').scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' }); }
  }

  let savingRuleta = false;
  async function saveRuleta() {
    if (savingRuleta || !state.draft || !ruletaDirty()) return;
    const ps = state.draft.premios;
    const empty = ps.find((p) => !String(p.t || '').trim());
    if (empty) {
      const el = $(`#pt-${empty._k}`);
      el.classList.add('invalid');
      el.focus();
      toast('Hay un premio sin nombre. Escríbelo o quítalo.', { type: 'error' });
      return;
    }
    if (ps.length < MIN_SEG) { toast(`La ruleta necesita al menos ${MIN_SEG} casillas.`, { type: 'error' }); return; }
    const sum = round1(ps.reduce((s, p) => s + Math.max(0, +p.w || 0), 0));
    if (sum <= 0) { toast('Todas las probabilidades están a 0%. Sube alguna.', { type: 'error' }); return; }
    if (Math.abs(sum - 100) >= 0.05) {
      const r = await ask({
        title: `Los porcentajes suman ${fmtNum(sum)}%`,
        text: 'Deben sumar 100%. Podemos ajustarlos solos manteniendo la proporción entre premios.',
        options: [{ value: '', label: 'Revisar yo', kind: 'ghost' }, { value: 'ok', label: 'Ajustar y guardar', kind: 'primary' }]
      });
      if (r !== 'ok') return;
      normalize(ps);
      renderPrizes();
      renderWheel();
    }
    if (!ps.some((p) => p.win && +p.w > 0) && state.draft.activa) {
      const r = await ask({
        title: 'Ningún premio puede salir',
        text: 'Con estos ajustes nadie ganará nada. ¿Guardar igualmente?',
        options: [{ value: '', label: 'Revisar', kind: 'ghost' }, { value: 'ok', label: 'Guardar', kind: 'primary' }]
      });
      if (r !== 'ok') return;
    }
    savingRuleta = true;
    const btn = $('#r-save');
    btn.classList.add('loading');
    btn.disabled = true;
    const payload = stripRuleta(state.draft);
    try {
      const row = await state.db.saveRuleta(payload);
      state.saved = withKeys(Object.assign({}, payload, { updated_at: (row && row.updated_at) || new Date().toISOString() }));
      // el borrador conserva sus claves; solo se limpian los textos
      state.draft.premios.forEach((p) => { p.t = String(p.t).trim(); });
      state.draft.mensaje_pausa = payload.mensaje_pausa;
      state.draft.dias = payload.dias;
      toast('Publicado: la web ya usa estos premios.');
      renderInicio();
    } catch (e) {
      handleError(e, saveRuleta);
    } finally {
      savingRuleta = false;
      btn.classList.remove('loading');
      updateDirty();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Códigos                                                             */
  /* ------------------------------------------------------------------ */
  let codeSeq = 0;
  let codeShown = null;
  let codeTimer = null;

  function cleanCode(raw) {
    let v = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (v.length > 5 && v.startsWith('CUBE')) v = v.slice(4);
    return v.slice(0, 5);
  }

  function initCodigos() {
    const input = $('#code-input');
    input.removeAttribute('maxlength');
    input.addEventListener('input', () => {
      const v = cleanCode(input.value);
      if (input.value !== v) input.value = v;
      const help = $('#code-help');
      help.classList.toggle('warn', /[IO01]/.test(v));
      help.textContent = /[IO01]/.test(v)
        ? 'Ojo: los códigos nunca llevan I, O, 0 ni 1. Revisa esa letra con el cliente.'
        : 'Son 5 letras o números después de CUBE-. No hace falta escribir el guion.';
      clearTimeout(codeTimer);
      if (v.length === 5) codeTimer = setTimeout(checkCode, 250);
      else if (codeShown || $('#code-result').innerHTML) { codeShown = null; $('#code-result').innerHTML = ''; }
    });
    $('#code-form').addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(codeTimer); checkCode(); });
    $('#code-result').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || !codeShown) return;
      if (b.dataset.act === 'canjear') canjear(codeShown.codigo, b);
      if (b.dataset.act === 'descanjear') descanjear(codeShown.codigo);
      if (b.dataset.act === 'otro') { input.value = ''; codeShown = null; $('#code-result').innerHTML = ''; input.focus(); }
    });
    $('#win-filter').setAttribute('role', 'group');
    $$('#win-filter button').forEach((b) => {
      b.removeAttribute('role');
      b.setAttribute('aria-pressed', String(b.dataset.f === state.filtro));
      b.removeAttribute('aria-selected');
      b.addEventListener('click', () => {
        state.filtro = b.dataset.f;
        state.winsShown = 40;
        $$('#win-filter button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        renderWins();
      });
    });
    $('#wins').addEventListener('click', (e) => {
      const more = e.target.closest('[data-act="more"]');
      if (more) { state.winsShown += 40; renderWins(); return; }
      const c = e.target.closest('[data-act="canjear-row"]');
      if (c) { canjear(c.dataset.code, c); return; }
      const chip = e.target.closest('[data-code]');
      if (chip) openCode(chip.dataset.code);
    });
    $('#feed').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-code]');
      if (chip) { location.hash = 'codigos'; openCode(chip.dataset.code); }
    });
  }

  function openCode(codigo) {
    const input = $('#code-input');
    input.value = cleanCode(codigo);
    $('#code-help').classList.remove('warn');
    checkCode();
    $('.code-card').scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  async function checkCode() {
    const v = cleanCode($('#code-input').value);
    const out = $('#code-result');
    if (v.length !== 5) {
      out.innerHTML = `<div class="code-msg warn">${icon('alert')}<p>Faltan letras: el código tiene 5 después de CUBE-.</p></div>`;
      return;
    }
    const codigo = 'CUBE-' + v;
    const seq = ++codeSeq;
    out.innerHTML = '<div class="code-loading"><div class="loader"></div><p>Buscando…</p></div>';
    try {
      const row = await state.db.buscarCodigo(codigo);
      if (seq !== codeSeq) return;
      codeShown = row;
      if (!row) {
        out.innerHTML = `<div class="code-msg bad">${icon('x')}<div><strong>No existe ${esc(codigo)}</strong><p>Revisa que esté bien escrito. Los códigos solo existen cuando la ruleta da premio.</p></div></div>`;
        return;
      }
      renderCodeResult(row);
    } catch (e) {
      if (seq !== codeSeq) return;
      out.innerHTML = '';
      handleError(e, checkCode);
    }
  }

  function renderCodeResult(row, justNow) {
    const out = $('#code-result');
    const p = prizeStyle(row.premio, row.gana);
    const done = !!row.canjeado_at;
    out.innerHTML = `<div class="ticket ${done ? 'is-done' : 'is-valid'}${justNow ? ' just' : ''}" style="--c:${esc(p.c)};--f:${esc(p.f)}">
      <div class="ticket-prize">
        <span class="ticket-emoji" aria-hidden="true">${p.emoji ? esc(p.emoji) : icon('gift')}</span>
        <div>
          <p class="ticket-code">${esc(row.codigo)}</p>
          <h3>${esc(row.premio)}</h3>
          <p class="ticket-when">Ganado el ${esc(fullDate(row.created_at))} · ${esc(timeAgo(row.created_at))}</p>
        </div>
      </div>
      <div class="ticket-state">
        ${done
          ? `<p class="pill pill-done big">${icon('check')}Ya canjeado</p><p class="ticket-note">Se canjeó el ${esc(fullDate(row.canjeado_at))}. No lo entregues otra vez.</p>
             <div class="ticket-actions"><button type="button" class="btn btn-ghost btn-sm" data-act="descanjear">Deshacer canje</button><button type="button" class="btn btn-soft" data-act="otro">Comprobar otro</button></div>`
          : `<p class="pill pill-ok big">${icon('spark')}Válido · sin canjear</p>
             <button type="button" class="btn btn-primary btn-xl btn-block" data-act="canjear">${icon('check')}Canjear premio</button>`}
      </div>
    </div>`;
  }

  async function canjear(codigo, btn) {
    if (btn) { btn.disabled = true; btn.classList.add('loading'); }
    try {
      const r = await state.db.canjear(codigo);
      if (r.estado === 'no') { toast(`No existe ${codigo}.`, { type: 'error' }); return; }
      if (r.row) { upsertRow(state.tiradas, r.row, false); upsertRow(state.ganadoras, r.row, true); }
      if (r.estado === 'ya') toast('Ese código ya estaba canjeado.', { type: 'error' });
      else toast(`Canjeado: ${r.row.premio}.`, { action: 'Deshacer', onAction: () => descanjear(codigo) });
      if (codeShown && codeShown.codigo === codigo) { codeShown = r.row; renderCodeResult(r.row, r.estado === 'ok'); }
      renderWins();
      renderInicio();
    } catch (e) {
      handleError(e, () => canjear(codigo));
      if (btn) { btn.disabled = false; btn.classList.remove('loading'); }
    }
  }

  async function descanjear(codigo) {
    try {
      const row = await state.db.descanjear(codigo);
      if (row) { upsertRow(state.tiradas, row, false); upsertRow(state.ganadoras, row, true); }
      if (codeShown && codeShown.codigo === codigo && row) { codeShown = row; renderCodeResult(row); }
      toast('Canje deshecho: el código vuelve a estar sin canjear.', { type: 'info' });
      renderWins();
      renderInicio();
    } catch (e) {
      handleError(e, () => descanjear(codigo));
    }
  }

  function renderWins() {
    if (!state.started) return;
    const all = state.ganadoras;
    const pend = all.filter((t) => !t.canjeado_at);
    const done = all.filter((t) => t.canjeado_at);
    const counts = { todos: all.length, pendientes: pend.length, canjeados: done.length };
    $$('#win-filter button').forEach((b) => { $('b', b).textContent = counts[b.dataset.f]; });
    const list = state.filtro === 'pendientes' ? pend : state.filtro === 'canjeados' ? done : all;
    const el = $('#wins');
    if (!list.length) {
      const msg = state.filtro === 'pendientes' ? 'No hay premios pendientes. Todo entregado.' : state.filtro === 'canjeados' ? 'Todavía no se ha canjeado ningún premio.' : 'Todavía no ha tocado ningún premio. Cuando alguien gane, saldrá aquí.';
      el.innerHTML = `<li class="empty">${icon('ticket', 'i empty-ico')}<p>${msg}</p></li>`;
      return;
    }
    el.innerHTML = list.slice(0, state.winsShown).map((t) => `<li class="win-row${t.canjeado_at ? ' done' : ''}">
        ${prizeBadge(t.premio, true)}
        <div class="win-main"><strong>${esc(t.premio)}</strong><small>${esc(timeAgo(t.created_at))}</small></div>
        <button type="button" class="code-chip" data-code="${esc(t.codigo || '')}" title="Ver este código">${esc(t.codigo || 'sin código')}</button>
        ${t.canjeado_at
          ? `<span class="pill pill-done" title="${esc(fullDate(t.canjeado_at))}">${icon('check')}Canjeado</span>`
          : `<button type="button" class="btn btn-soft btn-sm" data-act="canjear-row" data-code="${esc(t.codigo)}">Canjear</button>`}
      </li>`).join('') +
      (list.length > state.winsShown ? `<li class="more"><button type="button" class="btn btn-ghost" data-act="more">Ver más (${list.length - state.winsShown})</button></li>` : '');
  }

  /* ------------------------------------------------------------------ */
  initLogin();
  boot().catch((e) => {
    console.error(e);
    $('#boot p').textContent = 'Algo ha fallado al abrir el panel. Recarga la página.';
    $('#boot').classList.add('boot-error');
  });
})();
