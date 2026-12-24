/*
 * Panel de Quim · interfaz.
 * Este archivo: arranque, acceso, navegación, piezas comunes (avisos, hojas, menús, barra de guardar),
 * Inicio y Códigos. Las demás secciones van aparte:
 *   admin-reservas.js  Reservas (agenda del día)      window.PanelReservas(ctx)
 *   admin-ruleta.js    Ruleta (premios y vista previa) window.PanelRuleta(ctx)
 *   admin-blog.js      Blog y pop-up                   window.PanelBlog(ctx)
 * Datos: admin-data.js (Supabase real o modo demo en memoria).
 *
 * Panel del equipo (/emp = emp.html): el mismo código en "modo equipo" (<html data-panel="emp">).
 * Solo Reservas y Canjear códigos, con otra sesión (cube-emp-auth) y la cuenta CUBE_CONFIG.empEmail.
 * Nada de tiradas, estadísticas, ruleta ni blog. La pantalla de inicio y las frases están en admin-emp.js.
 */
(function () {
  'use strict';

  const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
  const EMOJIS = ['🧀', '🍋', '💸', '🍰', '🍹', '⭐', '🎁', '🎉', '🥳', '🍔', '🌮', '🌯', '🫓', '🥙', '🍕', '🍟',
    '🥤', '🧃', '🍺', '🍷', '🍸', '☕', '🍩', '🍪', '🍫', '🍦', '🥑', '🌽', '🥩', '🍗', '🍤', '🥟',
    '🍌', '🥥', '🍍', '🌶️', '🔥', '🏆', '🎟️', '🏷️', '💯', '❤️', '🍀', '🎲', '✨', '🙈'];
  const DAY = 864e5;
  const EMP = document.documentElement.dataset.panel === 'emp' || window.PANEL_MODE === 'emp';
  const PANEL_NAME = EMP ? 'Equipo The Cube' : 'Panel de Quim';

  /* ------------------------------------------------------------------ */
  /* Utilidades                                                          */
  /* ------------------------------------------------------------------ */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name, cls = 'i') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isPhone = () => matchMedia('(max-width: 959px)').matches;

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
  /* Avisos (toasts)                                                     */
  /* ------------------------------------------------------------------ */
  function toast(msg, opts = {}) {
    const { type = 'ok', action, onAction } = opts;
    const box = $('#toasts');
    // como mucho 2 a la vez: el más viejo se va
    const live = $$('.toast:not(.out)', box);
    live.slice(0, Math.max(0, live.length - 1)).forEach((t) => t.remove());
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `${icon(type === 'error' ? 'alert' : type === 'info' ? 'spark' : 'check')}<span>${esc(msg)}</span>` +
      (action ? `<button type="button">${esc(action)}</button>` : '');
    const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
    if (action) $('button', el).addEventListener('click', () => { kill(); onAction && onAction(); });
    box.appendChild(el);
    setTimeout(kill, opts.duration || (action ? 5000 : type === 'error' ? 4000 : 2500));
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
      const outside = (e) => { if (e.target === dlg) dlg.close(''); };
      dlg.addEventListener('click', outside);
      dlg.addEventListener('close', () => { dlg.removeEventListener('click', outside); resolve(dlg.returnValue || ''); }, { once: true });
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
        else if (e.target === dlg) done(null);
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
  /* Hoja: ventana que en el móvil sale desde abajo                      */
  /* sheet({ title, body, foot, onClose, size }) → { el, body, close }   */
  /* ------------------------------------------------------------------ */
  let sheetClose = null;
  function sheet({ title, body, foot = '', onClose, size = '' }) {
    const dlg = $('#sheet');
    if (dlg.open && sheetClose) sheetClose(true);
    dlg.className = `dlg dlg-sheet sheet ${size ? 'sheet-' + size : ''}`;
    $('#sheet-title').textContent = title;
    // cuerpo y pie nuevos cada vez: así no se acumulan los eventos de hojas anteriores
    const b0 = $('#sheet-body');
    const f0 = $('#sheet-foot');
    const b = b0.cloneNode(false);
    const f = f0.cloneNode(false);
    b0.replaceWith(b);
    f0.replaceWith(f);
    if (typeof body === 'string') b.innerHTML = body; else { b.innerHTML = ''; b.appendChild(body); }
    f.innerHTML = foot;
    f.hidden = !foot;
    b.scrollTop = 0;
    let closed = false;
    const onClick = (e) => {
      if (e.target === dlg || e.target.closest('[data-sheet-close]')) close();
    };
    const onCancel = (e) => { e.preventDefault(); close(); };
    function close(silent) {
      if (closed) return;
      closed = true;
      dlg.removeEventListener('click', onClick);
      dlg.removeEventListener('cancel', onCancel);
      sheetClose = null;
      if (!silent && onClose) onClose();
      if (dlg.open) {
        if (reducedMotion() || silent) dlg.close();
        else { dlg.classList.add('closing'); setTimeout(() => { dlg.classList.remove('closing'); if (!sheetClose) dlg.close(); }, 200); }
      }
    }
    dlg.addEventListener('click', onClick);
    dlg.addEventListener('cancel', onCancel);
    sheetClose = close;
    if (!dlg.open) dlg.showModal();
    return { el: dlg, body: b, foot: f, close };
  }

  /* ------------------------------------------------------------------ */
  /* Menú pequeño "⋯"                                                    */
  /* menu(boton, [{ label, icon, danger, run }])                         */
  /* ------------------------------------------------------------------ */
  let menuEl = null;
  function closeMenu() {
    if (!menuEl) return;
    const { el, anchor } = menuEl;
    menuEl = null;
    el.remove();
    anchor.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', menuOutside, true);
    document.removeEventListener('keydown', menuKey, true);
    window.removeEventListener('scroll', menuScroll);
  }
  // se cierra si se desplaza la página de verdad (no por un pequeño movimiento al tocar)
  function menuScroll() { if (menuEl && Math.abs(window.scrollY - menuEl.y) > 40) closeMenu(); }
  function menuOutside(e) { if (menuEl && !menuEl.el.contains(e.target) && !menuEl.anchor.contains(e.target)) closeMenu(); }
  function menuKey(e) {
    if (!menuEl) return;
    if (e.key === 'Escape') { const a = menuEl.anchor; closeMenu(); a.focus(); e.preventDefault(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const items = $$('button', menuEl.el);
      const i = items.indexOf(document.activeElement);
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
      e.preventDefault();
    }
  }
  function menu(anchor, items) {
    const again = menuEl && menuEl.anchor === anchor;
    closeMenu();
    if (again) return;
    const el = document.createElement('div');
    el.className = 'popmenu';
    el.setAttribute('role', 'menu');
    el.innerHTML = items.map((it, i) => `<button type="button" role="menuitem" data-i="${i}" class="${it.danger ? 'danger' : ''}">${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}</span></button>`).join('');
    (anchor.closest('dialog') || document.body).appendChild(el);
    const r = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let left = Math.min(Math.max(8, r.right - w), innerWidth - w - 8);
    let top = r.bottom + 6;
    if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6);
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      const it = items[+b.dataset.i];
      closeMenu();
      it.run && it.run();
    });
    anchor.setAttribute('aria-expanded', 'true');
    menuEl = { el, anchor, y: window.scrollY };
    document.addEventListener('pointerdown', menuOutside, true);
    document.addEventListener('keydown', menuKey, true);
    window.addEventListener('scroll', menuScroll, { passive: true });
    const first = el.querySelector('button');
    first && first.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ */
  /* Barra de guardar: solo aparece si hay cambios sin guardar            */
  /* savebar({ view, onSave, onUndo }) → { update({ dirty, saving, text, saveLabel }) } */
  /* ------------------------------------------------------------------ */
  function savebar({ view, onSave, onUndo }) {
    const el = document.createElement('div');
    el.className = 'savebar';
    el.dataset.view = view;
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Cambios sin guardar');
    el.innerHTML = `<p class="sb-text"><i aria-hidden="true"></i><span>Cambios sin guardar</span></p>
      <button type="button" class="sb-undo">${icon('undo')}<span>Deshacer</span></button>
      <button type="button" class="btn btn-primary sb-save">Guardar</button>`;
    document.body.appendChild(el);
    $('.sb-save', el).addEventListener('click', () => onSave());
    $('.sb-undo', el).addEventListener('click', () => onUndo());
    return {
      el,
      update({ dirty, saving = false, text = 'Cambios sin guardar', saveLabel = 'Guardar', canUndo = true }) {
        el.classList.toggle('show', !!dirty || saving);
        $('.sb-text span', el).textContent = text;
        const btn = $('.sb-save', el);
        btn.textContent = saveLabel;
        btn.disabled = saving;
        btn.classList.toggle('loading', saving);
        $('.sb-undo', el).hidden = !canUndo || saving;
        paintSavebarSpace();
      }
    };
  }
  function paintSavebarSpace() {
    const v = document.body.dataset.view;
    const on = $$('.savebar.show').some((b) => b.dataset.view === v);
    document.body.classList.toggle('sb-on', on);
  }

  // En el móvil, mientras se escribe, se esconden las barras de abajo para dejar sitio al teclado.
  function initTyping() {
    const typingField = (el) => el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]), textarea, select');
    let t = null;
    document.addEventListener('focusin', (e) => {
      if (!typingField(e.target) || !matchMedia('(pointer: coarse)').matches) return;
      clearTimeout(t);
      document.body.classList.add('typing');
    });
    document.addEventListener('focusout', () => {
      clearTimeout(t);
      t = setTimeout(() => { if (!typingField(document.activeElement)) document.body.classList.remove('typing'); }, 120);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Estado                                                              */
  /* ------------------------------------------------------------------ */
  const state = {
    db: null,
    demo: false,
    started: false,
    tiradas: [],          // últimos 7 días, más recientes primero (sin códigos manuales)
    ganadoras: [],        // últimas tiradas con premio (sin códigos manuales)
    lastLoad: 0,
    view: 'inicio',
    filtro: 'todos',
    winsShown: 40,
    sound: localStorage.getItem('panel-sonido') === '1',
    newIds: new Set(),
    stopLive: null,
    blog: null,
    ruleta: null,
    reservas: null
  };
  const hiddenIds = new Set();   // borradas, a la espera de que pase el "Deshacer"
  const spins = () => state.tiradas.filter((t) => !t.manual && !hiddenIds.has(t.id));
  const winsList = () => state.ganadoras.filter((t) => !hiddenIds.has(t.id));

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
      state.db = window.PanelData.demo({ emp: EMP });
    } else {
      try {
        if (!window.supabase) await loadScript(SUPABASE_CDN);
        const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
          auth: { persistSession: true, autoRefreshToken: true, storageKey: EMP ? 'cube-emp-auth' : 'cube-panel-auth' }
        });
        state.db = window.PanelData.supabase(sb, cfg, { emp: EMP });
      } catch (e) {
        $('#boot p').textContent = 'No se ha podido conectar. Revisa internet y recarga la página.';
        $('#boot').classList.add('boot-error');
        return;
      }
    }
    $$('.demo-badge, .demo-note').forEach((b) => { b.hidden = !demo; });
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

  const anyDirty = () => (state.ruleta && state.ruleta.isDirty()) || (state.blog && state.blog.isDirty()) || (state.carta && state.carta.isDirty());

  async function logout() {
    const dirty = anyDirty();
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
    const ctx = {
      db: state.db, demo: state.demo, toast, ask, esc, icon, timeAgo, fullDate, handleError, DTF, cap, sheet, menu, savebar, pickEmoji,
      reducedMotion, isPhone, setNavDot,
      setHash: (h) => { currentHash = h; },   // tras un history.replaceState
      onRuletaSaved: () => { renderInicio(); renderWins(); },
      reload: () => refreshData()
    };
    if (EMP) { enterEmp(ctx); return; }
    initNav();
    initTyping();
    initInicio();
    initCodigos();
    state.ruleta = window.PanelRuleta(Object.assign({ root: $('#ruleta-root') }, ctx));
    state.reservas = window.PanelReservas(Object.assign({ root: $('#reservas-root'), homeCard: $('#home-res') }, ctx));
    state.juegos = window.PanelJuegos(Object.assign({ root: $('#juegos-root') }, ctx));
    state.carta = window.PanelCarta(Object.assign({ root: $('#carta-root') }, ctx));
    state.blog = window.PanelBlog(Object.assign({ root: $('#blog-root'), setNavDot: (on) => setNavDot('blog', on) }, ctx));
    route();
    refreshData();
    startLive();
    setInterval(() => { if (state.view === 'inicio') renderInicio(); if (state.view === 'codigos') renderWins(); }, 30000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - state.lastLoad > 60000) refreshData(true);
    });
    window.addEventListener('beforeunload', beforeUnload);
  }

  // Panel del equipo: inicio (elegir), Reservas y Canjear códigos. Sin tiradas en directo ni estadísticas.
  function enterEmp(ctx) {
    state.emp = window.PanelEmp(Object.assign({ root: $('#v-inicio') }, ctx));
    if (state.demo && state.db.demoCodes) {
      const codes = state.db.demoCodes();
      if (codes.length) $('.demo-note').textContent = `Modo demo: nada se guarda de verdad. Para probar el canje, usa ${codes.join(' o ')}.`;
    }
    initNav();
    initTyping();
    initCodigos();
    state.reservas = window.PanelReservas(Object.assign({ root: $('#reservas-root'), homeCard: $('#emp-res') }, ctx));
    route();
    refreshData();
    setInterval(() => { if (state.view === 'inicio') state.emp.render(); }, 60000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - state.lastLoad > 60000) refreshData(true);
    });
  }

  function beforeUnload(e) {
    if (anyDirty()) { e.preventDefault(); e.returnValue = ''; }
  }

  async function refreshData(quiet) {
    if (EMP) {
      state.lastLoad = Date.now();
      if (state.reservas) state.reservas.refresh(true);
      // los premios de la ruleta son públicos: solo para pintar el dibujo de cada premio
      if (!state.premios) state.db.getRuleta().then((r) => { state.premios = (r && r.premios) || []; }).catch(() => {});
      return;
    }
    const desde = new Date(startOfDay().getTime() - 6 * DAY);
    const [r, t, g] = await Promise.allSettled([
      state.db.getRuleta(),
      state.db.listTiradas({ desde }),
      state.db.listGanadoras({ limit: 300 })
    ]);
    state.lastLoad = Date.now();
    if (r.status === 'fulfilled') state.ruleta.load(r.value);
    else state.ruleta.loadError(r.reason);
    // los códigos creados a mano (manual) no salen en ninguna lista ni estadística: solo al buscarlos en Códigos
    if (t.status === 'fulfilled') state.tiradas = t.value.filter((x) => !x.manual);
    if (g.status === 'fulfilled') state.ganadoras = g.value.filter((x) => !x.manual);
    const failed = [r, t, g].find((x) => x.status === 'rejected');
    if (failed && !quiet) handleError(failed.reason, () => refreshData());
    renderInicio();
    renderWins();
    if (state.blog) state.blog.refresh(quiet);
    if (state.reservas) state.reservas.refresh(true);
  }

  /* ------------------------------------------------------------------ */
  /* Navegación                                                          */
  /* ------------------------------------------------------------------ */
  const TITLES = EMP
    ? { inicio: 'Equipo', reservas: 'Reservas', codigos: 'Canjear códigos' }
    : { inicio: 'Inicio', reservas: 'Reservas', carta: 'Carta', ruleta: 'Ruleta', juegos: 'Juegos', codigos: 'Códigos', blog: 'Blog' };
  let currentHash = '';
  let ignoreHash = false;

  function initNav() {
    window.addEventListener('hashchange', async () => {
      if (ignoreHash) { ignoreHash = false; return; }
      const next = location.hash.replace(/^#/, '');
      const abierto = ['blog', 'carta'].find((v) => currentHash.startsWith(v + '/') && state[v]);
      if (abierto && next !== currentHash && state[abierto].isDirty()) {
        const r = await ask({
          title: abierto === 'blog' ? 'Tienes un post sin guardar' : 'Tienes un plato sin guardar',
          text: 'Si sales ahora, se pierden los cambios.',
          options: [{ value: '', label: 'Seguir editando', kind: 'ghost' }, { value: 'ok', label: 'Salir sin guardar', kind: 'danger' }]
        });
        if (r !== 'ok') { ignoreHash = true; location.hash = currentHash; return; }
        state[abierto].discard();
      }
      route();
    });
    $$('[data-action="logout"]').forEach((b) => b.addEventListener('click', logout));
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (state.view === 'ruleta' && state.ruleta) { e.preventDefault(); state.ruleta.save(); }
        else if (state.view === 'blog' && state.blog && state.blog.save) { e.preventDefault(); state.blog.save(); }
        else if (state.view === 'carta' && state.carta) { e.preventDefault(); state.carta.save(); }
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
    document.body.dataset.view = v;
    closeMenu();
    $$('.view').forEach((s) => { s.hidden = s.dataset.view !== v; });
    $$('[data-nav]').forEach((a) => {
      if (a.dataset.nav !== v) { a.removeAttribute('aria-current'); return; }
      a.setAttribute('aria-current', 'page');
      const barra = a.closest('.tabbar-6'); // en el móvil, la barra se desliza hasta la sección abierta
      if (barra) barra.scrollTo({ left: a.offsetLeft - (barra.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
    });
    $('#topbar-title').textContent = TITLES[v];
    document.title = `${TITLES[v]} · ${PANEL_NAME}`;
    if (EMP && state.emp) { if (v === 'inicio') state.emp.render(); else state.emp.remember(v); }
    if (v === 'inicio') renderInicio();
    if (v === 'codigos') renderWins();
    if (v === 'ruleta' && state.ruleta) state.ruleta.route();
    if (v === 'juegos' && state.juegos) state.juegos.route();
    if (v === 'carta' && state.carta) state.carta.route(rest.join('/'));
    if (v === 'reservas' && state.reservas) state.reservas.route(rest.join('/'));
    if (v === 'blog' && state.blog) state.blog.route(rest.join('/'));
    paintSavebarSpace();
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
  /* Tiradas al momento (sin indicadores en pantalla)                    */
  /* ------------------------------------------------------------------ */
  let retryLive = null;
  function onLiveStatus(s) {
    if (s === 'off' && !retryLive) {
      retryLive = setTimeout(() => { retryLive = null; startLive(); refreshData(true); }, 8000);
    }
  }
  function startLive() {
    if (state.stopLive) { try { state.stopLive(); } catch (e) { /* nada */ } }
    state.stopLive = state.db.onTirada(onTirada, onLiveStatus);
  }

  function upsertRow(list, row, prepend) {
    const i = list.findIndex((x) => x.id === row.id);
    if (i >= 0) list[i] = row; else if (prepend) list.unshift(row); else return false;
    return true;
  }

  function onTirada({ type, row }) {
    if (row.manual) {
      if (codeShown && codeShown.codigo === row.codigo) { codeShown = row; renderCodeResult(row); }
      return;
    }
    if (type === 'INSERT') {
      upsertRow(state.tiradas, row, true);
      if (row.gana) upsertRow(state.ganadoras, row, true);
      state.newIds.add(row.id);
      if (state.sound && !row.manual) chime(row.gana);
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
    const saved = state.ruleta && state.ruleta.saved();
    const premios = saved ? saved.premios : state.premios || [];
    const p = premios.find((x) => x.t === nombre);
    if (p) return p;
    return { t: nombre, emoji: gana ? '🎁' : '', c: gana ? '#ff9500' : '#3e1f1f', f: gana ? '#191a1c' : '#fbeee0', win: gana ? 1 : 0 };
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
    $('#feed').addEventListener('click', (e) => {
      const del = e.target.closest('[data-del]');
      if (del) { tapDelete(del); return; }
      const chip = e.target.closest('[data-code]');
      if (chip) { location.hash = 'codigos'; openCode(chip.dataset.code); }
    });
  }

  function renderInicio() {
    if (!state.started || EMP) return;
    const now = new Date();
    const h = now.getHours();
    const saludo = h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
    $('#h-inicio').textContent = `${saludo}, Quim`;
    $('#hoy-fecha').textContent = cap(DTF.long.format(now));

    const saved = state.ruleta && state.ruleta.saved();
    const st = $('#ruleta-state');
    st.hidden = !saved;
    if (saved) { st.className = 'state-dot ' + (saved.activa ? 'on' : 'off'); st.textContent = saved.activa ? 'encendida' : 'en pausa'; }

    const today = startOfDay().getTime();
    const yesterday = today - DAY;
    const ts = spins();
    const hoy = ts.filter((t) => new Date(t.created_at).getTime() >= today);
    const ayer = ts.filter((t) => { const x = new Date(t.created_at).getTime(); return x >= yesterday && x < today; });
    const ganadasHoy = hoy.filter((t) => t.gana).length;
    const all = new Map();
    state.ganadoras.concat(state.tiradas).forEach((t) => all.set(t.id, t));
    const canjHoy = Array.from(all.values()).filter((t) => t.canjeado_at && new Date(t.canjeado_at).getTime() >= today).length;
    const pendientes = winsList().filter((t) => !t.canjeado_at).length;

    const set = (k, v) => { const el = $(`[data-stat="${k}"]`); if (el && el.textContent !== String(v)) { el.textContent = v; bump(el); } };
    set('hoy', `${hoy.length} ${hoy.length === 1 ? 'tirada' : 'tiradas'} hoy`);
    $('[data-stat="hoy-sub"]').textContent = `Ayer: ${ayer.length}`;
    set('premios', ganadasHoy);
    set('canjeados', canjHoy);
    set('pendientes', pendientes);
    renderChart();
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
    days.forEach((x, i) => { if (i < 6) x.to = days[i + 1].from; });
    for (const t of spins()) {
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
        <span class="bar-day">${label}</span>
      </div>`;
    }).join('');
  }

  function renderFeed() {
    const el = $('#feed');
    const list = spins().slice(0, 8);
    if (!list.length) {
      el.innerHTML = `<li class="empty">${icon('wheel', 'i empty-ico')}<p><strong>Aún no ha girado nadie</strong>Cuando alguien gire la ruleta en la web, saldrá aquí.</p></li>`;
      return;
    }
    el.innerHTML = list.map((t) => {
      const isNew = state.newIds.has(t.id);
      const status = t.codigo ? (t.canjeado_at ? '<span class="pill pill-done">Canjeado</span>' : `<button type="button" class="code-chip" data-code="${esc(t.codigo)}" title="Comprobar este código">${esc(t.codigo)}</button>`) : '';
      return `<li class="feed-item${t.gana ? ' is-win' : ''}${isNew ? ' is-new' : ''}">
        ${prizeBadge(t.premio, t.gana)}
        <div class="feed-main"><strong>${esc(t.premio)}</strong><small>${esc(timeAgo(t.created_at))}<span class="feed-code">${t.codigo ? ` · ${esc(t.codigo)}${t.canjeado_at ? " (canjeado)" : ""}` : ""}</span></small></div>
        ${status}
        ${delBtn(t, 'Borrar esta tirada')}
      </li>`;
    }).join('');
    state.newIds.clear();
  }

  /* ------------------------------------------------------------------ */
  /* Códigos                                                             */
  /* ------------------------------------------------------------------ */
  let codeSeq = 0;
  let codeShown = null;
  let codeTimer = null;
  const CODE_HELP = 'Son 5 letras o números después de CUBE-.';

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
      help.textContent = /[IO01]/.test(v) ? 'Ojo: los códigos nunca llevan I, O, 0 ni 1. Revisa esa letra con el cliente.' : CODE_HELP;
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
    if (!$('#wins')) return;   // panel del equipo: sin lista de premios
    $$('#win-filter button').forEach((b) => {
      b.addEventListener('click', () => {
        state.filtro = b.dataset.f;
        state.winsShown = 40;
        $$('#win-filter button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        renderWins();
      });
    });
    $('#wins').addEventListener('click', (e) => {
      const del = e.target.closest('[data-del]');
      if (del) { tapDelete(del); return; }
      const more = e.target.closest('[data-act="more"]');
      if (more) { state.winsShown += 40; renderWins(); return; }
      const c = e.target.closest('[data-act="canjear-row"]');
      if (c) { canjear(c.dataset.code, c); return; }
      const chip = e.target.closest('[data-code]');
      if (chip) openCode(chip.dataset.code);
    });
  }

  if ($('#wins-clear')) $('#wins-clear').addEventListener('click', clearWins);

  /* ---------- borrar tiradas: doble toque en la papelera (sin ventana de confirmar) ---------- */
  // 1.er toque: la papelera se pone roja con "Otra vez" unos 2 s. 2.º toque: se borra (con "Deshacer").
  const ARM_MS = 2200;
  let armed = null;                // { id, timer }
  const isArmed = (id) => !!armed && armed.id === String(id);
  function paintArmed(id, on) {
    $$('.row-del').filter((b) => b.dataset.del === String(id)).forEach((b) => {
      b.classList.toggle('armed', on);
      b.setAttribute('aria-label', on ? 'Toca otra vez para borrar' : b.dataset.label);
    });
  }
  function disarm() {
    if (!armed) return;
    clearTimeout(armed.timer);
    const id = armed.id;
    armed = null;
    paintArmed(id, false);
  }
  function tapDelete(btn) {
    const id = btn.dataset.del;
    if (isArmed(id)) { disarm(); removeTirada(id); return; }
    disarm();
    armed = { id, timer: setTimeout(disarm, ARM_MS) };
    paintArmed(id, true);
  }
  const delBtn = (t, label) => `<button type="button" class="row-del${isArmed(t.id) ? ' armed' : ''}" data-del="${esc(t.id)}" data-label="${esc(label)}" aria-label="${esc(isArmed(t.id) ? 'Toca otra vez para borrar' : label)}" title="Borrar (dos toques)">${icon('trash')}<span class="del-hint" aria-hidden="true">Otra vez</span></button>`;

  const findTirada = (id) => state.tiradas.concat(state.ganadoras).find((t) => String(t.id) === String(id));
  const pendingDel = new Map();   // id → temporizador
  function dropTirada(id) {
    state.tiradas = state.tiradas.filter((t) => String(t.id) !== String(id));
    state.ganadoras = state.ganadoras.filter((t) => String(t.id) !== String(id));
  }
  async function commitDelete(id) {
    pendingDel.delete(String(id));
    try {
      await state.db.deleteTirada(id);
      hiddenIds.delete(id);
      dropTirada(id);
    } catch (e) {
      hiddenIds.delete(id);
      handleError(e);
    }
    renderInicio();
    renderWins();
  }
  function removeTirada(id) {
    const t = findTirada(id);
    if (!t) return;
    const key = String(t.id);
    hiddenIds.add(t.id);
    renderInicio();
    renderWins();
    // se borra de verdad al acabar el aviso, para poder deshacer
    pendingDel.set(key, { id: t.id, timer: setTimeout(() => commitDelete(t.id), 5200) });
    toast(t.codigo ? `Borrada: ${t.premio} · ${t.codigo}.` : 'Tirada borrada.', {
      type: 'info', action: 'Deshacer', duration: 5000,
      onAction: () => {
        const p = pendingDel.get(key);
        if (p) { clearTimeout(p.timer); pendingDel.delete(key); }
        hiddenIds.delete(t.id);
        renderInicio();
        renderWins();
      }
    });
  }
  // si se cierra la página con borrados pendientes, se hacen ya
  window.addEventListener('pagehide', () => {
    pendingDel.forEach((p) => { clearTimeout(p.timer); try { state.db.deleteTirada(p.id); } catch (e) { /* nada */ } });
    pendingDel.clear();
  });

  async function clearWins() {
    const all = winsList();
    const list = state.filtro === 'pendientes' ? all.filter((t) => !t.canjeado_at) : state.filtro === 'canjeados' ? all.filter((t) => t.canjeado_at) : all;
    if (!list.length) { toast('No hay nada que borrar en esta lista.', { type: 'info' }); return; }
    const nombre = state.filtro === 'pendientes' ? 'sin canjear' : state.filtro === 'canjeados' ? 'canjeados' : '';
    // borrar muchos de golpe no se puede deshacer: una sola confirmación
    const r1 = await ask({
      title: `¿Borrar los ${list.length} premios ${nombre} de la lista?`.replace('  ', ' '),
      text: 'Se borran de la base de datos y sus códigos dejan de valer. No se puede deshacer.',
      options: [{ value: '', label: 'No', kind: 'ghost' }, { value: 'ok', label: 'Borrar para siempre', kind: 'danger' }]
    });
    if (r1 !== 'ok') return;
    const ids = list.map((t) => t.id);
    try {
      await state.db.deleteTiradas(ids);
      ids.forEach((id) => dropTirada(id));
      toast(`Borrados ${ids.length} premios.`);
    } catch (e) { handleError(e); }
    renderInicio();
    renderWins();
  }

  function openCode(codigo) {
    const input = $('#code-input');
    input.value = cleanCode(codigo);
    $('#code-help').classList.remove('warn');
    $('#code-help').textContent = CODE_HELP;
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
        out.innerHTML = `<div class="code-msg bad">${icon('x')}<div><strong>No existe ${esc(codigo)}</strong><p>Revisa que esté bien escrito. Los códigos salen de la ruleta y del puesto de los juegos.</p></div></div>`;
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
    const cad = !done && !!row.caducado;
    out.innerHTML = `<div class="ticket ${done || cad ? 'is-done' : 'is-valid'}${justNow ? ' just' : ''}" style="--c:${esc(p.c)};--f:${esc(p.f)}">
      <div class="ticket-prize">
        <span class="ticket-emoji" aria-hidden="true">${p.emoji ? esc(p.emoji) : icon('gift')}</span>
        <div>
          <p class="ticket-code">${esc(row.codigo)}</p>
          <h3>${esc(row.premio)}</h3>
          <p class="ticket-when">${row.origen === 'juegos' ? 'Canjeado con puntos de los juegos' : row.manual ? 'Creado' : 'Ganado'} el ${esc(fullDate(row.created_at))}</p>
        </div>
      </div>
      <div class="ticket-state">
        ${done
          ? `<p class="pill pill-done big">${icon('check')}Ya canjeado</p><p class="ticket-note">Se canjeó el ${esc(fullDate(row.canjeado_at))}. No lo entregues otra vez.</p>
             <div class="ticket-actions"><button type="button" class="btn btn-ghost btn-sm" data-act="descanjear">Deshacer canje</button><button type="button" class="btn btn-soft" data-act="otro">Comprobar otro</button></div>`
          : cad ? `<p class="pill pill-done big">${icon('clock')}Caducado</p><p class="ticket-note">Se podía recoger hasta el ${esc(fullDate(row.caduca))}.</p>
             <div class="ticket-actions"><button type="button" class="btn btn-soft" data-act="otro">Comprobar otro</button></div>`
          : `<p class="pill pill-ok big">${icon('spark')}Válido · sin canjear</p>
             <button type="button" class="btn btn-primary btn-xl btn-block${EMP ? ' btn-canjear' : ''}" data-act="canjear">${icon('check')}${EMP ? 'Canjear' : 'Entregar el premio'}</button>`}
      </div>
    </div>`;
  }

  async function canjear(codigo, btn) {
    if (btn) { btn.disabled = true; btn.classList.add('loading'); }
    try {
      const r = await state.db.canjear(codigo);
      if (r.estado === 'no') { toast(`No existe ${codigo}.`, { type: 'error' }); return; }
      if (!EMP && r.row && !r.row.manual) { upsertRow(state.tiradas, r.row, false); upsertRow(state.ganadoras, r.row, true); }
      if (r.estado === 'ya') toast(r.row && r.row.caducado ? 'Ese código ha caducado.' : 'Ese código ya estaba canjeado.', { type: 'error' });
      else toast(`${EMP ? 'Canjeado' : 'Entregado'}: ${r.row.premio}.`, { action: 'Deshacer', onAction: () => descanjear(codigo) });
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
      if (!EMP && row && !row.manual) { upsertRow(state.tiradas, row, false); upsertRow(state.ganadoras, row, true); }
      if (codeShown && codeShown.codigo === codigo && row) { codeShown = row; renderCodeResult(row); }
      toast('Canje deshecho: el código vuelve a estar sin canjear.', { type: 'info' });
      renderWins();
      renderInicio();
    } catch (e) {
      handleError(e, () => descanjear(codigo));
    }
  }

  function renderWins() {
    if (!state.started || EMP) return;
    const all = winsList();
    const pend = all.filter((t) => !t.canjeado_at);
    const done = all.filter((t) => t.canjeado_at);
    const counts = { todos: all.length, pendientes: pend.length, canjeados: done.length };
    $$('#win-filter button').forEach((b) => { $('b', b).textContent = counts[b.dataset.f]; });
    const list = state.filtro === 'pendientes' ? pend : state.filtro === 'canjeados' ? done : all;
    const el = $('#wins');
    if (!list.length) {
      const msg = state.filtro === 'pendientes' ? 'No hay premios pendientes. Todo entregado.' : state.filtro === 'canjeados' ? 'Todavía no se ha entregado ningún premio.' : 'Todavía no ha tocado ningún premio. Cuando alguien gane, saldrá aquí.';
      el.innerHTML = `<li class="empty">${icon('ticket', 'i empty-ico')}<p>${msg}</p></li>`;
      return;
    }
    el.innerHTML = list.slice(0, state.winsShown).map((t) => `<li class="win-row${t.canjeado_at ? ' done' : ''}">
        ${prizeBadge(t.premio, true)}
        <div class="win-main"><strong>${esc(t.premio)}</strong><small>${esc(timeAgo(t.created_at))}</small></div>
        <button type="button" class="code-chip" data-code="${esc(t.codigo || '')}" title="Ver este código">${esc(t.codigo || 'sin código')}</button>
        ${t.canjeado_at
          ? `<span class="pill pill-done" title="${esc(fullDate(t.canjeado_at))}">${icon('check')}Canjeado</span>`
          : `<button type="button" class="btn btn-soft btn-sm" data-act="canjear-row" data-code="${esc(t.codigo)}">Entregar</button>`}
        ${delBtn(t, `Borrar ${t.premio} ${t.codigo || ''}`.trim())}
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
