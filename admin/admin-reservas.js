/*
 * Panel de Quim · Reservas: la agenda para el equipo, pensada para el móvil.
 * admin.js la arranca con window.PanelReservas(ctx) y usa route(sub) y refresh(quiet).
 * La usan los dos paneles: el de Quim (/admin) y el del equipo (/emp). ctx.phrase(), si está, da una frase para los vacíos.
 * Datos: supabase/reservas.sql (tablas reservas y reservas_config), a través de admin-data.js.
 *
 * Pasos en pantalla: 1) restaurante  2) día  3) lista por horas.  Arriba, el buscador "¿Tiene reserva?".
 * Estados: confirmada (= reservada; "nueva" se trata igual) → sentada ("ha llegado") | cancelada. "no_vino" se ve como cancelada.
 */
(function () {
  'use strict';

  const LOCALES = {
    day: { name: 'Day', full: 'The Cube Day', color: '#1b43b7', logo: '/img/logo-day.webp' },
    fusion: { name: 'Fusion', full: 'The Cube Fusion', color: '#ac1616', logo: '/img/logo-fusion.webp' },
    font: { name: 'de la Font', full: 'The Cube de la Font', color: '#c48a12', logo: '/img/logo-font.webp' }
  };
  const ACTIVE = (r) => r.estado !== 'cancelada' && r.estado !== 'no_vino';
  // Peticiones (las de la web llegan como "Cumpleaños, Trona. texto libre")
  const NOTE_TAGS = [
    { re: /cumplea|\bcumple\b|tarta/i, ico: 'cake', label: 'Cumpleaños' },
    { re: /silla de ruedas|movilidad reducida/i, ico: 'wheelchair', label: 'Silla de ruedas' },
    { re: /carrito/i, ico: 'stroller', label: 'Carrito de bebé' },
    { re: /trona/i, ico: 'highchair', label: 'Trona' },
    { re: /cel[ií]ac|gluten/i, ico: 'wheat-off', label: 'Sin gluten', alert: true },
    { re: /frutos secos|cacahuete|nuez|nueces|almendra/i, ico: 'nut', label: 'Frutos secos', alert: true },
    { re: /vegan/i, ico: 'sprout', label: 'Vegano' },
    { re: /vegetarian/i, ico: 'leaf', label: 'Vegetariano' },
    { re: /alerg|intoler|lactosa|marisco|huevo|marisc/i, ico: 'alert', label: 'Alergia', alert: true }
  ];
  const WEB_TAGS = ['celíaco', 'vegetariano', 'vegano', 'alergia a frutos secos', 'carrito de bebé', 'trona', 'silla de ruedas', 'cumpleaños'];
  function parseNotas(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    const i = t.indexOf('. ');
    const head = (i >= 0 ? t.slice(0, i) : t).replace(/\.$/, '');
    const parts = head.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    const fromWeb = parts.length > 0 && parts.every((p) => WEB_TAGS.includes(p));
    const rest = fromWeb ? (i >= 0 ? t.slice(i + 2).trim() : '') : t;
    let tags = NOTE_TAGS.filter((x) => x.re.test(fromWeb ? head : t));
    if (tags.some((x) => x.alert && x.ico !== 'alert')) tags = tags.filter((x) => x.ico !== 'alert');
    return { tags, rest, fromWeb, alert: tags.some((x) => x.alert) };
  }
  // Lunes primero; el valor es el de getDay() (0 = domingo), igual que reservas_config.cerrados_semana
  const SEMANA = [[1, 'L', 'lunes'], [2, 'M', 'martes'], [3, 'X', 'miércoles'], [4, 'J', 'jueves'], [5, 'V', 'viernes'], [6, 'S', 'sábado'], [0, 'D', 'domingo']];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  const pad2 = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const today = () => ymd(new Date());
  const hhmm = (h) => String(h || '').slice(0, 5);
  const nowHM = () => `${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}`;
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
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
    const { db, root, homeCard, toast, ask, esc, icon, handleError, sheet, menu, DTF, cap } = ctx;
    const { horasReserva, horaKey, sortRes } = window.PanelData;
    const $ = (s, r = root) => r.querySelector(s);
    const $$ = (s, r = root) => Array.from(r.querySelectorAll(s));

    const st = {
      fecha: today(),
      local: localStorage.getItem('panel-res-local') || 'day',
      rows: null,            // reservas del día elegido (los tres locales)
      error: null,
      cfg: null,
      today: null,           // reservas de hoy (para Inicio)
      fresh: new Set(),      // recién llegadas (se resaltan)
      q: '',                 // buscador
      search: null,          // reservas de los próximos días para buscar
      showOff: false,
      sound: localStorage.getItem('panel-res-sonido') === '1',
      built: false,
      seq: 0
    };
    if (!LOCALES[st.local] && st.local !== 'todos') st.local = 'day';

    const fmtFecha = (s) => {
      const t = today();
      const base = DTF.long.format(parseYmd(s));
      if (s === t) return 'Hoy, ' + base;
      if (s === addDays(t, 1)) return 'Mañana, ' + base;
      if (s === addDays(t, -1)) return 'Ayer, ' + base;
      return cap(base);
    };
    const shortFecha = (s) => {
      const t = today();
      if (s === t) return 'Hoy';
      if (s === addDays(t, 1)) return 'Mañana';
      return cap(DTF.short.format(parseYmd(s)).replace('.', ''));
    };
    const visible = () => (st.rows || []).filter((r) => st.local === 'todos' || r.local === st.local);
    const isVisible = () => st.built && !root.closest('.view').hidden;
    const cfgOf = (l) => st.cfg && st.cfg.find((c) => c.local === l);
    const cerrado = (l, f) => {
      const c = cfgOf(l);
      if (!c) return false;
      return (c.cerrados || []).includes(f) || (c.cerrados_semana || []).includes(parseYmd(f).getDay());
    };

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
    async function loadToday() {
      try { st.today = await db.listReservas({ fecha: today() }); st.todayErr = false; } catch (e) { st.today = null; st.todayErr = true; }
      paintHome();
    }
    async function loadCfg() {
      try { st.cfg = await db.getReservasConfig(); } catch (e) { st.cfg = null; }
      if (isVisible()) renderDay();
    }
    async function loadSearch() {
      if (st.search || st.searchLoading) return;
      st.searchLoading = true;
      try { st.search = await db.listReservas({ desde: addDays(today(), -1), hasta: addDays(today(), 120) }); } catch (e) { st.search = []; handleError(e); }
      st.searchLoading = false;
      if (st.q) renderDay();
    }
    function refresh(quiet) {
      loadToday();
      st.search = null;
      if (st.built) { loadDay(quiet); loadCfg(); }
    }

    /* ---------- tarjeta de Inicio ---------- */
    function paintHome() {
      if (!homeCard) return;
      const num = homeCard.querySelector('[data-home="res-num"]');
      const sub = homeCard.querySelector('[data-home="res-sub"]');
      if (!st.today) { num.textContent = st.todayErr ? 'Sin activar' : '…'; sub.textContent = st.todayErr ? 'Falta preparar la base de datos' : ''; return; }
      const act = st.today.filter(ACTIVE);
      const pers = act.reduce((s, r) => s + r.personas, 0);
      num.textContent = act.length ? `${act.length} ${act.length === 1 ? 'reserva' : 'reservas'} · ${pers} pers.` : 'Ninguna todavía';
      const nowK = horaKey(nowHM());
      const next = act.filter((r) => r.estado !== 'sentada' && horaKey(r.hora) >= nowK - 15).sort(sortRes)[0];
      sub.textContent = next ? `Próxima: ${hhmm(next.hora)} · ${next.nombre} (${LOCALES[next.local] ? LOCALES[next.local].name : ''})` : act.length ? 'Ya han llegado todas' : 'Toca para verlas';
    }

    /* ---------- pantalla ---------- */
    function build() {
      st.built = true;
      root.innerHTML = `
        <header class="view-head res-head">
          <h1 id="h-reservas">Reservas</h1>
          <div class="head-actions">
            <button class="btn btn-primary res-new" type="button" data-new>${icon('plus')}<span>Nueva reserva</span></button>
            <button class="icon-btn" type="button" id="res-more" aria-haspopup="menu" aria-expanded="false" aria-label="Más opciones">${icon('dots')}</button>
          </div>
        </header>
        <div class="res-layout">
          <div class="res-ctrl">
            <label class="res-search">${icon('search')}
              <input type="search" id="res-q" placeholder="¿Tiene reserva? Busca nombre o teléfono" autocomplete="off" enterkeyhint="search" aria-label="Buscar una reserva por nombre, teléfono o código">
              <button type="button" class="res-q-x" id="res-q-x" aria-label="Borrar búsqueda" hidden>${icon('x')}</button>
            </label>
            <div class="res-steps">
              <p class="res-step">Restaurante</p>
              <div class="loc-cards" role="group" aria-label="Restaurante">
                ${Object.entries(LOCALES).map(([k, L]) => `<button type="button" class="loc-card" data-l="${k}" style="--l:${L.color}"><img src="${L.logo}" alt="" width="48" height="48"><span>${L.name}</span></button>`).join('')}
              </div>
              <button type="button" class="loc-all" data-l="todos">Ver los tres a la vez</button>
              <p class="res-step">Día</p>
              <div class="day-btns">
                <button type="button" data-day="0">Hoy</button>
                <button type="button" data-day="1">Mañana</button>
                <button type="button" class="cal-btn" id="res-cal">${icon('calendar')}<span>Calendario</span></button>
              </div>
            </div>
          </div>
          <div class="res-main">
            <div class="res-title" id="res-title"></div>
            <div id="res-notice"></div>
            <div id="res-list" class="res-list" aria-live="polite"></div>
          </div>
        </div>`;
      root.addEventListener('click', onClick);
      const q = $('#res-q');
      q.addEventListener('input', () => {
        st.q = q.value.trim();
        $('#res-q-x').hidden = !q.value;
        if (st.q.length >= 2) loadSearch();
        renderDay();
      });
      q.addEventListener('keydown', (e) => { if (e.key === 'Escape') clearSearch(); });
      $('#res-q-x').addEventListener('click', () => { clearSearch(); q.focus(); });
      $('#res-more').addEventListener('click', (e) => {
        menu(e.currentTarget, [
          { label: 'Ajustes de reservas', icon: 'gear', run: openSettings },
          { label: 'Imprimir la lista del día', icon: 'print', run: printDay },
          { label: st.sound ? 'Quitar el sonido de aviso' : 'Sonido al llegar una reserva', icon: st.sound ? 'sound-off' : 'sound', run: toggleSound }
        ]);
      });
      renderDay();
      loadDay();
      loadCfg();
    }

    function clearSearch() {
      st.q = '';
      $('#res-q').value = '';
      $('#res-q-x').hidden = true;
      renderDay();
    }

    function toggleSound() {
      st.sound = !st.sound;
      localStorage.setItem('panel-res-sonido', st.sound ? '1' : '0');
      if (st.sound) chime();
      toast(st.sound ? 'Sonará un aviso cuando llegue una reserva por la web.' : 'Sonido de aviso quitado.', { type: 'info' });
    }

    function setFecha(f) {
      if (!f) return;
      if (f !== st.fecha) {
        st.fecha = f;
        st.rows = null;
        loadDay();
      }
      renderDay();
    }
    function setLocal(l) {
      st.local = l;
      localStorage.setItem('panel-res-local', l);
      renderDay();
    }

    function renderDay() {
      if (!st.built) return;
      const t = today();
      $$('.loc-card').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === st.local)));
      $('.loc-all').setAttribute('aria-pressed', String(st.local === 'todos'));
      $$('[data-day]').forEach((b) => b.setAttribute('aria-pressed', String(addDays(t, +b.dataset.day) === st.fecha)));
      const other = st.fecha !== t && st.fecha !== addDays(t, 1);
      $('#res-cal').setAttribute('aria-pressed', String(other));
      $('#res-cal span').textContent = other ? shortFecha(st.fecha) : 'Calendario';
      $('.res-steps').classList.toggle('is-dim', !!st.q);
      if (st.q) { renderSearch(); return; }

      const title = $('#res-title');
      const list = $('#res-list');
      const where = st.local === 'todos' ? 'Los tres restaurantes' : LOCALES[st.local].full;
      if (st.error && !st.rows) {
        title.innerHTML = `<h2>${esc(fmtFecha(st.fecha))}</h2>`;
        $('#res-notice').innerHTML = '';
        list.innerHTML = `<div class="card empty-card">${icon('alert', 'i empty-ico')}<h2>No se pueden ver las reservas</h2><p>${esc(st.error.friendly)}</p><button class="btn btn-primary" type="button" data-act="retry">Reintentar</button></div>`;
        return;
      }
      if (!st.rows) {
        title.innerHTML = `<h2>${esc(fmtFecha(st.fecha))}</h2><p>${esc(where)}</p>`;
        $('#res-notice').innerHTML = '';
        list.innerHTML = '<div class="card empty-card"><div class="loader" aria-label="Cargando"></div></div>';
        return;
      }
      const rows = visible();
      const act = rows.filter(ACTIVE);
      const pers = act.reduce((s, r) => s + r.personas, 0);
      const llegados = act.filter((r) => r.estado === 'sentada').length;
      title.innerHTML = `<h2>${esc(fmtFecha(st.fecha))}</h2>
        <p><span class="res-where">${esc(where)}</span> · <strong>${act.length} ${act.length === 1 ? 'reserva' : 'reservas'} · ${pers} personas</strong>${llegados ? ` · ${llegados} ${llegados === 1 ? 'ha llegado' : 'han llegado'}` : ''}</p>`;
      renderNotice();

      if (!rows.length) {
        list.innerHTML = `<div class="card empty-card empty-res">${icon('calendar', 'i empty-ico')}<h2>No hay reservas</h2>
          <p>${st.fecha < t ? 'Ese día no hubo reservas aquí.' : 'Cuando alguien reserve por la web, saldrá aquí al momento.'}</p>
          ${ctx.phrase ? `<p class="soul-line">${esc(ctx.phrase(1))}</p>` : ''}</div>`;
        return;
      }
      const nowK = horaKey(nowHM());
      const nowLine = `<li class="now-line" aria-hidden="true"><span>Ahora · ${nowHM()}</span></li>`;
      let html = '';
      if (st.fecha === t && act.some((r) => r.estado !== 'sentada')) html += `<p class="res-tip">${icon('arrive')}Toca el círculo cuando llegue el cliente.</p>`;
      let items = '';
      let nowShown = st.fecha !== t;
      act.slice().sort(sortRes).forEach((r) => {
        if (!nowShown && horaKey(r.hora) > nowK) { nowShown = true; items += nowLine; }
        items += card(r);
      });
      if (!nowShown && act.length) items += nowLine;
      if (items) html += `<ul class="rlist">${items}</ul>`;
      if (!act.length) html += '<p class="empty-line center">No queda ninguna reserva activa.</p>';
      const off = rows.filter((r) => !ACTIVE(r));
      if (off.length) html += `<details class="off-fold"${st.showOff ? ' open' : ''}><summary>Canceladas (${off.length})</summary><ul class="rlist">${off.sort(sortRes).map((r) => card(r)).join('')}</ul></details>`;
      list.innerHTML = html;
      const fold = $('.off-fold', list);
      if (fold) fold.addEventListener('toggle', () => { st.showOff = fold.open; });
      st.fresh.clear();
    }

    function renderNotice() {
      const box = $('#res-notice');
      if (!st.cfg) { box.innerHTML = ''; return; }
      const locs = st.local === 'todos' ? Object.keys(LOCALES) : [st.local];
      const msgs = [];
      locs.forEach((k) => {
        const c = cfgOf(k);
        if (!c) return;
        if (!c.activa) msgs.push(`${LOCALES[k].name}: la web no deja reservar ahora.`);
        else if (cerrado(k, st.fecha)) msgs.push(`${LOCALES[k].name}: este día está cerrado para reservas por la web.`);
      });
      box.innerHTML = msgs.length ? `<p class="note note-warn">${icon('alert')}<span>${msgs.map(esc).join('<br>')}</span></p>` : '';
    }

    function renderSearch() {
      const title = $('#res-title');
      const list = $('#res-list');
      $('#res-notice').innerHTML = '';
      const q = st.q;
      title.innerHTML = `<h2>Buscando «${esc(q)}»</h2><p>En las reservas de hoy y de los próximos días, de los tres restaurantes.</p>`;
      if (q.length < 2) { list.innerHTML = '<p class="empty-line">Escribe al menos 2 letras o números.</p>'; return; }
      if (!st.search) { list.innerHTML = '<div class="card empty-card"><div class="loader" aria-label="Buscando"></div></div>'; return; }
      const nq = norm(q);
      const digits = q.replace(/\D/g, '');
      const code = q.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^R(?=[A-Z0-9]{5}$)/, '');
      const res = st.search.filter((r) =>
        norm(r.nombre).includes(nq) ||
        (digits.length >= 3 && String(r.telefono || '').replace(/\D/g, '').includes(digits)) ||
        (code.length >= 3 && String(r.codigo || '').replace('-', '').includes(code))
      ).sort((a, b) => (ACTIVE(b) - ACTIVE(a)) || sortRes(a, b)).slice(0, 40);
      list.innerHTML = res.length
        ? `<ul class="rlist">${res.map((r) => card(r, true)).join('')}</ul>`
        : `<div class="card empty-card">${icon('search', 'i empty-ico')}<h2>No hay ninguna reserva así</h2><p>Prueba con otra parte del nombre o con el teléfono.</p><button class="btn btn-primary" type="button" data-new>${icon('plus')}Nueva reserva</button></div>`;
    }

    function notesLine(r) {
      const n = parseNotas(r.notas);
      if (!n) return '';
      const tags = n.tags.map((x) => n.fromWeb
        ? `<span class="ntag">${icon(x.ico)}${esc(x.label)}</span>`
        : `<span class="ntag ntag-ico" title="${esc(x.label)}">${icon(x.ico)}</span>`).join('');
      const text = n.rest ? `<span class="ntext">${esc(n.rest)}</span>` : '';
      return `<p class="rc-note${n.alert ? ' is-alert' : ''}">${tags || icon('chat')}${text}</p>`;
    }

    function card(r, withDate) {
      const L = LOCALES[r.local] || LOCALES.day;
      const off = !ACTIVE(r);
      const here = r.estado === 'sentada';
      const canArrive = !off && r.fecha <= today() && r.fecha >= addDays(today(), -1);
      const showLocal = withDate || st.local === 'todos';
      const extra = [r.mesa ? `Mesa ${esc(r.mesa)}` : '', showLocal ? `<span class="rc-loc" style="--l:${L.color}">${esc(L.name)}</span>` : '', off ? `<span class="rc-off">${r.estado === 'no_vino' ? 'No vino' : 'Cancelada'}</span>` : ''].filter(Boolean);
      return `<li class="rcard${here ? ' is-here' : ''}${off ? ' is-off' : ''}${st.fresh.has(r.id) ? ' is-fresh' : ''}" data-id="${esc(r.id)}">
        <div class="rc-lead">
          ${withDate ? `<span class="rc-day">${esc(shortFecha(r.fecha))}</span>` : ''}
          <span class="rc-hour">${hhmm(r.hora)}</span>
          <span class="rc-pax" aria-label="${r.personas} ${r.personas === 1 ? 'persona' : 'personas'}"><b>${r.personas}</b>${icon('user')}</span>
        </div>
        <div class="rc-body">
          <p class="rc-name">${esc(r.nombre)}</p>
          <p class="rc-line"><a class="rc-tel" href="${esc(telHref(r.telefono))}">${icon('call')}${esc(telShow(r.telefono))}</a>${extra.length ? `<span class="rc-extra">${extra.join(' · ')}</span>` : ''}</p>
          ${notesLine(r)}
          ${r.nota_interna ? `<p class="rc-inote">${icon('pen')}<span>${esc(r.nota_interna)}</span></p>` : ''}
        </div>
        <div class="rc-side">
          ${canArrive ? `<button type="button" class="arrive" data-act="llega" aria-pressed="${here}" title="${here ? 'Ha llegado (toca para deshacer)' : 'Marcar que ha llegado'}" aria-label="${here ? `${esc(r.nombre)} ya ha llegado. Toca para deshacer` : `Marcar que ${esc(r.nombre)} ha llegado`}">${icon('arrive')}</button>` : ''}
          <button type="button" class="rc-more" data-act="more" aria-haspopup="menu" aria-expanded="false" aria-label="Más opciones de la reserva de ${esc(r.nombre)}">${icon('dots')}</button>
        </div>
      </li>`;
    }

    function waLink(r) {
      const L = LOCALES[r.local] || LOCALES.day;
      const nombre = String(r.nombre || '').split(' ')[0];
      const dia = DTF.long.format(parseYmd(r.fecha));
      const msg = `Hola ${nombre}, te escribimos de ${L.full} por tu reserva para ${r.personas} ${r.personas === 1 ? 'persona' : 'personas'} el ${dia} a las ${hhmm(r.hora)}.`;
      return `https://wa.me/${waNumber(r.telefono)}?text=${encodeURIComponent(msg)}`;
    }

    /* ---------- clics ---------- */
    const findRow = (id) => (st.rows || []).find((x) => String(x.id) === id) || (st.search || []).find((x) => String(x.id) === id);
    function onClick(e) {
      if (e.target.closest('[data-new]')) { openForm(null); return; }
      const lb = e.target.closest('[data-l]');
      if (lb) { setLocal(lb.dataset.l); if (st.q) clearSearch(); return; }
      const day = e.target.closest('[data-day]');
      if (day) { if (st.q) clearSearch(); setFecha(addDays(today(), +day.dataset.day)); return; }
      if (e.target.closest('#res-cal')) { openCalendar(); return; }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'retry') { st.error = null; renderDay(); loadDay(); return; }
      const li = b.closest('.rcard');
      const r = li && findRow(li.dataset.id);
      if (!r) return;
      if (act === 'llega') setEstado(r, r.estado === 'sentada' ? 'confirmada' : 'sentada');
      else if (act === 'more') {
        const items = [{ label: 'Cambiar', icon: 'pen', run: () => openForm(r) }, { label: 'WhatsApp', icon: 'whatsapp', run: () => window.open(waLink(r), '_blank', 'noopener') }, { label: `Llamar · ${telShow(r.telefono)}`, icon: 'call', run: () => { location.href = telHref(r.telefono); } }];
        if (ACTIVE(r)) items.push({ label: 'Cancelar la reserva', icon: 'ban', danger: true, run: () => cancelar(r) });
        else items.push({ label: 'Recuperar la reserva', icon: 'undo', run: () => setEstado(r, 'confirmada') });
        items.push({ label: 'Eliminar para siempre', icon: 'trash', danger: true, run: () => eliminar(r) });
        menu(b, items);
      }
    }

    async function cancelar(r) {
      const ok = await ask({
        title: `¿Cancelar la reserva de ${r.nombre}?`,
        text: `${r.personas} ${r.personas === 1 ? 'persona' : 'personas'}, ${shortFecha(r.fecha).toLowerCase()} a las ${hhmm(r.hora)} en ${LOCALES[r.local].name}. Se libera el sitio.`,
        options: [{ value: '', label: 'No, dejarla', kind: 'ghost' }, { value: 'ok', label: 'Sí, cancelar', kind: 'danger' }]
      });
      if (ok === 'ok') setEstado(r, 'cancelada');
    }

    // Borrarla del todo (para pruebas o reservas repetidas). No se puede deshacer: una confirmación.
    async function eliminar(r) {
      const ok = await ask({
        title: `¿Eliminar la reserva de ${r.nombre}?`,
        text: 'Se borra del todo y no se puede recuperar. Si el cliente solo no viene, mejor «Cancelar».',
        options: [{ value: '', label: 'No', kind: 'ghost' }, { value: 'ok', label: 'Eliminar', kind: 'danger' }]
      });
      if (ok !== 'ok') return;
      try {
        await db.deleteReserva(r.id);
        dropLocal(r.id);
        toast(`Reserva eliminada: ${r.nombre}.`);
      } catch (e) {
        handleError(e, () => eliminar(r));
      }
    }
    function dropLocal(id) {
      const out = (l) => { if (!l) return; const i = l.findIndex((x) => String(x.id) === String(id)); if (i >= 0) l.splice(i, 1); };
      out(st.rows); out(st.search); out(st.today);
      if (isVisible()) renderDay();
      paintHome();
    }

    const DONE_MSG = { sentada: 'Ha llegado', cancelada: 'Reserva cancelada', confirmada: 'Reserva activa otra vez' };
    async function setEstado(r, estado, isUndo) {
      const before = r.estado;
      if (before === estado) return;
      const copies = [st.rows, st.search, st.today].map((l) => (l || []).find((x) => x.id === r.id)).filter(Boolean);
      const apply = (v) => { r.estado = v; copies.forEach((x) => { x.estado = v; }); };
      apply(estado);
      renderDay();
      paintHome();
      try {
        const row = await db.setEstado(r.id, estado);
        if (row) { Object.assign(r, row); copies.forEach((x) => Object.assign(x, row)); }
        // marcar "ha llegado" y quitarlo es un toque: solo se ofrece deshacer al cancelar o recuperar
        if (!isUndo && estado !== 'sentada' && !(before === 'sentada' && estado === 'confirmada')) {
          toast(`${DONE_MSG[estado] || 'Hecho'}: ${r.nombre}.`, { action: 'Deshacer', onAction: () => setEstado(r, before, true) });
        }
        paintHome();
      } catch (e) {
        apply(before);
        renderDay();
        handleError(e, () => setEstado(r, estado, isUndo));
      }
    }

    /* ---------- calendario ---------- */
    // calendar(el, { month: 'YYYY-MM-01', isSel(f), counts: {f: n}, closed(f), onPick(f), onMonth(m) })
    function calendar(el, o) {
      const first = parseYmd(o.month);
      const y = first.getFullYear();
      const m = first.getMonth();
      const lead = (first.getDay() + 6) % 7;
      const days = new Date(y, m + 1, 0).getDate();
      const t = today();
      let cells = '';
      for (let i = 0; i < lead; i++) cells += '<span></span>';
      for (let d = 1; d <= days; d++) {
        const f = `${y}-${pad2(m + 1)}-${pad2(d)}`;
        const n = o.counts ? o.counts[f] : 0;
        const cls = ['cday', f === t ? 'is-today' : '', f < t ? 'is-past' : '', o.isSel(f) ? 'is-sel' : '', o.closed && o.closed(f) ? 'is-closed' : '', o.mixed && o.mixed(f) ? 'is-mixed' : ''].join(' ');
        cells += `<button type="button" class="${cls}" data-f="${f}" aria-pressed="${o.isSel(f)}" aria-label="${esc(cap(DTF.long.format(parseYmd(f))))}${n ? `, ${n} reservas` : ''}${o.closed && o.closed(f) ? ', cerrado' : ''}"><b>${d}</b>${n ? `<small>${n}</small>` : '<small></small>'}</button>`;
      }
      el.innerHTML = `<div class="cal">
        <div class="cal-head">
          <button type="button" class="icon-btn" data-m="-1" aria-label="Mes anterior">${icon('left')}</button>
          <strong>${cap(MESES[m])} ${y}</strong>
          <button type="button" class="icon-btn" data-m="1" aria-label="Mes siguiente">${icon('right')}</button>
        </div>
        <div class="cal-grid">${SEMANA.map((x) => `<span class="cal-wd" aria-hidden="true">${x[1]}</span>`).join('')}${cells}</div>
      </div>`;
      el.onclick = (e) => {
        const mb = e.target.closest('[data-m]');
        if (mb) { const nm = new Date(y, m + +mb.dataset.m, 1, 12); o.onMonth(ymd(nm)); return; }
        const db2 = e.target.closest('[data-f]');
        if (db2) o.onPick(db2.dataset.f);
      };
    }
    const monthOf = (f) => f.slice(0, 8) + '01';

    function openCalendar() {
      let month = monthOf(st.fecha);
      let counts = {};
      const s = sheet({
        title: 'Elige el día',
        size: 'sm',
        body: '<div id="cal-box"></div><p class="hint center cal-hint">El número pequeño son las reservas de ese día.</p>',
        foot: `<button type="button" class="btn btn-soft" data-today>Ir a hoy</button><button type="button" class="btn btn-ghost" data-sheet-close>Cerrar</button>`
      });
      const box = s.body.querySelector('#cal-box');
      const paint = () => calendar(box, {
        month, counts,
        isSel: (f) => f === st.fecha,
        closed: st.local !== 'todos' ? (f) => cerrado(st.local, f) : null,
        onPick: (f) => { s.close(true); if (st.q) clearSearch(); setFecha(f); },
        onMonth: (m) => { month = m; counts = {}; paint(); loadCounts(); }
      });
      async function loadCounts() {
        const m0 = month;
        const last = ymd(new Date(parseYmd(m0).getFullYear(), parseYmd(m0).getMonth() + 1, 0, 12));
        try {
          const rows = await db.listReservas({ desde: m0, hasta: last, local: st.local });
          if (m0 !== month) return;
          counts = {};
          rows.filter(ACTIVE).forEach((r) => { counts[r.fecha] = (counts[r.fecha] || 0) + 1; });
          paint();
        } catch (e) { /* el calendario funciona sin números */ }
      }
      paint();
      loadCounts();
      s.foot.querySelector('[data-today]').addEventListener('click', () => { s.close(true); setFecha(today()); });
    }

    /* ---------- nueva / cambiar reserva ---------- */
    function openForm(r) {
      const isNew = !r;
      const d = r ? Object.assign({}, r, { hora: hhmm(r.hora) }) : {
        local: st.local !== 'todos' ? st.local : (localStorage.getItem('panel-res-ultimo') || 'day'),
        fecha: st.fecha < today() ? today() : st.fecha, hora: '', personas: 2, nombre: '', telefono: '', notas: '', mesa: '', nota_interna: '', origen: 'telefono'
      };
      let dayRows = st.fecha === d.fecha ? st.rows : null;
      const s = sheet({
        title: isNew ? 'Nueva reserva' : 'Cambiar reserva',
        size: 'md',
        body: `<form class="rf" id="rf" novalidate>
          <fieldset class="pe-block"><legend>Restaurante</legend>
            <div class="loc-pick">${Object.entries(LOCALES).map(([k, L]) => `<button type="button" data-rl="${k}" style="--l:${L.color}"><img src="${L.logo}" alt="" width="28" height="28">${L.name}</button>`).join('')}</div>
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
          <div class="field"><label for="rf-notas">Alergias o peticiones <span class="opt">(si hay)</span></label><div class="qchips" id="rf-tags" role="group" aria-label="Peticiones rápidas"></div><textarea id="rf-notas" class="input" rows="2" maxlength="300" placeholder="Otra cosa: por ejemplo, mesa tranquila"></textarea></div>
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
      // peticiones rápidas: mismo formato que la web ("Cumpleaños, Trona. texto libre")
      const TAG_LABELS = ['Cumpleaños', 'Trona', 'Carrito de bebé', 'Silla de ruedas', 'Celíaco', 'Vegetariano', 'Vegano', 'Alergia a frutos secos'];
      const splitNotas = () => {
        const v = f('#rf-notas').value.trim();
        const p = parseNotas(v);
        if (!p) return { tags: [], rest: '' };
        if (!p.fromWeb) return { tags: [], rest: p.rest };
        const i = v.indexOf('. ');
        return { tags: (i >= 0 ? v.slice(0, i) : v).replace(/\.$/, '').split(',').map((x) => x.trim()).filter(Boolean), rest: p.rest };
      };
      const paintTags = () => {
        const cur = splitNotas().tags.map((x) => x.toLowerCase());
        f('#rf-tags').innerHTML = TAG_LABELS.map((l) => {
          const tg = NOTE_TAGS.find((x) => x.re.test(l));
          return `<button type="button" class="qchip" data-tag="${l}" aria-pressed="${cur.includes(l.toLowerCase())}">${icon(tg ? tg.ico : 'plus')}${l}</button>`;
        }).join('');
      };
      paintTags();
      f('#rf-notas').addEventListener('input', paintTags);
      f('#rf-tags').addEventListener('click', (e) => {
        const b = e.target.closest('[data-tag]');
        if (!b) return;
        const { tags, rest } = splitNotas();
        const l = b.dataset.tag;
        const has = tags.some((x) => x.toLowerCase() === l.toLowerCase());
        const nt = has ? tags.filter((x) => x.toLowerCase() !== l.toLowerCase()) : tags.concat(l);
        f('#rf-notas').value = [nt.join(', '), rest].filter(Boolean).join('. ').slice(0, 300);
        paintTags();
      });
      f('#rf-mesa').value = d.mesa || '';
      f('#rf-inota').value = d.nota_interna || '';
      if (isNew && d.fecha === today()) {
        const hs = horasReserva(d.local);
        d.hora = hs.find((h) => horaKey(h) >= horaKey(nowHM())) || '';
      }
      const paintLoc = () => $$('[data-rl]', body).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rl === d.local)));
      const paintOrigen = () => $$('[data-o]', body).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.o === d.origen)));
      function paintHours() {
        const cfg = cfgOf(d.local);
        const aforo = cfg ? cfg.aforo_franja : 0;
        const ocupado = {};
        (dayRows || []).filter((x) => x.local === d.local && ACTIVE(x) && x.id !== d.id)
          .forEach((x) => { const h = hhmm(x.hora); ocupado[h] = (ocupado[h] || 0) + x.personas; });
        const hs = horasReserva(d.local);
        if (d.hora && !hs.includes(d.hora)) hs.push(d.hora);
        const isToday = d.fecha === today();
        const part = (name, list) => list.length ? `<div class="hpart"><small>${name}</small><div class="hchips">${list.map((h) => {
          const libres = aforo ? aforo - (ocupado[h] || 0) : null;
          const full = libres != null && libres < (+d.personas || 1);
          const past = isToday && horaKey(h) + 30 < horaKey(nowHM());
          return `<button type="button" class="hchip${full ? ' is-full' : ''}${past ? ' is-past' : ''}" data-h="${h}" aria-pressed="${h === d.hora}">${h}${libres != null && dayRows ? `<small>${full ? 'lleno' : libres + ' libres'}</small>` : ''}</button>`;
        }).join('')}</div></div>` : '';
        const sorted = hs.slice().sort((a, b) => horaKey(a) - horaKey(b));
        f('#rf-hours').innerHTML = (cerrado(d.local, d.fecha) ? `<p class="note note-warn">${icon('alert')}<span>Ese día ${esc(LOCALES[d.local].name)} está cerrado para reservas por la web. Puedes apuntarla igualmente.</span></p>` : '') +
          part('Mediodía', sorted.filter((h) => horaKey(h) < 17 * 60)) +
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
      const err = (m) => { const el = f('#rf-err'); el.textContent = m; el.hidden = !m; };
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
          st.search = null;
          upsertLocal(row, isNew);
          const visibleHere = row.fecha === st.fecha && (st.local === 'todos' || st.local === row.local);
          toast(isNew ? `Reserva guardada: ${row.nombre}, ${row.personas} pers., ${shortFecha(row.fecha).toLowerCase()} a las ${hhmm(row.hora)}.` : 'Cambios guardados.',
            visibleHere ? {} : { action: 'Verla', onAction: () => { if (st.local !== 'todos') setLocal(row.local); setFecha(row.fecha); } });
          if (row.fecha === today()) loadToday();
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
      if (type === 'DELETE') { dropLocal(row.id); return; }
      if (st.rows) {
        const i = st.rows.findIndex((x) => x.id === row.id);
        if (row.fecha === st.fecha) {
          if (i >= 0) st.rows[i] = Object.assign(st.rows[i], row);
          else { st.rows.push(row); if (type === 'INSERT') st.fresh.add(row.id); }
        } else if (i >= 0) st.rows.splice(i, 1);
      }
      if (st.search) {
        const j = st.search.findIndex((x) => x.id === row.id);
        if (j >= 0) st.search[j] = row; else st.search.push(row);
      }
      if (row.fecha === today()) {
        if (st.today) { const j = st.today.findIndex((x) => x.id === row.id); if (j >= 0) st.today[j] = row; else st.today.push(row); }
        paintHome();
      }
      if (isVisible()) renderDay();
      if (type === 'INSERT' && row.origen === 'web') {
        const L = LOCALES[row.local] || LOCALES.day;
        toast(`Reserva nueva: ${row.nombre}, ${row.personas} pers., ${shortFecha(row.fecha).toLowerCase()} a las ${hhmm(row.hora)} (${L.name}).`, {
          type: 'info', duration: 5000, action: 'Ver',
          onAction: () => { location.hash = 'reservas'; if (st.local !== 'todos') setLocal(row.local); setFecha(row.fecha); }
        });
        if (st.sound) chime();
        ctx.setNavDot('reservas', !isVisible());
      }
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

    /* ---------- ajustes por restaurante ---------- */
    async function openSettings() {
      if (!st.cfg) { try { st.cfg = await db.getReservasConfig(); } catch (e) { handleError(e); return; } }
      const t = today();
      const drafts = {};
      st.cfg.forEach((c) => {
        drafts[c.local] = Object.assign({}, c, { cerrados: (c.cerrados || []).filter((x) => x >= t).slice(), cerrados_semana: (c.cerrados_semana || []).slice(), aviso: c.aviso || '' });
      });
      const LOCS = Object.keys(drafts);
      let cur = 'todos';                  // empieza cambiando los tres a la vez
      let month = monthOf(t);
      const s = sheet({
        title: 'Ajustes de reservas',
        size: 'md',
        body: `<div class="cf-tabs" role="group" aria-label="Qué restaurante cambias">
            <button type="button" class="cf-all" data-cl="todos">${icon('users')}Los tres a la vez</button>
            <div class="loc-pick">${LOCS.map((k) => `<button type="button" data-cl="${k}" style="--l:${LOCALES[k].color}"><img src="${LOCALES[k].logo}" alt="" width="28" height="28">${LOCALES[k].name}</button>`).join('')}</div>
          </div><div id="cf-body" class="cf"></div>`,
        foot: `<button type="button" class="btn btn-ghost" data-sheet-close>Cerrar</button><button type="button" class="btn btn-primary btn-lg" id="cf-save">Guardar ajustes</button>`
      });
      const body = s.body;
      const targets = () => (cur === 'todos' ? LOCS.map((k) => drafts[k]) : [drafts[cur]]);
      const same = (fn) => { const v = targets().map((c) => JSON.stringify(fn(c))); return v.every((x) => x === v[0]); };
      const each = (fn) => targets().forEach(fn);
      const listOf = (field) => LOCS.map((k) => `${LOCALES[k].name} ${drafts[k][field]}`).join(' · ');
      const keep = (fn) => { const sc = body.scrollTop; fn(); body.scrollTop = sc; };

      function paint() {
        const all = cur === 'todos';
        const ts = targets();
        const L = all ? null : LOCALES[cur];
        body.querySelector('.cf-all').setAttribute('aria-pressed', String(all));
        $$('.loc-pick [data-cl]', body).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cl === cur)));
        const activa = ts.every((c) => c.activa);
        const mixAct = !same((c) => c.activa);
        const fechas = Array.from(new Set(ts.flatMap((c) => c.cerrados))).sort();
        const sem = (v) => ts.filter((c) => c.cerrados_semana.includes(v)).length;
        const semAll = SEMANA.filter(([v]) => sem(v) === ts.length).map((x) => x[2]);
        body.querySelector('#cf-body').innerHTML = `
          <p class="cf-mode${all ? ' is-all' : ''}" style="${L ? `--l:${L.color}` : ''}">${all
            ? `${icon('users')}<span><strong>Estás cambiando los tres restaurantes a la vez.</strong> Lo que toques se pone igual en Day, Fusion y de la Font.</span>`
            : `<img src="${L.logo}" alt="" width="30" height="30"><span><strong>Solo para ${esc(L.full)}.</strong> Los otros dos no cambian.</span>`}</p>
          <label class="onoff-row${activa ? '' : ' is-off'}" for="cf-activa">
            <span class="onoff-ico" aria-hidden="true"></span>
            <span class="onoff-txt"><strong>${activa ? 'Se puede reservar por la web' : mixAct ? 'Por la web: en unos sí y en otros no' : 'Reservas por la web apagadas'}</strong><small>${mixAct ? 'Activa el interruptor para abrirlas en los tres.' : activa ? 'Los clientes pueden reservar desde la web.' : 'La web no deja reservar. Por teléfono sí podéis apuntarlas.'}</small></span>
            <input type="checkbox" role="switch" class="switch switch-lg" id="cf-activa" ${activa ? 'checked' : ''}>
          </label>
          <div class="field cf-week">
            <span class="label">Días que cerráis todas las semanas</span>
            <div class="week-toggles" role="group" aria-label="Días que cerráis todas las semanas">${SEMANA.map(([v, l, n]) => {
              const k = sem(v);
              const mixed = k > 0 && k < ts.length;
              return `<button type="button" data-wd="${v}" class="${mixed ? 'is-mixed' : ''}" aria-pressed="${k === ts.length}" aria-label="${n}${mixed ? ' (solo en algunos)' : ''}" title="${n}${mixed ? ' (solo en algunos)' : ''}">${l}</button>`;
            }).join('')}</div>
            <p class="hint">${semAll.length ? `Cerrado todos los ${semAll.join(', ')}.` : 'Abierto todos los días de la semana.'}${SEMANA.some(([v]) => sem(v) > 0 && sem(v) < ts.length) ? ' Los días con raya solo cierran en algún restaurante.' : ''}</p>
          </div>
          <div class="field cf-closed">
            <span class="label">Días concretos cerrados <span class="opt">(festivos, vacaciones…)</span></span>
            <p class="hint">Toca en el calendario todos los días que queráis cerrar. Vuelve a tocar para abrirlo.</p>
            <div id="cf-cal"></div>
            <div class="closed-chips">${fechas.length ? fechas.map((x) => {
              const quien = ts.filter((c) => c.cerrados.includes(x));
              const part = all && quien.length < ts.length ? ` (solo ${quien.map((c) => LOCALES[c.local].name).join(' y ')})` : '';
              return `<span class="cchip">${esc(cap(DTF.short.format(parseYmd(x)).replace('.', '')))}${esc(part)}<button type="button" data-rm="${x}" aria-label="Abrir el ${esc(DTF.long.format(parseYmd(x)))}">${icon('x')}</button></span>`;
            }).join('') : '<span class="hint">Ningún día concreto cerrado.</span>'}</div>
          </div>
          <div class="setting">
            <div><span class="setting-title" id="cf-aforo-l">Personas que caben cada media hora</span><p class="setting-help">${same((c) => c.aforo_franja) ? 'Cuando se llena una hora, la web ya no la ofrece.' : `Ahora es distinto en cada uno (${listOf('aforo_franja')}). Si lo cambias, se pone igual en los tres.`}</p></div>
            <div class="stepper" role="group" aria-labelledby="cf-aforo-l"><button type="button" class="step" data-cf="aforo" data-d="-1" aria-label="Menos">−</button><input type="number" id="cf-aforo" min="1" max="500" inputmode="numeric" value="${ts[0].aforo_franja}" aria-labelledby="cf-aforo-l"><button type="button" class="step" data-cf="aforo" data-d="1" aria-label="Más">+</button></div>
          </div>
          <div class="setting">
            <div><span class="setting-title" id="cf-max-l">Grupo más grande por la web</span><p class="setting-help">${same((c) => c.max_personas) ? 'Si son más, tendrán que llamar.' : `Ahora es distinto en cada uno (${listOf('max_personas')}). Si lo cambias, se pone igual en los tres.`}</p></div>
            <div class="stepper" role="group" aria-labelledby="cf-max-l"><button type="button" class="step" data-cf="max" data-d="-1" aria-label="Menos">−</button><input type="number" id="cf-max" min="1" max="60" inputmode="numeric" value="${ts[0].max_personas}" aria-labelledby="cf-max-l"><button type="button" class="step" data-cf="max" data-d="1" aria-label="Más">+</button></div>
          </div>
          <div class="field">
            <label for="cf-aviso">Aviso en el formulario de la web <span class="opt">(opcional)</span></label>
            <textarea id="cf-aviso" class="input" rows="2" maxlength="200" placeholder="${same((c) => c.aviso) ? 'Por ejemplo: en agosto cerramos los lunes.' : 'Cada restaurante tiene su aviso. Si escribes aquí, se pone el mismo en los tres.'}">${same((c) => c.aviso) ? esc(ts[0].aviso || '') : ''}</textarea>
          </div>`;
        const b = body.querySelector('#cf-body');
        paintCal();
        b.querySelector('#cf-activa').addEventListener('change', (e) => { each((c) => { c.activa = e.target.checked; }); keep(paint); });
        b.querySelector('#cf-aforo').addEventListener('change', (e) => { const v = Math.min(500, Math.max(1, parseInt(e.target.value, 10) || 1)); each((c) => { c.aforo_franja = v; }); keep(paint); });
        b.querySelector('#cf-max').addEventListener('change', (e) => { const v = Math.min(60, Math.max(1, parseInt(e.target.value, 10) || 1)); each((c) => { c.max_personas = v; }); keep(paint); });
        b.querySelector('#cf-aviso').addEventListener('input', (e) => { each((c) => { c.aviso = e.target.value; }); });
      }
      function paintCal() {
        const ts = targets();
        const cnt = (f) => ts.filter((c) => c.cerrados.includes(f)).length;
        calendar(body.querySelector('#cf-cal'), {
          month,
          isSel: (f) => cnt(f) === ts.length,
          mixed: (f) => cnt(f) > 0 && cnt(f) < ts.length,
          closed: (f) => ts.every((c) => c.cerrados_semana.includes(parseYmd(f).getDay())),
          onPick: (f) => {
            if (f < t) return;
            const quitar = cnt(f) === ts.length;
            each((c) => { c.cerrados = quitar ? c.cerrados.filter((x) => x !== f) : (c.cerrados.includes(f) ? c.cerrados : c.cerrados.concat(f)); });
            keep(paint);
          },
          onMonth: (m) => { if (m >= monthOf(t)) { month = m; paintCal(); } }
        });
      }
      body.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-cl]');
        if (tab) { cur = tab.dataset.cl; keep(paint); return; }
        const wd = e.target.closest('[data-wd]');
        if (wd) {
          const v = +wd.dataset.wd;
          const quitar = targets().every((c) => c.cerrados_semana.includes(v));
          each((c) => { c.cerrados_semana = quitar ? c.cerrados_semana.filter((x) => x !== v) : (c.cerrados_semana.includes(v) ? c.cerrados_semana : c.cerrados_semana.concat(v).sort()); });
          keep(paint);
          return;
        }
        const stp = e.target.closest('[data-cf]');
        if (stp) {
          const d = +stp.dataset.d;
          const ts = targets();
          if (stp.dataset.cf === 'aforo') { const v = Math.min(500, Math.max(1, ts[0].aforo_franja + d)); each((c) => { c.aforo_franja = v; }); }
          else { const v = Math.min(60, Math.max(1, ts[0].max_personas + d)); each((c) => { c.max_personas = v; }); }
          keep(paint);
          return;
        }
        const rm = e.target.closest('[data-rm]');
        if (rm) { each((c) => { c.cerrados = c.cerrados.filter((x) => x !== rm.dataset.rm); }); keep(paint); }
      });
      paint();
      s.foot.querySelector('#cf-save').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const key = (a) => JSON.stringify([!!a.activa, a.aforo_franja, a.max_personas, (a.cerrados || []).filter((x) => x >= t).sort(), (a.cerrados_semana || []).slice().sort(), String(a.aviso || '').trim()]);
        const changed = LOCS.filter((k) => {
          const a = drafts[k];
          a.cerrados = a.cerrados.filter((x) => x >= t).sort();
          a.cerrados_semana = a.cerrados_semana.slice().sort();
          a.aviso = String(a.aviso || '').trim().slice(0, 200);
          return key(a) !== key(cfgOf(k));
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
          toast(changed.length === 1 ? `Ajustes de ${LOCALES[changed[0]].name} guardados.` : changed.length === 3 ? 'Ajustes guardados en los tres restaurantes.' : 'Ajustes guardados.');
          renderDay();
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
      const locName = st.local === 'todos' ? 'Los tres restaurantes' : LOCALES[st.local].full;
      const pers = rows.reduce((s, r) => s + r.personas, 0);
      area.innerHTML = `<h1>Reservas · ${esc(fmtFecha(st.fecha))}</h1><p>${esc(locName)} · ${rows.length} reservas · ${pers} personas</p>
        ${rows.length ? `<table><thead><tr><th></th><th>Hora</th><th>Pers.</th><th>Nombre</th><th>Teléfono</th>${st.local === 'todos' ? '<th>Local</th>' : ''}<th>Mesa</th><th>Notas</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td class="pbox">${r.estado === 'sentada' ? '✓' : ''}</td><td><b>${hhmm(r.hora)}</b></td><td><b>${r.personas}</b></td><td>${esc(r.nombre)}</td><td>${esc(telShow(r.telefono))}</td>${st.local === 'todos' ? `<td>${esc(LOCALES[r.local].name)}</td>` : ''}<td>${esc(r.mesa || '')}</td><td>${esc([r.notas, r.nota_interna].filter(Boolean).join(' · '))}</td></tr>`).join('')}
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
    setInterval(() => { if (isVisible() && st.rows && !st.q) renderDay(); paintHome(); }, 60000);
    return { route, refresh };
  }

  window.PanelReservas = PanelReservas;
})();
