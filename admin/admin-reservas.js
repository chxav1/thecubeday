/*
 * Panel de Quim · Reservas: la agenda del día para el equipo.
 * admin.js la arranca con window.PanelReservas(ctx) y usa route(sub) y refresh(quiet).
 * Datos: supabase/reservas.sql (tablas reservas y reservas_config), a través de admin-data.js.
 *
 * Estados: nueva (sin confirmar) → confirmada → sentada ("ha llegado") | no_vino | cancelada.
 */
(function () {
  'use strict';

  const LOCALES = {
    day: { name: 'Day', full: 'The Cube Day', color: '#1b43b7' },
    fusion: { name: 'Fusion', full: 'The Cube Fusion', color: '#ac1616' },
    font: { name: 'de la Font', full: 'The Cube de la Font', color: '#c48a12' }
  };
  const ORIGEN = { web: 'Web', telefono: 'Por teléfono', local: 'En el local' };
  const ESTADO = { nueva: 'Sin confirmar', confirmada: 'Confirmada', sentada: 'Ha llegado', no_vino: 'No vino', cancelada: 'Cancelada' };
  const ACTIVE = (r) => r.estado !== 'cancelada' && r.estado !== 'no_vino';
  const ALERGIA = /alerg|cel[ií]ac|gluten|intoler|lactosa|frutos secos|marisco|vegan|vegetar|huevo|cacahuete/i;

  const pad2 = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const today = () => ymd(new Date());
  const hhmm = (h) => String(h || '').slice(0, 5);
  const telHref = (t) => 'tel:' + String(t || '').replace(/[^0-9+]/g, '');
  const telShow = (t) => {
    const s = String(t || '').replace(/[^0-9+]/g, '');
    if (/^\d{9}$/.test(s)) return `${s.slice(0, 3)} ${s.slice(3, 5)} ${s.slice(5, 7)} ${s.slice(7)}`;
    if (/^\+34\d{9}$/.test(s)) return `+34 ${s.slice(3, 6)} ${s.slice(6, 8)} ${s.slice(8, 10)} ${s.slice(10)}`;
    return t;
  };
  function waNumber(t) {
    let s = String(t || '').replace(/[^0-9+]/g, '');
    if (s.startsWith('+')) s = s.slice(1);
    else if (s.startsWith('00')) s = s.slice(2);
    else if (/^[6789]\d{8}$/.test(s)) s = '34' + s;
    return s;
  }

  function PanelReservas(ctx) {
    const { db, root, homeCard, toast, ask, esc, icon, handleError, sheet, menu, DTF, cap, reducedMotion } = ctx;
    const { horasReserva, horaKey, sortRes } = window.PanelData;
    const $ = (s, r = root) => r.querySelector(s);
    const $$ = (s, r = root) => Array.from(r.querySelectorAll(s));

    const st = {
      fecha: today(),
      local: localStorage.getItem('panel-res-local') || 'todos',
      onlyNew: false,
      rows: null,            // reservas del día elegido (todos los locales)
      error: null,
      counts: {},            // ymd → { n, p }
      cfg: null,
      today: null,           // reservas de hoy (para Inicio)
      fresh: new Set(),      // ids recién llegados (se resaltan)
      prev: new Map(),       // id → estado anterior (para deshacer)
      showOff: false,
      sound: localStorage.getItem('panel-res-sonido') === '1',
      built: false,
      seq: 0
    };
    if (!LOCALES[st.local] && st.local !== 'todos') st.local = 'todos';

    const fmtFecha = (s) => {
      const t = today();
      const base = cap(DTF.long.format(parseYmd(s)));
      if (s === t) return 'Hoy, ' + base.charAt(0).toLowerCase() + base.slice(1);
      if (s === addDays(t, 1)) return 'Mañana, ' + base.charAt(0).toLowerCase() + base.slice(1);
      if (s === addDays(t, -1)) return 'Ayer, ' + base.charAt(0).toLowerCase() + base.slice(1);
      return base;
    };
    const visible = () => (st.rows || []).filter((r) => st.local === 'todos' || r.local === st.local);

    /* ---------- datos ---------- */
    async function loadDay(quiet) {
      const seq = ++st.seq;
      const fecha = st.fecha;
      try {
        const rows = await db.listReservas({ fecha });
        if (seq !== st.seq) return;
        st.rows = rows;
        st.error = null;
        if (fecha === today()) { st.today = rows; paintHome(); }
      } catch (e) {
        if (seq !== st.seq) return;
        st.error = window.PanelData.friendly(e);
        if (!quiet && !st.error.friendly.startsWith('Falta')) handleError(e, () => loadDay());
      }
      if (isVisible()) renderDay();
    }
    async function loadCounts() {
      const [a, b] = weekRange();
      try {
        const rows = await db.listReservas({ desde: a, hasta: b });
        const c = {};
        rows.filter(ACTIVE).forEach((r) => { const x = c[r.fecha] || (c[r.fecha] = { n: 0, p: 0 }); x.n++; x.p += r.personas; });
        st.counts = c;
        st.countsRange = a + b;
        if (isVisible()) renderWeek();
      } catch (e) { /* los números de la semana son un extra */ }
    }
    async function loadToday() {
      try { st.today = await db.listReservas({ fecha: today() }); } catch (e) { st.today = null; st.todayErr = true; }
      paintHome();
    }
    async function loadCfg() {
      try { st.cfg = await db.getReservasConfig(); } catch (e) { st.cfg = null; }
      if (isVisible()) renderNotice();
    }
    const isVisible = () => st.built && !root.closest('.view').hidden;

    function refresh(quiet) {
      loadToday();
      if (st.built) { loadDay(quiet); loadCounts(); loadCfg(); }
    }

    /* ---------- tarjeta de Inicio ---------- */
    function paintHome() {
      if (!homeCard) return;
      const num = homeCard.querySelector('[data-home="res-num"]');
      const sub = homeCard.querySelector('[data-home="res-sub"]');
      if (!st.today) { num.textContent = st.todayErr ? 'Sin activar' : '…'; sub.textContent = st.todayErr ? 'Falta preparar la base de datos' : ''; return; }
      const act = st.today.filter(ACTIVE);
      const pers = act.reduce((s, r) => s + r.personas, 0);
      const sin = act.filter((r) => r.estado === 'nueva').length;
      num.textContent = act.length ? `${act.length} ${act.length === 1 ? 'reserva' : 'reservas'} · ${pers} pers.` : 'Ninguna todavía';
      const nowK = horaKey(`${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}`);
      const next = act.filter((r) => r.estado !== 'sentada' && horaKey(r.hora) >= nowK - 15).sort(sortRes)[0];
      sub.textContent = sin ? `${sin} sin confirmar` : next ? `Próxima: ${hhmm(next.hora)} · ${next.nombre}` : act.length ? 'Todo al día' : 'Toca para apuntar una';
      homeCard.classList.toggle('has-alert', sin > 0);
    }

    /* ---------- pantalla ---------- */
    function build() {
      st.built = true;
      root.innerHTML = `
        <header class="view-head res-head">
          <div><h1 id="h-reservas">Reservas</h1><p class="lead" id="res-title"></p></div>
          <div class="head-actions">
            <button class="icon-btn" type="button" id="res-sound" aria-pressed="false" title="Sonido al llegar una reserva">${icon('sound-off')}</button>
            <button class="icon-btn" type="button" id="res-print" aria-label="Imprimir el día" title="Imprimir el día">${icon('print')}</button>
            <button class="icon-btn" type="button" id="res-settings" aria-label="Ajustes de reservas" title="Ajustes de reservas">${icon('gear')}</button>
            <button class="btn btn-primary desk-only" type="button" data-new>${icon('plus')}Nueva reserva</button>
          </div>
        </header>
        <div class="day-pick">
          <div class="day-quick">
            <button type="button" data-day="0">Hoy</button>
            <button type="button" data-day="1">Mañana</button>
            <label class="day-other">${icon('calendar')}<span>Otro día</span><input type="date" id="res-date" aria-label="Elegir otro día"></label>
          </div>
          <div class="week" id="res-week" aria-label="Días"></div>
        </div>
        <div class="seg seg-locals" id="res-locals" aria-label="Local">
          <button type="button" data-l="todos">Todos</button>
          ${Object.entries(LOCALES).map(([k, L]) => `<button type="button" data-l="${k}"><i class="ldot" style="--l:${L.color}"></i>${L.name}</button>`).join('')}
        </div>
        <div id="res-notice"></div>
        <div class="res-sum" id="res-sum"></div>
        <div id="res-list" class="res-list" aria-live="polite"></div>
        <button class="fab" type="button" data-new>${icon('plus')}<span>Nueva reserva</span></button>`;

      root.addEventListener('click', onClick);
      $('#res-date').addEventListener('change', (e) => { if (e.target.value) setFecha(e.target.value); });
      // abre el calendario al tocar en cualquier parte del botón
      root.addEventListener('click', (e) => {
        const inp = e.target.closest('input[type=date]');
        if (inp && inp.showPicker) { try { inp.showPicker(); } catch (er) { /* ya abierto */ } }
      });
      $('#res-sound').addEventListener('click', () => {
        st.sound = !st.sound;
        localStorage.setItem('panel-res-sonido', st.sound ? '1' : '0');
        paintSound();
        if (st.sound) chime();
        toast(st.sound ? 'Sonará un aviso cuando llegue una reserva por la web.' : 'Sonido de reservas apagado.', { type: 'info' });
      });
      $('#res-print').addEventListener('click', printDay);
      $('#res-settings').addEventListener('click', openSettings);
      paintSound();
      renderDay();
      loadDay();
      loadCounts();
      loadCfg();
    }

    function paintSound() {
      const b = $('#res-sound');
      b.setAttribute('aria-pressed', String(st.sound));
      b.setAttribute('aria-label', st.sound ? 'Sonido de reservas encendido' : 'Sonido de reservas apagado');
      b.innerHTML = icon(st.sound ? 'sound' : 'sound-off');
    }

    function setFecha(f) {
      if (f === st.fecha) return;
      st.fecha = f;
      st.rows = null;
      st.onlyNew = false;
      renderDay();
      loadDay();
      const [a, b] = weekRange();
      if (st.countsRange !== a + b) loadCounts();
    }

    function weekRange() {
      const t = today();
      let start = addDays(t, -1);
      if (st.fecha < start || st.fecha > addDays(t, 13)) start = addDays(st.fecha, -3);
      return [start, addDays(start, 14)];
    }

    function renderWeek() {
      const [a] = weekRange();
      const t = today();
      const el = $('#res-week');
      let html = '';
      for (let i = 0; i < 15; i++) {
        const f = addDays(a, i);
        const d = parseYmd(f);
        const c = st.counts[f];
        const wd = f === t ? 'Hoy' : cap(DTF.wd.format(d).replace('.', ''));
        html += `<button type="button" class="wday${f === st.fecha ? ' on' : ''}${f === t ? ' is-today' : ''}${f < t ? ' is-past' : ''}" data-f="${f}" aria-pressed="${f === st.fecha}" aria-label="${esc(cap(DTF.long.format(d)))}${c ? `, ${c.n} reservas` : ''}">
          <small>${wd}</small><b>${d.getDate()}</b><span class="wcount">${c ? c.n : ''}</span></button>`;
      }
      el.innerHTML = html;
      const on = $('.wday.on', el);
      if (on && st.weekScrolled !== st.fecha) {
        st.weekScrolled = st.fecha;
        const x = on.offsetLeft - el.clientWidth / 2 + on.clientWidth / 2;
        el.scrollTo({ left: Math.max(0, x), behavior: reducedMotion() ? 'auto' : 'smooth' });
      }
    }

    function renderNotice() {
      const box = $('#res-notice');
      if (!box || !st.cfg) { if (box) box.innerHTML = ''; return; }
      const locs = st.local === 'todos' ? Object.keys(LOCALES) : [st.local];
      const msgs = [];
      locs.forEach((k) => {
        const c = st.cfg.find((x) => x.local === k);
        if (!c) return;
        if (!c.activa) msgs.push(`${LOCALES[k].name}: las reservas por la web están apagadas.`);
        else if ((c.cerrados || []).includes(st.fecha)) msgs.push(`${LOCALES[k].name}: este día está cerrado para reservas por la web.`);
      });
      box.innerHTML = msgs.length ? `<p class="note note-warn">${icon('alert')}<span>${msgs.map(esc).join('<br>')}</span><button type="button" class="btn btn-soft btn-sm" data-act="settings">Cambiar</button></p>` : '';
    }

    function renderDay() {
      if (!st.built) return;
      $('#res-title').textContent = fmtFecha(st.fecha);
      const t = today();
      $$('[data-day]').forEach((b) => b.setAttribute('aria-pressed', String(addDays(t, +b.dataset.day) === st.fecha)));
      const other = st.fecha !== t && st.fecha !== addDays(t, 1);
      $('.day-other').classList.toggle('on', other);
      $('.day-other span').textContent = other ? cap(DTF.short.format(parseYmd(st.fecha))) : 'Otro día';
      $('#res-date').value = st.fecha;
      $$('#res-locals [data-l]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === st.local)));
      renderWeek();
      renderNotice();
      const list = $('#res-list');
      const sum = $('#res-sum');
      if (st.error && !st.rows) {
        sum.innerHTML = '';
        list.innerHTML = `<div class="card empty-card">${icon('alert', 'i empty-ico')}<h2>No se pueden ver las reservas</h2><p>${esc(st.error.friendly)}</p><button class="btn btn-primary" type="button" data-act="retry">Reintentar</button></div>`;
        return;
      }
      if (!st.rows) {
        sum.innerHTML = '';
        list.innerHTML = '<div class="card empty-card"><div class="loader" aria-label="Cargando"></div></div>';
        return;
      }
      const rows = visible();
      const act = rows.filter(ACTIVE);
      const pers = act.reduce((s, r) => s + r.personas, 0);
      const llegados = act.filter((r) => r.estado === 'sentada');
      const sin = act.filter((r) => r.estado === 'nueva').length;
      sum.innerHTML = `
        <div class="sum-tile"><b>${act.length}</b><span>${act.length === 1 ? 'reserva' : 'reservas'}</span></div>
        <div class="sum-tile"><b>${pers}</b><span>personas${llegados.length ? ` · ${llegados.reduce((s, r) => s + r.personas, 0)} ya aquí` : ''}</span></div>
        <button type="button" class="sum-tile sum-new${sin ? ' has' : ''}" data-act="only-new" aria-pressed="${st.onlyNew}" ${sin || st.onlyNew ? '' : 'disabled'}><b>${sin}</b><span>${st.onlyNew ? 'ver todas' : 'sin confirmar'}</span></button>`;

      const shown = st.onlyNew ? act.filter((r) => r.estado === 'nueva') : act;
      const off = rows.filter((r) => !ACTIVE(r));
      if (!rows.length) {
        list.innerHTML = `<div class="card empty-card empty-res">${icon('calendar', 'i empty-ico')}<h2>No hay reservas ${st.fecha === t ? 'para hoy' : 'este día'}</h2>
          <p>${st.local === 'todos' ? 'Cuando alguien reserve por la web, saldrá aquí al momento.' : `Ninguna en ${esc(LOCALES[st.local].name)}.`}</p>
          <button class="btn btn-primary btn-lg" type="button" data-new>${icon('plus')}Apuntar una reserva</button></div>`;
        return;
      }
      // agrupadas por hora; las de madrugada van al final del turno
      const groups = new Map();
      shown.slice().sort(sortRes).forEach((r) => { const h = hhmm(r.hora); if (!groups.has(h)) groups.set(h, []); groups.get(h).push(r); });
      const nowK = horaKey(`${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}`);
      let html = '';
      let nowShown = st.fecha !== t;
      for (const [h, rs] of groups) {
        if (!nowShown && horaKey(h) > nowK) {
          nowShown = true;
          html += `<div class="now-line"><span>Ahora · ${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}</span></div>`;
        }
        const p = rs.reduce((s, r) => s + r.personas, 0);
        const past = st.fecha === t && horaKey(h) + 60 < nowK;
        html += `<section class="tgroup${past ? ' is-past' : ''}"><h3 class="thead"><span class="thour">${h}</span><span class="tinfo">${rs.length} ${rs.length === 1 ? 'mesa' : 'mesas'} · ${p} pers.</span></h3>
          <ul class="rlist">${rs.map(card).join('')}</ul></section>`;
      }
      if (!nowShown && groups.size) html += `<div class="now-line"><span>Ahora · ${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}</span></div>`;
      if (!shown.length && st.onlyNew) html += `<p class="empty-line center">No queda ninguna sin confirmar.</p>`;
      if (off.length) {
        html += `<details class="off-fold"${st.showOff ? ' open' : ''}><summary>No vinieron o cancelaron (${off.length})</summary><ul class="rlist">${off.sort(sortRes).map(card).join('')}</ul></details>`;
      }
      list.innerHTML = html;
      const fold = $('.off-fold', list);
      if (fold) fold.addEventListener('toggle', () => { st.showOff = fold.open; });
      st.fresh.clear();
    }

    function card(r) {
      const L = LOCALES[r.local] || LOCALES.day;
      const fresh = st.fresh.has(r.id);
      const alerg = r.notas && ALERGIA.test(r.notas);
      let actions = '';
      if (r.estado === 'nueva') {
        actions = `<button type="button" class="btn btn-primary" data-act="confirmar">${icon('check')}Confirmar</button>
          <button type="button" class="btn btn-soft" data-act="llega">${icon('arrive')}Ha llegado</button>`;
      } else if (r.estado === 'confirmada') {
        actions = `<button type="button" class="btn btn-primary" data-act="llega">${icon('arrive')}Ha llegado</button>
          <button type="button" class="btn btn-ghost" data-act="novino">No vino</button>`;
      } else {
        actions = `<button type="button" class="btn btn-ghost btn-sm" data-act="deshacer">${icon('undo')}Deshacer</button>`;
      }
      return `<li class="rcard st-${r.estado}${fresh ? ' is-fresh' : ''}" data-id="${esc(r.id)}" style="--l:${L.color}">
        <div class="rc-pax" aria-label="${r.personas} personas"><b>${r.personas}</b><span>${r.personas === 1 ? 'persona' : 'personas'}</span></div>
        <div class="rc-main">
          <p class="rc-name">${esc(r.nombre)}</p>
          <p class="rc-meta">
            ${st.local === 'todos' ? `<span class="lchip" style="--l:${L.color}">${esc(L.name)}</span>` : ''}
            <span class="rc-state">${esc(ESTADO[r.estado] || r.estado)}</span>
            ${r.mesa ? `<span class="rc-mesa">${icon('table')}Mesa ${esc(r.mesa)}</span>` : ''}
            <span class="rc-orig">${esc(ORIGEN[r.origen] || r.origen)}</span>
          </p>
          <a class="rc-tel" href="${esc(telHref(r.telefono))}">${icon('call')}${esc(telShow(r.telefono))}</a>
          ${r.notas ? `<p class="rc-note${alerg ? ' is-alert' : ''}">${icon(alerg ? 'alert' : 'note')}<span>${esc(r.notas)}</span></p>` : ''}
          ${r.nota_interna ? `<p class="rc-inote">${icon('pen')}<span>${esc(r.nota_interna)}</span></p>` : ''}
        </div>
        <button type="button" class="rc-more icon-btn" data-act="more" aria-haspopup="menu" aria-expanded="false" aria-label="Más opciones de la reserva de ${esc(r.nombre)}">${icon('dots')}</button>
        <div class="rc-actions">${actions}${r.estado === 'nueva' ? `<a class="btn btn-ghost btn-wa" href="${esc(waLink(r))}" target="_blank" rel="noopener" data-act="wa">${icon('whatsapp')}<span>WhatsApp</span></a>` : ''}</div>
      </li>`;
    }

    function waLink(r) {
      const L = LOCALES[r.local] || LOCALES.day;
      const nombre = String(r.nombre || '').split(' ')[0];
      const dia = DTF.long.format(parseYmd(r.fecha));
      const msg = `Hola ${nombre}, te escribimos de ${L.full}. Te confirmamos tu reserva para ${r.personas} ${r.personas === 1 ? 'persona' : 'personas'} el ${dia} a las ${hhmm(r.hora)}. Si al final no podéis venir, avísanos por aquí, por favor. ¡Os esperamos!`;
      return `https://wa.me/${waNumber(r.telefono)}?text=${encodeURIComponent(msg)}`;
    }

    /* ---------- clics ---------- */
    function onClick(e) {
      const nb = e.target.closest('[data-new]');
      if (nb) { openForm(null); return; }
      const day = e.target.closest('[data-day]');
      if (day) { setFecha(addDays(today(), +day.dataset.day)); return; }
      const wd = e.target.closest('.wday');
      if (wd) { setFecha(wd.dataset.f); return; }
      const lb = e.target.closest('#res-locals [data-l]');
      if (lb) { st.local = lb.dataset.l; localStorage.setItem('panel-res-local', st.local); renderDay(); return; }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'retry') { st.error = null; renderDay(); loadDay(); return; }
      if (act === 'settings') { openSettings(); return; }
      if (act === 'only-new') { st.onlyNew = !st.onlyNew; renderDay(); return; }
      const li = b.closest('.rcard');
      const r = li && (st.rows || []).find((x) => String(x.id) === li.dataset.id);
      if (!r) return;
      if (act === 'confirmar') setEstado(r, 'confirmada');
      else if (act === 'llega') setEstado(r, 'sentada');
      else if (act === 'novino') setEstado(r, 'no_vino');
      else if (act === 'deshacer') setEstado(r, st.prev.get(r.id) || 'confirmada', true);
      else if (act === 'wa') {
        if (r.estado === 'nueva') setTimeout(() => toast('¿Ya le has escrito? Márcala como confirmada.', { type: 'info', action: 'Confirmar', onAction: () => setEstado(r, 'confirmada') }), 600);
      } else if (act === 'more') {
        const items = [
          { label: 'Cambiar datos', icon: 'pen', run: () => openForm(r) },
          { label: 'Llamar', icon: 'call', run: () => { location.href = telHref(r.telefono); } },
          { label: 'Escribir por WhatsApp', icon: 'whatsapp', run: () => { window.open(waLink(r), '_blank', 'noopener'); } }
        ];
        if (r.estado === 'nueva') items.push({ label: 'Marcar «No vino»', icon: 'ban', run: () => setEstado(r, 'no_vino') });
        if (r.estado !== 'cancelada') items.push({ label: 'Cancelar la reserva', icon: 'x', danger: true, run: () => cancelar(r) });
        menu(b, items);
      }
    }

    async function cancelar(r) {
      const ok = await ask({
        title: `¿Cancelar la reserva de ${r.nombre}?`,
        text: `${r.personas} ${r.personas === 1 ? 'persona' : 'personas'} a las ${hhmm(r.hora)} en ${LOCALES[r.local].name}. Se libera el sitio.`,
        options: [{ value: '', label: 'No, dejarla', kind: 'ghost' }, { value: 'ok', label: 'Sí, cancelar', kind: 'danger' }]
      });
      if (ok === 'ok') setEstado(r, 'cancelada');
    }

    const DONE_MSG = { confirmada: 'Confirmada', sentada: 'Ha llegado', no_vino: 'Marcada como «No vino»', cancelada: 'Reserva cancelada', nueva: 'Vuelve a estar sin confirmar' };
    async function setEstado(r, estado, isUndo) {
      const before = r.estado;
      if (before === estado) return;
      if (!isUndo) st.prev.set(r.id, before);
      r.estado = estado;
      renderDay();
      try {
        const row = await db.setEstado(r.id, estado);
        if (row) Object.assign(r, row);
        if (!isUndo) toast(`${DONE_MSG[estado]}: ${r.nombre}.`, { action: 'Deshacer', onAction: () => setEstado(r, before, true) });
        afterChange();
      } catch (e) {
        r.estado = before;
        renderDay();
        handleError(e, () => setEstado(r, estado, isUndo));
      }
    }

    function afterChange() {
      if (st.fecha === today()) { st.today = st.rows; paintHome(); } else loadToday();
      clearTimeout(afterChange.t);
      afterChange.t = setTimeout(loadCounts, 800);
    }

    /* ---------- nueva / cambiar reserva ---------- */
    function openForm(r) {
      const isNew = !r;
      const nowH = `${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}`;
      const d = r ? Object.assign({}, r, { hora: hhmm(r.hora) }) : {
        local: st.local !== 'todos' ? st.local : (localStorage.getItem('panel-res-ultimo') || 'day'),
        fecha: st.fecha, hora: '', personas: 2, nombre: '', telefono: '', notas: '', mesa: '', nota_interna: '', origen: 'telefono'
      };
      let dayRows = st.fecha === d.fecha ? st.rows : null;
      const s = sheet({
        title: isNew ? 'Nueva reserva' : 'Cambiar reserva',
        size: 'md',
        body: `<form class="rf" id="rf" novalidate>
          <fieldset class="pe-block"><legend>Local</legend>
            <div class="loc-pick">${Object.entries(LOCALES).map(([k, L]) => `<button type="button" data-rl="${k}" style="--l:${L.color}"><i class="ldot"></i>${L.name}</button>`).join('')}</div>
          </fieldset>
          <div class="rf-row">
            <div class="field"><label for="rf-fecha">Día</label><input type="date" id="rf-fecha" class="input"></div>
            <div class="field"><span class="label" id="rf-pers-l">Personas</span>
              <div class="stepper stepper-lg" role="group" aria-labelledby="rf-pers-l">
                <button type="button" class="step" data-pers="-1" aria-label="Una persona menos">−</button>
                <input type="number" id="rf-pers" min="1" max="60" inputmode="numeric" aria-labelledby="rf-pers-l">
                <button type="button" class="step" data-pers="1" aria-label="Una persona más">+</button>
              </div>
            </div>
          </div>
          <fieldset class="pe-block"><legend>Hora</legend><div id="rf-hours" class="hours"></div></fieldset>
          <div class="field"><label for="rf-nombre">Nombre</label><input id="rf-nombre" class="input input-lg" maxlength="80" autocomplete="off" placeholder="Nombre de quien reserva"></div>
          <div class="field"><label for="rf-tel">Teléfono</label><input id="rf-tel" class="input" type="tel" inputmode="tel" maxlength="20" autocomplete="off" placeholder="612 345 678"></div>
          <div class="field"><label for="rf-notas">Alergias o peticiones <span class="opt">(si hay)</span></label><textarea id="rf-notas" class="input" rows="2" maxlength="300" placeholder="Por ejemplo: una persona celíaca, trona…"></textarea></div>
          <div class="rf-row">
            <div class="field"><label for="rf-mesa">Mesa <span class="opt">(si ya lo sabes)</span></label><input id="rf-mesa" class="input" maxlength="20" autocomplete="off" placeholder="Ej.: 7 o Terraza"></div>
            ${isNew ? `<div class="field"><span class="label">¿Cómo ha reservado?</span><div class="seg seg-full" id="rf-origen"><button type="button" data-o="telefono">Por teléfono</button><button type="button" data-o="local">En el local</button></div></div>` : ''}
          </div>
          <div class="field"><label for="rf-inota">Nota para el equipo <span class="opt">(el cliente no la ve)</span></label><textarea id="rf-inota" class="input" rows="2" maxlength="300"></textarea></div>
          <p class="field-error" id="rf-err" role="alert" hidden></p>
        </form>`,
        foot: `<button type="button" class="btn btn-ghost" data-sheet-close>Cancelar</button><button type="button" class="btn btn-primary btn-lg" id="rf-save">${isNew ? 'Guardar reserva' : 'Guardar cambios'}</button>`
      });
      const body = s.body;
      const f = (id) => body.querySelector(id);
      f('#rf-fecha').value = d.fecha;
      f('#rf-pers').value = d.personas;
      f('#rf-nombre').value = d.nombre;
      f('#rf-tel').value = d.telefono;
      f('#rf-notas').value = d.notas || '';
      f('#rf-mesa').value = d.mesa || '';
      f('#rf-inota').value = d.nota_interna || '';
      if (!r && !d.hora) {
        // hora más cercana a ahora si es para hoy (gente que llega sin reservar)
        const hs = horasReserva(d.local);
        d.hora = d.fecha === today() ? (hs.find((h) => horaKey(h) >= horaKey(nowH)) || '') : '';
      }

      const paintLoc = () => $$('[data-rl]', body).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rl === d.local)));
      const paintOrigen = () => $$('[data-o]', body).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.o === d.origen)));
      function paintHours() {
        const cfg = st.cfg && st.cfg.find((c) => c.local === d.local);
        const aforo = cfg ? cfg.aforo_franja : 0;
        const ocupado = {};
        (dayRows || []).filter((x) => x.local === d.local && x.estado !== 'cancelada' && x.id !== d.id)
          .forEach((x) => { const h = hhmm(x.hora); ocupado[h] = (ocupado[h] || 0) + x.personas; });
        const hs = horasReserva(d.local);
        if (d.hora && !hs.includes(d.hora)) hs.push(d.hora);
        const isToday = d.fecha === today();
        const part = (name, list) => list.length ? `<div class="hpart"><small>${name}</small><div class="hchips">${list.map((h) => {
          const libres = aforo ? aforo - (ocupado[h] || 0) : null;
          const full = libres != null && libres < (+d.personas || 1);
          const past = isToday && horaKey(h) + 30 < horaKey(nowH);
          return `<button type="button" class="hchip${full ? ' is-full' : ''}${past ? ' is-past' : ''}" data-h="${h}" aria-pressed="${h === d.hora}">${h}${libres != null && dayRows ? `<small>${full ? 'lleno' : libres + ' libres'}</small>` : ''}</button>`;
        }).join('')}</div></div>` : '';
        const sorted = hs.slice().sort((a, b) => horaKey(a) - horaKey(b));
        f('#rf-hours').innerHTML = part('Mediodía', sorted.filter((h) => horaKey(h) < 17 * 60)) +
          part('Noche', sorted.filter((h) => horaKey(h) >= 17 * 60 && horaKey(h) <= 24 * 60)) +
          part('Madrugada', sorted.filter((h) => horaKey(h) > 24 * 60));
      }
      async function loadDayRows() {
        if (d.fecha === st.fecha && st.rows) { dayRows = st.rows; paintHours(); return; }
        dayRows = null;
        paintHours();
        try { dayRows = await db.listReservas({ fecha: d.fecha }); } catch (e) { dayRows = null; }
        paintHours();
      }
      paintLoc(); paintOrigen(); paintHours();
      if (!dayRows) loadDayRows();

      body.addEventListener('click', (e) => {
        const l = e.target.closest('[data-rl]');
        if (l) { d.local = l.dataset.rl; paintLoc(); paintHours(); return; }
        const h = e.target.closest('[data-h]');
        if (h) { d.hora = h.dataset.h; paintHours(); err(''); return; }
        const o = e.target.closest('[data-o]');
        if (o) { d.origen = o.dataset.o; paintOrigen(); return; }
        const p = e.target.closest('[data-pers]');
        if (p) { d.personas = Math.min(60, Math.max(1, (+d.personas || 1) + +p.dataset.pers)); f('#rf-pers').value = d.personas; paintHours(); }
      });
      f('#rf-pers').addEventListener('input', (e) => { const v = parseInt(e.target.value, 10); if (v > 0) { d.personas = Math.min(60, v); paintHours(); } });
      f('#rf-pers').addEventListener('blur', (e) => { e.target.value = d.personas; });
      f('#rf-fecha').addEventListener('change', (e) => { if (e.target.value) { d.fecha = e.target.value; loadDayRows(); } });
      const err = (m) => { const el = f('#rf-err'); el.textContent = m; el.hidden = !m; };

      s.foot.querySelector('#rf-save').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        d.nombre = f('#rf-nombre').value.trim();
        d.telefono = f('#rf-tel').value.replace(/[^0-9+]/g, '').slice(0, 20);
        d.notas = f('#rf-notas').value.trim();
        d.mesa = f('#rf-mesa').value.trim();
        d.nota_interna = f('#rf-inota').value.trim();
        $$('.invalid', body).forEach((x) => x.classList.remove('invalid'));
        if (!d.hora) { err('Elige la hora.'); f('#rf-hours').scrollIntoView({ block: 'center' }); return; }
        if (d.nombre.length < 2) { err('Escribe el nombre.'); f('#rf-nombre').classList.add('invalid'); f('#rf-nombre').focus(); return; }
        if (d.telefono.replace('+', '').length < 6) { err('Escribe un teléfono para poder avisar si hace falta.'); f('#rf-tel').classList.add('invalid'); f('#rf-tel').focus(); return; }
        if (!(d.personas >= 1 && d.personas <= 60)) { err('Las personas tienen que ser entre 1 y 60.'); return; }
        err('');
        btn.disabled = true;
        btn.classList.add('loading');
        const payload = { id: r ? r.id : undefined, local: d.local, fecha: d.fecha, hora: d.hora, personas: +d.personas, nombre: d.nombre, telefono: d.telefono, notas: d.notas, mesa: d.mesa, nota_interna: d.nota_interna };
        if (isNew) { payload.origen = d.origen; payload.estado = 'confirmada'; payload.email = ''; }
        try {
          const row = await db.saveReserva(payload);
          localStorage.setItem('panel-res-ultimo', d.local);
          s.close(true);
          upsertLocal(row, isNew);
          const otherDay = row.fecha !== st.fecha;
          toast(isNew ? `Reserva apuntada: ${row.nombre}, ${row.personas} pers. a las ${hhmm(row.hora)}.` : 'Cambios guardados.', otherDay ? { action: 'Ver ese día', onAction: () => setFecha(row.fecha) } : {});
          afterChange();
        } catch (ex) {
          handleError(ex);
        } finally {
          btn.disabled = false;
          btn.classList.remove('loading');
        }
      });
      if (isNew) setTimeout(() => { if (!ctx.isPhone()) f('#rf-nombre').focus(); }, 80);
    }

    function upsertLocal(row, highlight) {
      if (!st.rows) return;
      const i = st.rows.findIndex((x) => x.id === row.id);
      if (row.fecha !== st.fecha) { if (i >= 0) st.rows.splice(i, 1); renderDay(); return; }
      if (i >= 0) st.rows[i] = row; else st.rows.push(row);
      if (highlight) st.fresh.add(row.id);
      renderDay();
    }

    /* ---------- reservas que llegan por la web al momento ---------- */
    function onLive({ type, row }) {
      if (!row) return;
      if (st.rows) {
        const i = st.rows.findIndex((x) => x.id === row.id);
        if (row.fecha === st.fecha) {
          if (i >= 0) st.rows[i] = Object.assign(st.rows[i], row);
          else { st.rows.push(row); if (type === 'INSERT') st.fresh.add(row.id); }
        } else if (i >= 0) st.rows.splice(i, 1);
        if (isVisible()) renderDay();
      }
      if (row.fecha === today()) {
        if (st.today) { const j = st.today.findIndex((x) => x.id === row.id); if (j >= 0) st.today[j] = row; else st.today.push(row); }
        if (st.rows && st.fecha === today()) st.today = st.rows;
        paintHome();
      }
      if (type === 'INSERT' && row.origen === 'web') {
        const L = LOCALES[row.local] || LOCALES.day;
        const cuando = row.fecha === today() ? 'hoy' : row.fecha === addDays(today(), 1) ? 'mañana' : DTF.short.format(parseYmd(row.fecha));
        toast(`Reserva nueva: ${row.nombre}, ${row.personas} pers., ${cuando} a las ${hhmm(row.hora)} (${L.name}).`, {
          type: 'info', duration: 9000, action: 'Ver',
          onAction: () => { location.hash = 'reservas'; setFecha(row.fecha); }
        });
        if (st.sound) chime();
        ctx.setNavDot('reservas', !isVisible());
      }
      clearTimeout(onLive.t);
      onLive.t = setTimeout(loadCounts, 1500);
    }

    let audio = null;
    function chime() {
      try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        const t = audio.currentTime + 0.02;
        [659, 880, 1047].forEach((fq, i) => {
          const o = audio.createOscillator();
          const g = audio.createGain();
          o.type = 'sine';
          o.frequency.value = fq;
          const s = t + i * 0.14;
          g.gain.setValueAtTime(0.0001, s);
          g.gain.exponentialRampToValueAtTime(0.13, s + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, s + 0.7);
          o.connect(g).connect(audio.destination);
          o.start(s);
          o.stop(s + 0.75);
        });
      } catch (e) { /* sin sonido */ }
    }

    /* ---------- ajustes por local ---------- */
    async function openSettings() {
      if (!st.cfg) { try { st.cfg = await db.getReservasConfig(); } catch (e) { handleError(e); return; } }
      const drafts = {};
      st.cfg.forEach((c) => { drafts[c.local] = JSON.parse(JSON.stringify(c)); drafts[c.local].cerrados = (c.cerrados || []).slice(); });
      let cur = st.local !== 'todos' && drafts[st.local] ? st.local : Object.keys(drafts)[0];
      const t = today();
      const s = sheet({
        title: 'Ajustes de reservas',
        size: 'md',
        body: `<div class="seg seg-full" id="cf-tabs">${Object.keys(drafts).map((k) => `<button type="button" data-cl="${k}"><i class="ldot" style="--l:${LOCALES[k].color}"></i>${LOCALES[k].name}</button>`).join('')}</div><div id="cf-body" class="cf"></div>`,
        foot: `<button type="button" class="btn btn-ghost" data-sheet-close>Cerrar</button><button type="button" class="btn btn-primary btn-lg" id="cf-save">Guardar ajustes</button>`
      });
      const body = s.body;
      function paint() {
        const c = drafts[cur];
        const L = LOCALES[cur];
        $$('[data-cl]', body).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cl === cur)));
        const futuros = c.cerrados.filter((x) => x >= t).sort();
        body.querySelector('#cf-body').innerHTML = `
          <label class="onoff-row${c.activa ? '' : ' is-off'}" for="cf-activa">
            <span class="onoff-ico" aria-hidden="true"></span>
            <span class="onoff-txt"><strong>${c.activa ? 'Se puede reservar por la web' : 'Reservas por la web apagadas'}</strong><small>${c.activa ? `Los clientes pueden reservar en ${esc(L.name)} desde la web.` : `La web no deja reservar en ${esc(L.name)}. Por teléfono sí podéis apuntar.`}</small></span>
            <input type="checkbox" role="switch" class="switch switch-lg" id="cf-activa" ${c.activa ? 'checked' : ''}>
          </label>
          <div class="setting">
            <div><span class="setting-title" id="cf-aforo-l">Personas que caben cada media hora</span><p class="setting-help">Cuando se llena una hora, la web ya no la ofrece.</p></div>
            <div class="stepper" role="group" aria-labelledby="cf-aforo-l"><button type="button" class="step" data-cf="aforo" data-d="-1" aria-label="Menos">−</button><input type="number" id="cf-aforo" min="1" max="500" inputmode="numeric" value="${c.aforo_franja}" aria-labelledby="cf-aforo-l"><button type="button" class="step" data-cf="aforo" data-d="1" aria-label="Más">+</button></div>
          </div>
          <div class="setting">
            <div><span class="setting-title" id="cf-max-l">Grupo más grande por la web</span><p class="setting-help">Si son más, tendrán que llamar.</p></div>
            <div class="stepper" role="group" aria-labelledby="cf-max-l"><button type="button" class="step" data-cf="max" data-d="-1" aria-label="Menos">−</button><input type="number" id="cf-max" min="1" max="60" inputmode="numeric" value="${c.max_personas}" aria-labelledby="cf-max-l"><button type="button" class="step" data-cf="max" data-d="1" aria-label="Más">+</button></div>
          </div>
          <div class="field cf-closed">
            <span class="label">Días cerrados <span class="opt">(festivos, vacaciones…)</span></span>
            <div class="closed-chips">${futuros.length ? futuros.map((x) => `<span class="cchip">${esc(cap(DTF.long.format(parseYmd(x))))}<button type="button" data-rm="${x}" aria-label="Quitar ${esc(x)}">${icon('x')}</button></span>`).join('') : '<span class="hint">Ninguno: se puede reservar todos los días.</span>'}</div>
            <div class="closed-add">
              <button type="button" class="btn btn-soft btn-sm" data-close-day="${t}" ${futuros.includes(t) ? 'disabled' : ''}>Cerrar hoy</button>
              <button type="button" class="btn btn-soft btn-sm" data-close-day="${addDays(t, 1)}" ${futuros.includes(addDays(t, 1)) ? 'disabled' : ''}>Cerrar mañana</button>
              <label class="btn btn-soft btn-sm file-btn">${icon('calendar')}Otro día<input type="date" id="cf-date" min="${t}" aria-label="Elegir día cerrado"></label>
            </div>
          </div>
          <div class="field">
            <label for="cf-aviso">Aviso en el formulario de la web <span class="opt">(opcional)</span></label>
            <textarea id="cf-aviso" class="input" rows="2" maxlength="200" placeholder="Por ejemplo: en agosto cerramos los lunes.">${esc(c.aviso || '')}</textarea>
          </div>`;
        const b = body.querySelector('#cf-body');
        b.querySelector('#cf-activa').addEventListener('change', (e) => { c.activa = e.target.checked; paint(); });
        b.querySelector('#cf-aforo').addEventListener('change', (e) => { c.aforo_franja = Math.min(500, Math.max(1, parseInt(e.target.value, 10) || 1)); e.target.value = c.aforo_franja; });
        b.querySelector('#cf-max').addEventListener('change', (e) => { c.max_personas = Math.min(60, Math.max(1, parseInt(e.target.value, 10) || 1)); e.target.value = c.max_personas; });
        b.querySelector('#cf-aviso').addEventListener('input', (e) => { c.aviso = e.target.value; });
        b.querySelector('#cf-date').addEventListener('change', (e) => { const v = e.target.value; if (v && !c.cerrados.includes(v)) { c.cerrados.push(v); paint(); } });
      }
      body.addEventListener('click', (e) => {
        const di = e.target.closest('#cf-date');
        if (di && di.showPicker) { try { di.showPicker(); } catch (er) { /* ya abierto */ } }
        const tab = e.target.closest('[data-cl]');
        if (tab) { cur = tab.dataset.cl; paint(); return; }
        const c = drafts[cur];
        const stp = e.target.closest('[data-cf]');
        if (stp) {
          const d = +stp.dataset.d;
          if (stp.dataset.cf === 'aforo') { c.aforo_franja = Math.min(500, Math.max(1, c.aforo_franja + d)); body.querySelector('#cf-aforo').value = c.aforo_franja; }
          else { c.max_personas = Math.min(60, Math.max(1, c.max_personas + d)); body.querySelector('#cf-max').value = c.max_personas; }
          return;
        }
        const rm = e.target.closest('[data-rm]');
        if (rm) { c.cerrados = c.cerrados.filter((x) => x !== rm.dataset.rm); paint(); return; }
        const cd = e.target.closest('[data-close-day]');
        if (cd && !c.cerrados.includes(cd.dataset.closeDay)) { c.cerrados.push(cd.dataset.closeDay); paint(); }
      });
      paint();
      s.foot.querySelector('#cf-save').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const changed = Object.keys(drafts).filter((k) => {
          const a = drafts[k];
          const o = st.cfg.find((x) => x.local === k);
          a.cerrados = a.cerrados.filter((x) => x >= t).sort();
          a.aviso = String(a.aviso || '').trim().slice(0, 200);
          return JSON.stringify([a.activa, a.aforo_franja, a.max_personas, a.cerrados, a.aviso]) !==
            JSON.stringify([o.activa, o.aforo_franja, o.max_personas, (o.cerrados || []).filter((x) => x >= t).sort(), o.aviso || '']);
        });
        if (!changed.length) { s.close(); return; }
        btn.disabled = true;
        btn.classList.add('loading');
        try {
          for (const k of changed) {
            const row = await db.saveReservasConfig(drafts[k]);
            const i = st.cfg.findIndex((x) => x.local === k);
            st.cfg[i] = row;
          }
          s.close(true);
          toast(changed.length === 1 ? `Ajustes de ${LOCALES[changed[0]].name} guardados.` : 'Ajustes guardados.');
          renderNotice();
        } catch (ex) {
          handleError(ex);
        } finally {
          btn.disabled = false;
          btn.classList.remove('loading');
        }
      });
    }

    /* ---------- imprimir el día ---------- */
    function printDay() {
      const rows = visible().filter(ACTIVE).sort(sortRes);
      const area = document.getElementById('print-area');
      const locName = st.local === 'todos' ? 'Todos los locales' : LOCALES[st.local].full;
      const pers = rows.reduce((s, r) => s + r.personas, 0);
      area.innerHTML = `<h1>Reservas · ${esc(fmtFecha(st.fecha))}</h1><p>${esc(locName)} · ${rows.length} reservas · ${pers} personas</p>
        ${rows.length ? `<table><thead><tr><th></th><th>Hora</th><th>Pers.</th><th>Nombre</th><th>Teléfono</th>${st.local === 'todos' ? '<th>Local</th>' : ''}<th>Mesa</th><th>Notas</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td class="pbox">${r.estado === 'sentada' ? '✓' : ''}</td><td><b>${hhmm(r.hora)}</b></td><td><b>${r.personas}</b></td><td>${esc(r.nombre)}${r.estado === 'nueva' ? ' <i>(sin confirmar)</i>' : ''}</td><td>${esc(telShow(r.telefono))}</td>${st.local === 'todos' ? `<td>${esc(LOCALES[r.local].name)}</td>` : ''}<td>${esc(r.mesa || '')}</td><td>${esc([r.notas, r.nota_interna].filter(Boolean).join(' · '))}</td></tr>`).join('')}
        </tbody></table>` : '<p>No hay reservas.</p>'}
        <p class="pfoot">Impreso el ${esc(DTF.long.format(new Date()))} a las ${esc(DTF.time.format(new Date()))}</p>`;
      window.print();
    }

    /* ---------- rutas ---------- */
    function route(sub) {
      ctx.setNavDot('reservas', false);
      if (!st.built) build();
      else { renderDay(); if (st.fecha === today()) loadDay(true); }
      if (sub === 'nueva') {
        history.replaceState(null, '', '#reservas');
        openForm(null);
      }
    }

    db.onReserva(onLive);
    loadToday();
    // a medianoche "Hoy" cambia
    setInterval(() => { if (isVisible() && st.rows) renderDay(); paintHome(); }, 60000);
    return { route, refresh };
  }

  window.PanelReservas = PanelReservas;
})();
