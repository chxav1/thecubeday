/*
 * Panel de Quim · Ruleta (premios, vista previa y "Generar código").
 * admin.js la arranca con window.PanelRuleta(ctx) y usa load(row), loadError(e), saved(), isDirty(), save() y route().
 *
 * Los datos se guardan igual que siempre (fila ruleta id=1):
 *   { activa, dias, mensaje_pausa, premios: [{ t, emoji, win, c, f, w }] }
 * "w" es un peso: lo que sale cada premio es w / suma de todos los w (la web y girar() lo calculan así).
 * En pantalla se enseña en palabras ("Sale mucho", "A veces"...) y el % exacto queda en "Opciones avanzadas".
 */
(function () {
  'use strict';

  const MIN_SEG = 2;
  const MAX_SEG = 12;
  const LEVELS = [
    { k: 5, label: 'Sale mucho', pct: 25, min: 18 },
    { k: 4, label: 'A menudo', pct: 12, min: 9.5 },
    { k: 3, label: 'A veces', pct: 7, min: 5 },
    { k: 2, label: 'Poco', pct: 3.5, min: 2.2 },
    { k: 1, label: 'Casi nunca', pct: 1.5, min: 0.001 }
  ];
  const MAX_PCT = 95;
  // Colores de casilla ya combinados (fondo + letras), con los de la marca primero
  const PAIRS = [
    ['#ff9500', '#191a1c', 'Naranja'], ['#e21b1b', '#fbeee0', 'Rojo'], ['#ffcf00', '#3e1f1f', 'Oro'],
    ['#603b2a', '#fbeee0', 'Cacao'], ['#3e1f1f', '#ff9500', 'Cacao oscuro'], ['#fbeee0', '#603b2a', 'Crema'],
    ['#e5c6a5', '#191a1c', 'Arena'], ['#191a1c', '#e5c6a5', 'Noche'], ['#0b5f7a', '#fbeee0', 'Azul']
  ];

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const round2 = (n) => Math.round(n * 100) / 100;
  const W = (p) => Math.max(0, +p.w || 0);

  // palabra según el % con el que sale (0 = nunca)
  // se compara con el % que se ve (redondeado), para que palabra y número cuadren
  const levelOfPct = (x) => { const v = x >= 1 ? Math.round(x) : x; return LEVELS.find((L) => v >= L.min) || null; };
  const fmtPct = (x) => {
    if (!(x > 0)) return '0%';
    if (x < 1) return (Math.round(x * 10) / 10).toLocaleString('es-ES') + '%';
    return Math.round(x) + '%';
  };

  /* ---------- colores ---------- */
  function hexToRgb(h) {
    let s = String(h || '').replace('#', '');
    if (s.length === 3) s = s.split('').map((c) => c + c).join('');
    const n = parseInt(s.slice(0, 6), 16);
    if (!/^[0-9a-f]{6}/i.test(s)) return [0, 0, 0];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const toHex = (rgb) => '#' + rgb.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const mix = (h, t, a) => { const x = hexToRgb(h); const y = hexToRgb(t); return toHex(x.map((v, i) => v + (y[i] - v) * a)); };
  function luminance(h) {
    const [r, g, b] = hexToRgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  /* ================================================================== */
  /* Dibujo de la ruleta (mismo estilo que la de la web)                 */
  /* ================================================================== */
  const C = 260;          // centro
  const R = 212;          // radio de las casillas
  const polar = (deg, r) => { const a = (deg * Math.PI) / 180; return [C + r * Math.sin(a), C - r * Math.cos(a)]; };
  const f1 = (n) => n.toFixed(1);

  function splitLines(text) {
    const t = String(text || '').trim();
    if (t.length <= 11 || !t.includes(' ')) return [t];
    const mid = t.length / 2;
    let best = -1;
    for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    return [t.slice(0, best), t.slice(best + 1)];
  }

  function wheelFrame() {
    const NB = 24;
    let bulbs = '';
    for (let i = 0; i < NB; i++) {
      const [x, y] = polar((i * 360) / NB, 237);
      bulbs += `<g style="--i:${i}"><circle cx="${f1(x)}" cy="${f1(y)}" r="5.6" class="bulb-base"/><circle cx="${f1(x)}" cy="${f1(y)}" r="5.6" class="bulb"/></g>`;
    }
    return `
      <defs>
        <linearGradient id="wg-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff4c2"/><stop offset=".22" stop-color="#ffcf00"/><stop offset=".45" stop-color="#a86a00"/>
          <stop offset=".62" stop-color="#ffe066"/><stop offset=".8" stop-color="#c98a00"/><stop offset="1" stop-color="#7a4700"/>
        </linearGradient>
        <radialGradient id="wg-gloss" cx=".32" cy=".22" r=".75">
          <stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".38" stop-color="#fff" stop-opacity=".06"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="wg-vig" cx=".5" cy=".5" r=".5">
          <stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/>
        </radialGradient>
        <radialGradient id="wg-hub" cx=".4" cy=".35" r=".7">
          <stop offset="0" stop-color="#fffaf0"/><stop offset=".7" stop-color="#fbeee0"/><stop offset="1" stop-color="#e5c6a5"/>
        </radialGradient>
        <radialGradient id="wg-peg" cx=".35" cy=".3" r=".8">
          <stop offset="0" stop-color="#fffbe6"/><stop offset=".45" stop-color="#ffcf00"/><stop offset="1" stop-color="#8a5200"/>
        </radialGradient>
        <clipPath id="wg-hubclip"><circle cx="${C}" cy="${C}" r="34"/></clipPath>
        <filter id="wg-drop" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#2a1208" flood-opacity=".45"/></filter>
      </defs>
      <circle cx="${C}" cy="${C}" r="258" fill="url(#wg-gold)"/>
      <circle cx="${C}" cy="${C}" r="249" fill="#2a1410"/>
      <circle cx="${C}" cy="${C}" r="249" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/>
      <g class="bulbs">${bulbs}</g>
      <circle cx="${C}" cy="${C}" r="${R + 12}" fill="url(#wg-gold)"/>
      <g id="wheel-rot" class="wheel-rot"></g>
      <circle cx="${C}" cy="${C}" r="${R}" fill="url(#wg-vig)" pointer-events="none"/>
      <circle cx="${C}" cy="${C}" r="${R}" fill="url(#wg-gloss)" pointer-events="none"/>
      <path id="wheel-win" d="" fill="#fff6d6" opacity="0" pointer-events="none"/>
      <circle cx="${C}" cy="${C}" r="46" fill="url(#wg-gold)" filter="url(#wg-drop)"/>
      <circle cx="${C}" cy="${C}" r="39" fill="url(#wg-hub)"/>
      <image href="/img/logo-alma-emblema.webp" x="${C - 34}" y="${C - 34}" width="68" height="68" clip-path="url(#wg-hubclip)" preserveAspectRatio="xMidYMid slice"/>
      <g class="w-pointer" id="wheel-pointer" filter="url(#wg-drop)">
        <path d="M${C} 74 L${C - 19} 26 A22 22 0 1 1 ${C + 19} 26 Z" fill="#e21b1b" stroke="url(#wg-gold)" stroke-width="5" stroke-linejoin="round"/>
        <circle cx="${C}" cy="22" r="8" fill="url(#wg-peg)"/>
        <path d="M${C - 9} 34 L${C} 58" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g class="w-burst" id="wheel-burst" aria-hidden="true"></g>`;
  }

  function wheelSegments(ps) {
    const n = ps.length;
    const seg = 360 / n;
    let defs = '<defs>';
    let out = '';
    ps.forEach((p, i) => {
      defs += `<radialGradient id="sg${i}" gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${R}">
        <stop offset="0" stop-color="${mix(p.c, '#ffffff', 0.26)}"/><stop offset=".55" stop-color="${p.c}"/><stop offset="1" stop-color="${mix(p.c, '#000000', 0.3)}"/></radialGradient>`;
      const [x0, y0] = polar(i * seg, R);
      const [x1, y1] = polar((i + 1) * seg, R);
      out += `<path d="M${C} ${C} L${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z" fill="url(#sg${i})"/>`;
    });
    defs += '</defs>';
    out += `<circle cx="${C}" cy="${C}" r="${R - 10}" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.5"/>`;
    ps.forEach((p, i) => {
      const [x, y] = polar(i * seg, R);
      const [xi, yi] = polar(i * seg, 54);
      out += `<line x1="${f1(xi)}" y1="${f1(yi)}" x2="${f1(x)}" y2="${f1(y)}" stroke="url(#wg-gold)" stroke-width="3.2"/>`;
    });
    // textos: mismo tamaño en todas las casillas (el que quepa en la más justa)
    const emojiSize = clamp(Math.round(((2 * Math.PI * R * 0.86) / n) * 0.36), 18, 34);
    const inner = 74;          // el texto empieza fuera del botón central
    const anyEmoji = ps.some((p) => p.emoji);
    const outer = anyEmoji ? R * 0.86 - emojiSize * 0.6 - 4 : R - 16;
    const rc = (inner + outer) / 2;
    const layout = ps.map((p) => {
      const lines = splitLines(p.t || '…');
      const longest = Math.max(...lines.map((l) => l.length), 1);
      const width = ((2 * Math.PI * rc) / n) * 0.78;
      return { lines, fs: Math.min((outer - inner) / (longest * 0.64), width / (lines.length * 1.15), 22) };
    });
    const fs = clamp(Math.min(...layout.map((x) => x.fs)), 9, 22);
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    ps.forEach((p, i) => {
      const mid = (i + 0.5) * seg;
      const lines = layout[i].lines;
      const lh = fs * 1.1;
      const halo = luminance(p.f) > luminance(p.c) ? mix(p.c, '#000000', 0.35) : mix(p.c, '#ffffff', 0.35);
      const tspans = lines.map((l, k) => `<tspan x="0" y="${((k - (lines.length - 1) / 2) * lh).toFixed(1)}">${esc(l)}</tspan>`).join('');
      out += `<g transform="rotate(${mid.toFixed(3)} ${C} ${C})">`;
      if (p.emoji) out += `<text x="${C}" y="${(C - R * 0.86).toFixed(1)}" font-size="${emojiSize}" text-anchor="middle" dominant-baseline="central" class="w-emoji">${esc(p.emoji)}</text>`;
      out += `<text transform="translate(${C} ${(C - rc).toFixed(1)}) rotate(-90)" font-size="${fs.toFixed(1)}" fill="${p.f}" stroke="${halo}" stroke-opacity=".55" stroke-width="2.6" paint-order="stroke" text-anchor="middle" dominant-baseline="central" class="w-text">${tspans}</text>`;
      out += '</g>';
    });
    out += `<circle cx="${C}" cy="${C}" r="${R + 3}" fill="none" stroke="url(#wg-gold)" stroke-width="7"/>`;
    ps.forEach((p, i) => {
      const [x, y] = polar(i * seg, R + 3);
      out += `<circle cx="${f1(x)}" cy="${f1(y)}" r="5.2" fill="url(#wg-peg)" stroke="#6b3d00" stroke-width="1"/>`;
    });
    out += `<circle cx="${C}" cy="${C}" r="51" fill="none" stroke="url(#wg-gold)" stroke-width="5"/>`;
    return defs + out;
  }

  /* ================================================================== */
  function PanelRuleta(ctx) {
    const { db, root, toast, ask, esc, icon, timeAgo, handleError, sheet, menu, savebar, pickEmoji, reducedMotion, setNavDot } = ctx;
    const $ = (s, r = root) => r.querySelector(s);
    const $$ = (s, r = root) => Array.from(r.querySelectorAll(s));

    let saved = null;      // tal cual está en la base de datos (con claves _k)
    let draft = null;      // lo que se está editando
    let loadErr = null;
    let keySeq = 1;
    let built = false;
    let reorder = false;
    let editing = null;    // { k, isNew, sheet }
    let saving = false;
    let rot = 0;
    let spinning = false;

    const withKeys = (r) => { const c = clone(r); c.premios = (c.premios || []).map((p) => Object.assign({ _k: 'p' + keySeq++ }, p)); return c; };
    const strip = (r) => ({
      activa: !!r.activa,
      dias: clamp(parseInt(r.dias, 10) || 0, 0, 60),
      mensaje_pausa: String(r.mensaje_pausa || '').trim(),
      premios: r.premios.map((p) => ({ t: String(p.t || '').trim(), emoji: p.emoji || '', win: p.win ? 1 : 0, c: p.c, f: p.f, w: round2(W(p)) }))
    });
    const isDirty = () => !!(saved && draft) && JSON.stringify(strip(draft)) !== JSON.stringify(strip(saved));
    const total = () => draft.premios.reduce((s, p) => s + W(p), 0);
    const pctOf = (p) => { const t = total(); return t > 0 ? (W(p) / t) * 100 : 0; };
    const find = (k) => draft.premios.find((p) => p._k === k);
    function setPct(p, x) {
      x = clamp(x, 0, MAX_PCT);
      const others = total() - (draft.premios.includes(p) ? W(p) : 0);
      p.w = round2(others > 0 ? (x / (100 - x)) * others : x);
    }

    const bar = savebar({ view: 'ruleta', onSave: () => save(), onUndo: () => undo() });

    /* ---------- carga ---------- */
    function load(row) {
      loadErr = null;
      const keep = isDirty();
      saved = withKeys(row);
      if (!keep) { draft = withKeys(row); render(); } else updateDirty();
    }
    function loadError(e) {
      if (saved) return;
      loadErr = e;
      render();
    }

    /* ---------- pantalla ---------- */
    function build() {
      built = true;
      root.innerHTML = `
        <header class="view-head">
          <div><h1 id="h-ruleta">Ruleta</h1><p class="lead">Lo que ven los clientes en la web. Toca un premio para cambiarlo.</p></div>
        </header>
        <div class="rul-grid">
          <div class="rul-left">
            <article class="card wheel-card">
              <div class="wheel-stage" id="wheel-stage">
                <svg class="wheel" id="wheel" viewBox="0 0 520 520" role="img" aria-label="Vista previa de la ruleta">${wheelFrame()}</svg>
              </div>
              <button class="btn btn-gold btn-lg" type="button" id="spin-btn">${icon('play')}Probar la ruleta</button>
              <p class="spin-result" id="spin-result" aria-live="polite">Es solo una prueba: no cuenta como tirada.</p>
            </article>
          </div>
          <div class="rul-right">
            <article class="card onoff">
              <label class="onoff-row" for="r-activa">
                <span class="onoff-ico" aria-hidden="true"></span>
                <span class="onoff-txt"><strong id="r-activa-title"></strong><small id="r-activa-help"></small></span>
                <input type="checkbox" role="switch" class="switch switch-lg" id="r-activa">
              </label>
              <div class="setting setting-pausa" id="r-pausa-box">
                <label class="setting-title" for="r-pausa">Mensaje que ven los clientes mientras está en pausa</label>
                <textarea id="r-pausa" class="input" rows="2" maxlength="160" placeholder="Volvemos pronto con premios nuevos."></textarea>
              </div>
              <div class="setting">
                <div><span class="setting-title" id="r-dias-label">¿Cada cuánto puede tirar un cliente?</span>
                <p class="setting-help" id="r-dias-help"></p></div>
                <div class="stepper" role="group" aria-labelledby="r-dias-label">
                  <button type="button" class="step" data-step="-1" aria-label="Un día menos">−</button>
                  <input type="number" id="r-dias" min="0" max="60" inputmode="numeric" aria-labelledby="r-dias-label" aria-describedby="r-dias-help">
                  <button type="button" class="step" data-step="1" aria-label="Un día más">+</button>
                </div>
              </div>
            </article>

            <article class="card prizes-card">
              <header class="card-head">
                <h2>Premios <span class="count" id="prize-count"></span></h2>
                <button class="btn btn-ghost btn-sm" type="button" id="reorder-btn" aria-pressed="false">${icon('menu-order')}<span>Ordenar</span></button>
              </header>
              <p class="odds" id="odds"></p>
              <ol class="plist" id="plist"></ol>
              <button class="add-big" type="button" id="prize-add">${icon('plus')}<span>Añadir premio</span></button>
            </article>
          </div>
        </div>`;
      const g = $('#wheel-rot');
      g.style.transformOrigin = `${C}px ${C}px`;
      g.style.transformBox = 'view-box';
      g.style.transform = `rotate(${rot}deg)`;
      const ptr = $('#wheel-pointer');
      ptr.style.transformOrigin = `${C}px 24px`;
      ptr.style.transformBox = 'view-box';

      $('#spin-btn').addEventListener('click', spin);
      const activa = $('#r-activa');
      activa.addEventListener('change', () => { draft.activa = activa.checked; paintSettings(); renderWheel(); updateDirty(); });
      const dias = $('#r-dias');
      dias.addEventListener('input', () => {
        if (dias.value === '') return;
        draft.dias = clamp(parseInt(dias.value, 10) || 0, 0, 60);
        paintSettings(false);
        updateDirty();
      });
      dias.addEventListener('blur', () => { dias.value = draft.dias; });
      $$('.stepper .step').forEach((b) => b.addEventListener('click', () => {
        draft.dias = clamp((parseInt(draft.dias, 10) || 0) + +b.dataset.step, 0, 60);
        paintSettings();
        updateDirty();
      }));
      $('#r-pausa').addEventListener('input', (e) => { draft.mensaje_pausa = e.target.value; renderWheel(); updateDirty(); });
      $('#prize-add').addEventListener('click', addPrize);
      $('#reorder-btn').addEventListener('click', () => {
        reorder = !reorder;
        $('#reorder-btn').setAttribute('aria-pressed', String(reorder));
        $('#reorder-btn span').textContent = reorder ? 'Hecho' : 'Ordenar';
        renderList();
      });
      $('#plist').addEventListener('click', onListClick);
      $('#plist').addEventListener('input', (e) => {
        const r = e.target.closest('input[type=range]');
        if (!r) return;
        const p = find(r.dataset.k);
        if (!p) return;
        setPct(p, +r.value);
        paintShares(r);
        updateDirty();
      });
    }

    function render() {
      if (!draft) {
        built = false;
        root.innerHTML = loadErr
          ? `<div class="card empty-card">${icon('alert', 'i empty-ico')}<h2>No hemos podido cargar la ruleta</h2><p>Revisa la conexión y vuelve a intentarlo.</p><button class="btn btn-primary" type="button" data-retry>Reintentar</button></div>`
          : '<div class="card empty-card"><div class="loader" aria-label="Cargando"></div></div>';
        const b = root.querySelector('[data-retry]');
        if (b) b.addEventListener('click', () => { loadErr = null; render(); ctx.reload(); });
        return;
      }
      if (!built) build();
      paintSettings();
      renderList();
      renderWheel();
      updateDirty();
    }

    function paintSettings(setDias = true) {
      const d = draft;
      $('#r-activa').checked = !!d.activa;
      $('.onoff').classList.toggle('is-off', !d.activa);
      $('#r-activa-title').textContent = d.activa ? 'Ruleta encendida' : 'Ruleta en pausa';
      $('#r-activa-help').textContent = d.activa ? 'Los clientes pueden girarla en la web.' : 'En la web sale tu mensaje en vez de la ruleta.';
      if (setDias) $('#r-dias').value = d.dias;
      const n = +d.dias;
      $('#r-dias-help').textContent = n === 0 ? 'Sin límite: siempre que quieran.' : n === 1 ? 'Una vez al día.' : `Una vez cada ${n} días.`;
      $('#r-pausa-box').hidden = !!d.activa;
      if (document.activeElement !== $('#r-pausa')) $('#r-pausa').value = d.mensaje_pausa || '';
    }

    function meter(L) {
      const k = L ? L.k : 0;
      return `<span class="meter m${k}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>`;
    }
    const likeLabel = (x) => { const L = levelOfPct(x); return `${L ? L.label : 'Nunca sale'} · ${fmtPct(x)}`; };

    function renderList() {
      const ps = draft.premios;
      const n = ps.length;
      $('#prize-count').textContent = `(${n})`;
      $('#plist').classList.toggle('reordering', reorder);
      $('#plist').innerHTML = ps.map((p, i) => {
        const pct = pctOf(p);
        const chip = `<span class="pchip" style="--c:${esc(p.c)};--f:${esc(p.f)}">${p.emoji ? `<span class="emo">${esc(p.emoji)}</span>` : icon(p.win ? 'gift' : 'none')}</span>`;
        const side = reorder
          ? `<span class="porder"><button type="button" class="icon-btn" data-act="up" ${i === 0 ? 'disabled' : ''} aria-label="Subir ${esc(p.t)}">${icon('up')}</button><button type="button" class="icon-btn" data-act="down" ${i === n - 1 ? 'disabled' : ''} aria-label="Bajar ${esc(p.t)}">${icon('down')}</button></span>`
          : `<button type="button" class="pmore" data-act="more" aria-haspopup="menu" aria-expanded="false" aria-label="Más opciones de ${esc(p.t)}">${icon('dots')}</button>`;
        return `<li class="pcard${p.win ? '' : ' is-blank'}${pct > 0 ? '' : ' is-never'}" data-k="${p._k}">
          <div class="ptop">
            <button type="button" class="pmain" data-act="edit" aria-label="Cambiar ${esc(p.t || 'premio sin nombre')}">
              ${chip}
              <span class="pinfo"><strong>${esc(p.t || 'Sin nombre')}</strong>${p.win || /sin premio/i.test(p.t) ? '' : '<em>sin premio</em>'}</span>
            </button>
            ${side}
          </div>
          <div class="pslide">
            <input type="range" min="0" max="${MAX_PCT}" step="1" value="${Math.round(pct)}" data-k="${p._k}" aria-label="Cuánto sale ${esc(p.t)}" aria-valuetext="${likeLabel(pct)}" style="--v:${(pct / MAX_PCT) * 100}%">
            <output class="plike">${meter(levelOfPct(pct))}<span>${likeLabel(pct)}</span></output>
          </div>
        </li>`;
      }).join('');
      const add = $('#prize-add');
      add.disabled = n >= MAX_SEG;
      add.querySelector('span').textContent = n >= MAX_SEG ? `Máximo ${MAX_SEG} premios` : 'Añadir premio';
      paintOdds();
    }

    function paintOdds() {
      const ps = draft.premios;
      const t = total();
      const winW = ps.reduce((s, p) => s + (p.win ? W(p) : 0), 0);
      $('#odds').innerHTML = t > 0
        ? `De cada 10 personas que giran, unas <strong>${Math.round((winW / t) * 10)}</strong> se llevan premio.`
        : 'Ahora mismo no puede salir nada: sube algún premio.';
    }

    // al mover un deslizador se actualizan los % de todos sin redibujar la lista
    function paintShares(except) {
      $$('#plist .pcard').forEach((li) => {
        const p = find(li.dataset.k);
        if (!p) return;
        const pct = pctOf(p);
        const r = $('input[type=range]', li);
        if (r !== except) r.value = Math.round(pct);
        r.style.setProperty('--v', `${(pct / MAX_PCT) * 100}%`);
        r.setAttribute('aria-valuetext', likeLabel(pct));
        $('.plike', li).innerHTML = `${meter(levelOfPct(pct))}<span>${likeLabel(pct)}</span>`;
        li.classList.toggle('is-never', !(pct > 0));
      });
      paintOdds();
    }

    function renderWheel() {
      const g = $('#wheel-rot');
      if (!g) return;
      g.innerHTML = wheelSegments(draft.premios);
      const stage = $('#wheel-stage');
      stage.classList.toggle('paused', !draft.activa);
      let tag = $('.pause-tag', stage);
      if (!draft.activa) {
        if (!tag) { tag = document.createElement('p'); tag.className = 'pause-tag'; stage.appendChild(tag); }
        tag.innerHTML = `<strong>En pausa</strong>${esc(draft.mensaje_pausa || 'Volvemos pronto con premios nuevos.')}`;
      } else if (tag) tag.remove();
    }

    function updateDirty() {
      const dirty = isDirty();
      bar.update({ dirty, saving, saveLabel: 'Guardar', text: 'Cambios sin guardar' });
      setNavDot('ruleta', dirty);
    }

    /* ---------- lista ---------- */
    function onListClick(e) {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const li = b.closest('.pcard');
      const p = find(li.dataset.k);
      if (!p) return;
      const i = draft.premios.indexOf(p);
      const act = b.dataset.act;
      if (act === 'edit') openEditor(p._k);
      else if (act === 'up' || act === 'down') {
        move(i, act === 'up' ? i - 1 : i + 1);
        const nb = $(`[data-k="${p._k}"] [data-act="${act}"]`);
        (nb && !nb.disabled ? nb : $(`[data-k="${p._k}"] .pmain`)).focus();
      } else if (act === 'more') {
        const items = [];
        if (p.win) items.push({ label: 'Generar código', icon: 'ticket', run: () => generar(p) });
        items.push({ label: 'Cambiar nombre, dibujo y color', icon: 'pen', run: () => openEditor(p._k) });
        items.push({ label: 'Eliminar premio', icon: 'trash', danger: true, run: () => confirmRemove(p) });
        menu(b, items);
      }
    }

    function move(i, to) {
      const ps = draft.premios;
      if (to < 0 || to >= ps.length) return;
      const [p] = ps.splice(i, 1);
      ps.splice(to, 0, p);
      renderList();
      renderWheel();
      updateDirty();
    }

    function addPrize() {
      const ps = draft.premios;
      if (ps.length >= MAX_SEG) { toast(`Máximo ${MAX_SEG} premios: si no, no se leen en la ruleta.`, { type: 'error' }); return; }
      const used = ps.map((p) => String(p.c).toLowerCase());
      const pair = PAIRS.find((x) => !used.includes(x[0])) || PAIRS[ps.length % PAIRS.length];
      const p = { _k: 'p' + keySeq++, t: '', emoji: '🎁', win: 1, c: pair[0], f: pair[1], w: 0 };
      setPct(p, LEVELS[2].pct);
      ps.push(p);
      renderList();
      renderWheel();
      updateDirty();
      openEditor(p._k, true);
    }

    /* ---------- editor de un premio (hoja) ---------- */
    function openEditor(k, isNew) {
      const p = find(k);
      if (!p) return;
      const s = sheet({
        title: isNew ? 'Premio nuevo' : 'Cambiar premio',
        size: 'md',
        body: `<div class="pe">
          <div class="pe-top">
            <button type="button" class="pe-emoji" data-pe="emoji" aria-label="Cambiar el dibujo"><span class="pe-chip"></span><small>Cambiar dibujo</small></button>
            <div class="field">
              <label for="pe-name">Nombre del premio</label>
              <input id="pe-name" class="input input-lg" maxlength="40" autocomplete="off" placeholder="Por ejemplo: Tequeños gratis">
            </div>
          </div>
          <fieldset class="pe-block"><legend>¿Qué le toca al cliente?</legend>
            <div class="choice2">
              <button type="button" data-pe-win="1">${icon('gift')}<span><strong>Un premio</strong><small>Recibe un código para canjearlo</small></span></button>
              <button type="button" data-pe-win="0">${icon('none')}<span><strong>Nada</strong><small>Casillas como «Sin premio»</small></span></button>
            </div>
          </fieldset>
          <fieldset class="pe-block"><legend>¿Cuánto sale?</legend>
            <div class="levels" id="pe-levels">${LEVELS.map((L) => `<button type="button" data-pe-level="${L.k}">${meter(L)}<span>${L.label}</span><small>${fmtPct(L.pct)}</small></button>`).join('')}</div>
            <p class="hint" id="pe-never" hidden>Ahora mismo <strong>nunca sale</strong>, aunque se vea en la ruleta.</p>
          </fieldset>
          <fieldset class="pe-block"><legend>Color de la casilla</legend>
            <div class="pairs" id="pe-pairs">${PAIRS.map(([c, f, n]) => `<button type="button" class="pair" data-pe-pair="${c}|${f}" style="--c:${c};--f:${f}" aria-label="${n}" title="${n}">Aa</button>`).join('')}</div>
          </fieldset>
          <details class="adv">
            <summary>Opciones avanzadas</summary>
            <div class="adv-in">
              <div class="field">
                <label for="pe-pct">Porcentaje exacto</label>
                <div class="pct-row"><input id="pe-pct" class="input" type="number" min="0" max="95" step="0.5" inputmode="decimal"><span>%</span></div>
                <p class="hint">De cada 100 tiradas, cuántas veces sale este premio. Los demás se ajustan solos.</p>
              </div>
              <div class="field">
                <span class="label">Otros colores</span>
                <div class="colors-own">
                  <label><input type="color" data-pe-color="c"> Fondo</label>
                  <label><input type="color" data-pe-color="f"> Letras</label>
                </div>
                <p class="contrast-warn" id="pe-contrast" hidden>${icon('alert')}Poco contraste: en la ruleta costará leerlo.</p>
              </div>
              <div class="field">
                <span class="label">Posición en la ruleta</span>
                <div class="btn-row">
                  <button type="button" class="btn btn-soft btn-sm" data-pe="up">${icon('up')}Antes</button>
                  <button type="button" class="btn btn-soft btn-sm" data-pe="down">${icon('down')}Después</button>
                  <button type="button" class="btn btn-soft btn-sm" data-pe="dup">${icon('copy')}Duplicar</button>
                </div>
              </div>
            </div>
          </details>
        </div>`,
        foot: `<button type="button" class="btn btn-ghost btn-danger-text" data-pe="del">${icon('trash')}Quitar</button>
               <button type="button" class="btn btn-primary btn-lg" data-pe="ok">Listo</button>`,
        onClose: () => closeEditor()
      });
      editing = { k, isNew: !!isNew, sheet: s };
      const body = s.body;
      const name = $('#pe-name', body);
      name.value = p.t;
      name.addEventListener('input', () => { p.t = name.value; name.classList.remove('invalid'); renderList(); renderWheel(); updateDirty(); });
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } });
      $('#pe-pct', body).addEventListener('change', (e) => {
        setPct(p, parseFloat(String(e.target.value).replace(',', '.')) || 0);
        changed();
      });
      $$('[data-pe-color]', body).forEach((inp) => inp.addEventListener('input', () => { p[inp.dataset.peColor] = inp.value.toLowerCase(); changed(); }));
      body.addEventListener('click', async (e) => {
        const lv = e.target.closest('[data-pe-level]');
        if (lv) { setPct(p, LEVELS.find((L) => L.k === +lv.dataset.peLevel).pct); changed(); return; }
        const wn = e.target.closest('[data-pe-win]');
        if (wn) { p.win = +wn.dataset.peWin; changed(); return; }
        const pr = e.target.closest('[data-pe-pair]');
        if (pr) { const [c, f] = pr.dataset.pePair.split('|'); p.c = c; p.f = f; changed(); return; }
        const b = e.target.closest('[data-pe]');
        if (!b) return;
        const i = draft.premios.indexOf(p);
        if (b.dataset.pe === 'emoji') {
          const v = await pickEmoji(p.emoji);
          if (v !== null) { p.emoji = v; changed(); }
        } else if (b.dataset.pe === 'up' || b.dataset.pe === 'down') {
          move(i, b.dataset.pe === 'up' ? i - 1 : i + 1);
          paintEditor();
        } else if (b.dataset.pe === 'dup') {
          if (draft.premios.length >= MAX_SEG) { toast(`Máximo ${MAX_SEG} premios.`, { type: 'error' }); return; }
          const c = Object.assign(clone(p), { _k: 'p' + keySeq++ });
          draft.premios.splice(i + 1, 0, c);
          renderList(); renderWheel(); updateDirty();
          toast('Premio duplicado.', { type: 'info' });
        }
      });
      s.foot.addEventListener('click', (e) => {
        const b = e.target.closest('[data-pe]');
        if (!b) return;
        if (b.dataset.pe === 'ok') s.close();
        if (b.dataset.pe === 'del') removePrize(p);
      });
      paintEditor();
      if (isNew) setTimeout(() => name.focus(), 60);
    }

    function changed() {
      renderList();
      renderWheel();
      updateDirty();
      paintEditor();
    }

    function paintEditor() {
      if (!editing) return;
      const p = find(editing.k);
      const body = editing.sheet.body;
      if (!p || !body.querySelector('.pe')) return;
      const chip = $('.pe-chip', body);
      chip.style.setProperty('--c', p.c);
      chip.style.setProperty('--f', p.f);
      chip.innerHTML = p.emoji ? `<span class="emo">${esc(p.emoji)}</span>` : icon(p.win ? 'gift' : 'none');
      $$('[data-pe-win]', body).forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.peWin === (p.win ? 1 : 0))));
      const L = levelOfPct(pctOf(p));
      $('[data-pe-level]', body).forEach((b) => b.setAttribute('aria-pressed', String(!!L && L.k === +b.dataset.peLevel)));
      $('#pe-never', body).hidden = W(p) > 0;
      $$('[data-pe-pair]', body).forEach((b) => {
        const [c, f] = b.dataset.pePair.split('|');
        b.setAttribute('aria-pressed', String(c === String(p.c).toLowerCase() && f === String(p.f).toLowerCase()));
      });
      const pct = $('#pe-pct', body);
      if (document.activeElement !== pct) pct.value = String(Math.round(pctOf(p) * 10) / 10);
      $('[data-pe-color="c"]', body).value = /^#[0-9a-f]{6}$/i.test(p.c) ? p.c : '#000000';
      $('[data-pe-color="f"]', body).value = /^#[0-9a-f]{6}$/i.test(p.f) ? p.f : '#ffffff';
      $('#pe-contrast', body).hidden = contrast(p.c, p.f) >= 3;
      const i = draft.premios.indexOf(p);
      $('[data-pe="up"]', body).disabled = i <= 0;
      $('[data-pe="down"]', body).disabled = i >= draft.premios.length - 1;
      $('[data-pe="dup"]', body).disabled = draft.premios.length >= MAX_SEG;
      const del = $('[data-pe="del"]', editing.sheet.foot);
      if (del) del.disabled = draft.premios.length <= MIN_SEG;
    }

    function closeEditor() {
      const ed = editing;
      editing = null;
      if (!ed) return;
      const p = find(ed.k);
      if (!p) return;
      // si era nuevo y se cierra sin nombre, no se añade
      if (ed.isNew && !String(p.t || '').trim()) {
        draft.premios.splice(draft.premios.indexOf(p), 1);
        renderList(); renderWheel(); updateDirty();
        return;
      }
      const li = $(`[data-k="${p._k}"]`);
      if (li) {
        li.classList.add('flash');
        if (!ctx.isPhone()) $('.pmain', li).focus({ preventScroll: true });
      }
    }

    async function confirmRemove(p) {
      if (draft.premios.length <= MIN_SEG) { toast(`La ruleta necesita al menos ${MIN_SEG} casillas.`, { type: 'error' }); return; }
      const r = await ask({
        title: `¿Eliminar «${p.t || 'este premio'}»?`,
        text: 'Desaparece de la ruleta cuando guardes. Puedes deshacerlo.',
        options: [{ value: '', label: 'No', kind: 'ghost' }, { value: 'ok', label: 'Eliminar', kind: 'danger' }]
      });
      if (r === 'ok') removePrize(p);
    }

    function removePrize(p) {
      const ps = draft.premios;
      if (ps.length <= MIN_SEG) { toast(`La ruleta necesita al menos ${MIN_SEG} casillas.`, { type: 'error' }); return; }
      const i = ps.indexOf(p);
      const wasNew = editing && editing.isNew;
      if (editing) { const s = editing.sheet; editing = null; s.close(true); }
      ps.splice(i, 1);
      renderList(); renderWheel(); updateDirty();
      if (wasNew && !String(p.t || '').trim()) return;
      toast(`Has quitado «${p.t || 'premio'}».`, {
        type: 'info', action: 'Deshacer',
        onAction: () => {
          if (draft.premios.length >= MAX_SEG) return;
          draft.premios.splice(Math.min(i, draft.premios.length), 0, p);
          renderList(); renderWheel(); updateDirty();
        }
      });
    }

    /* ---------- guardar y deshacer ---------- */
    function undo() {
      if (!isDirty()) return;
      const before = draft;
      draft = withKeys(strip(saved));
      render();
      toast('Cambios deshechos. La ruleta vuelve a estar como en la web.', {
        type: 'info', action: 'Rehacer',
        onAction: () => { draft = before; render(); }
      });
    }

    async function save() {
      if (saving || !draft || !isDirty()) return;
      const ps = draft.premios;
      const empty = ps.find((p) => !String(p.t || '').trim());
      if (empty) {
        toast('Hay un premio sin nombre. Escríbelo o quítalo.', { type: 'error' });
        openEditor(empty._k);
        const n = document.getElementById('pe-name');
        if (n) { n.classList.add('invalid'); n.focus(); }
        return;
      }
      if (ps.length < MIN_SEG) { toast(`La ruleta necesita al menos ${MIN_SEG} casillas.`, { type: 'error' }); return; }
      if (total() <= 0) { toast('Ahora mismo no puede salir nada. Elige cuánto sale algún premio.', { type: 'error' }); return; }
      if (!ps.some((p) => p.win && W(p) > 0) && draft.activa) {
        const r = await ask({
          title: 'Nadie ganará nada',
          text: 'Con estos ajustes ningún premio puede salir. ¿Guardar igualmente?',
          options: [{ value: '', label: 'Revisar', kind: 'ghost' }, { value: 'ok', label: 'Guardar', kind: 'primary' }]
        });
        if (r !== 'ok') return;
      }
      saving = true;
      updateDirty();
      const payload = strip(draft);
      try {
        const row = await db.saveRuleta(payload);
        saved = withKeys(Object.assign({}, payload, { updated_at: (row && row.updated_at) || new Date().toISOString() }));
        draft.premios.forEach((p) => { p.t = String(p.t).trim(); });
        draft.mensaje_pausa = payload.mensaje_pausa;
        draft.dias = payload.dias;
        toast('Guardado. La web ya usa estos premios.');
        if (ctx.onRuletaSaved) ctx.onRuletaSaved();
      } catch (e) {
        handleError(e, save);
      } finally {
        saving = false;
        updateDirty();
        renderList();
      }
    }

    /* ---------- generar código a mano ---------- */
    async function generar(p) {
      const enWeb = saved && saved.premios.some((x) => x.t === String(p.t).trim() && x.win === 1);
      if (!enWeb) {
        const r = await ask({
          title: 'Primero guarda los cambios',
          text: `«${p.t}» todavía no está guardado en la ruleta. Guarda y luego genera el código.`,
          options: [{ value: '', label: 'Cancelar', kind: 'ghost' }, { value: 'ok', label: 'Guardar ahora', kind: 'primary' }]
        });
        if (r === 'ok') await save();
        return;
      }
      const s = sheet({
        title: 'Código para regalar',
        size: 'sm',
        body: `<div class="gen"><span class="pchip pchip-lg" style="--c:${esc(p.c)};--f:${esc(p.f)}">${p.emoji ? `<span class="emo">${esc(p.emoji)}</span>` : icon('gift')}</span>
          <p class="gen-prize">${esc(p.t)}</p><div class="gen-code"><div class="loader"></div></div></div>`
      });
      try {
        const codigo = await db.generarCodigo(String(p.t).trim());
        s.body.innerHTML = `<div class="gen"><span class="pchip pchip-lg" style="--c:${esc(p.c)};--f:${esc(p.f)}">${p.emoji ? `<span class="emo">${esc(p.emoji)}</span>` : icon('gift')}</span>
          <p class="gen-prize">${esc(p.t)}</p>
          <p class="gen-code" id="gen-code">${esc(codigo)}</p>
          <button type="button" class="btn btn-primary btn-lg btn-block" data-copy>${icon('copy')}Copiar código</button>
          <p class="hint center">Vale una sola vez. Lo puedes comprobar y entregar en <a href="#codigos" data-sheet-close>Códigos</a>.</p></div>`;
        $('[data-copy]', s.body).addEventListener('click', async (e) => {
          const ok = await copy(codigo);
          e.currentTarget.innerHTML = `${icon('check')}${ok ? 'Copiado' : 'Selecciónalo y cópialo'}`;
          if (!ok) { const r = document.createRange(); r.selectNodeContents($('#gen-code', s.body)); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }
        });
        if (ctx.onCodigo) ctx.onCodigo();
      } catch (e) {
        s.close(true);
        handleError(e);
      }
    }
    async function copy(text) {
      try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* sin permiso */ }
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
      } catch (e) { return false; }
    }

    /* ---------- probar la ruleta ---------- */
    let actx = null;
    function tick(freq = 1700, dur = 0.025, vol = 0.035) {
      try {
        actx = actx || new (window.AudioContext || window.webkitAudioContext)();
        const o = actx.createOscillator();
        const g = actx.createGain();
        o.type = 'triangle';
        o.frequency.value = freq;
        g.gain.setValueAtTime(vol, actx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
        o.connect(g).connect(actx.destination);
        o.start();
        o.stop(actx.currentTime + dur);
      } catch (e) { /* sin sonido */ }
    }
    function pickIndex(ps) {
      const t = ps.reduce((s, p) => s + W(p), 0);
      if (t <= 0) return -1;
      let r = Math.random() * t;
      for (let i = 0; i < ps.length; i++) { r -= W(ps[i]); if (r < 0) return i; }
      return ps.length - 1;
    }
    const easeOut = (p) => 1 - Math.pow(1 - p, 4);
    const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

    function spin() {
      if (spinning || !draft) return;
      const ps = draft.premios;
      const i = pickIndex(ps);
      if (i < 0) { toast('Ahora mismo no puede salir nada. Elige cuánto sale algún premio.', { type: 'error' }); return; }
      const premio = clone(ps[i]);
      const n = ps.length;
      const seg = 360 / n;
      // dónde para dentro de la casilla; si al lado hay premio, para justo en el borde ("¡casi!")
      let within = (Math.random() - 0.5) * seg * 0.6;
      if (!premio.win) {
        if (ps[(i - 1 + n) % n].win && Math.random() < 0.75) within = -0.4 * seg;
        else if (ps[(i + 1) % n].win && Math.random() < 0.75) within = 0.4 * seg;
      }
      const target = -((i + 0.5) * seg + within);
      const rm = reducedMotion();
      const turns = rm ? 1 : 6;
      const delta = (((target - rot) % 360) + 360) % 360;
      const final = rot + turns * 360 + delta;
      const over = rm ? 0 : 0.07 * seg;
      const g = $('#wheel-rot');
      const ptr = $('#wheel-pointer');
      const stage = $('#wheel-stage');
      const btn = $('#spin-btn');
      const win = $('#wheel-win');
      spinning = true;
      btn.disabled = true;
      stage.classList.remove('is-win', 'is-near', 'tension');
      stage.classList.add('is-spinning');
      win.setAttribute('opacity', '0');
      $('#spin-result').textContent = 'Girando…';
      const start = rot;
      const windup = rm ? 0 : 260;
      const main = rm ? 900 : 5400;
      const settle = rm ? 0 : 650;
      const t0 = performance.now();
      let lastPeg = Math.floor(start / seg);
      const set = (r) => { g.style.transform = `rotate(${r}deg)`; };
      const frame = (now) => {
        const t = now - t0;
        let r;
        if (t < windup) r = start - 9 * Math.sin((t / windup) * Math.PI / 2);
        else if (t < windup + main) {
          const p = (t - windup) / main;
          r = start - 9 + (final + over - start + 9) * easeOut(p);
          if (p > 0.78) stage.classList.add('tension');
        } else if (t < windup + main + settle) {
          r = final + over - over * easeInOut((t - windup - main) / settle);
        } else r = final;
        set(r);
        const peg = Math.floor(r / seg);
        if (peg !== lastPeg && t >= windup) {
          lastPeg = peg;
          if (!rm && ptr.animate) ptr.animate([{ transform: 'rotate(-18deg)' }, { transform: 'rotate(0deg)' }], { duration: 240, easing: 'cubic-bezier(.3,1.7,.5,1)' });
          tick();
        }
        if (t < windup + main + settle) { requestAnimationFrame(frame); return; }
        rot = final % 360;
        set(rot);
        spinning = false;
        btn.disabled = false;
        stage.classList.remove('is-spinning', 'tension');
        const a0 = i * seg;
        const [x0, y0] = polar(a0, R);
        const [x1, y1] = polar(a0 + seg, R);
        win.setAttribute('d', `M${C} ${C} L${x0} ${y0} A${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${x1} ${y1} Z`);
        win.setAttribute('transform', `rotate(${rot} ${C} ${C})`);
        const r2 = $('#spin-result');
        if (premio.win) {
          stage.classList.add('is-win');
          burst();
          [0, 4, 7, 12].forEach((s, k) => setTimeout(() => tick(523 * Math.pow(2, s / 12), 0.22, 0.05), 110 * k));
          r2.innerHTML = `Ha salido <strong>${esc(premio.emoji ? premio.emoji + ' ' : '')}${esc(premio.t)}</strong>. El cliente recibiría un código.`;
        } else {
          stage.classList.add('is-near');
          r2.innerHTML = `Ha salido <strong>${esc(premio.t)}</strong>. Esta vez, sin premio.`;
        }
      };
      requestAnimationFrame(frame);
    }

    function burst() {
      if (reducedMotion()) return;
      const g = $('#wheel-burst');
      const colors = ['#ffcf00', '#ff9500', '#e21b1b', '#fff4c2', '#fbeee0'];
      let s = '';
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * 360 + Math.random() * 10;
        const d = 150 + Math.random() * 90;
        const [x, y] = polar(a, d);
        s += `<circle class="spark" cx="${C}" cy="${C}" r="${3 + Math.random() * 4}" fill="${colors[k % colors.length]}" style="--dx:${(x - C).toFixed(0)}px;--dy:${(y - C).toFixed(0)}px;animation-delay:${(Math.random() * 0.12).toFixed(2)}s"/>`;
      }
      g.innerHTML = s;
      setTimeout(() => { if (g.innerHTML === s) g.innerHTML = ''; }, 1600);
    }

    function route() { if (draft && !built) render(); }

    render();
    return { load, loadError, saved: () => saved, isDirty, save, route };
  }

  window.PanelRuleta = PanelRuleta;
})();
