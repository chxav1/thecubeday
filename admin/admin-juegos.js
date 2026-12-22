/*
 * Panel de Quim · Juegos: abrir o cerrar el puesto, premios que se canjean con puntos y últimos canjes.
 * admin.js la arranca con window.PanelJuegos(ctx) y usa route() al entrar en la sección.
 * Datos: supabase/juegos.sql (juegos_ajustes, juegos_premios, juegos_canjes y juegos_resumen()). Cada cambio se guarda al momento.
 */
(function () {
  'use strict';
  const DIBUJOS = [['arepa', 'Arepa'], ['tequenos', 'Tequeños'], ['empanada', 'Empanadas'], ['bebida', 'Bebida'], ['menu', 'Menú'], ['regalo', 'Regalo']];
  const fmt = (n) => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // dibujos de los premios (la misma hoja que usa la portada de juegos)
  let hoja = null;
  const cargaHoja = () => hoja || (hoja = Promise.all([
    fetch('/games/comun/premios/premios.json?v=1').then((r) => r.json()),
    new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = '/games/comun/premios/premios.webp?v=1'; })
  ]));
  function dibuja(root) {
    root.querySelectorAll('canvas[data-dibujo]').forEach((cv) => cargaHoja().then(([j, img]) => {
      const f = (j[cv.dataset.dibujo] || j.regalo).f, [x, y, w, h, dx, dy] = f[1];
      const g = cv.getContext('2d');
      g.clearRect(0, 0, 120, 120);
      g.drawImage(img, x, y, w, h, 60 + dx, 117 - Math.max(...f.map((q) => q[5] + q[3])) + dy, w, h);
    }).catch(() => { /* sin dibujo, queda el nombre */ }));
  }

  function PanelJuegos(ctx) {
    const { db, root, toast, ask, esc, icon, timeAgo, handleError, sheet } = ctx;
    const $ = (s, r = root) => r.querySelector(s);
    let d = null;
    let cargando = false;
    const HOJAS = [['puesto', 'Puesto'], ['premios', 'Premios'], ['canjes', 'Canjes'], ['reglas', 'Reglas']];
    let hoy = 'puesto';

    async function carga() {
      if (cargando) return;
      cargando = true;
      if (!d) root.innerHTML = '<div class="code-loading"><div class="loader"></div><p>Cargando…</p></div>';
      try { d = await db.getJuegos(); pinta(); } catch (e) {
        if (!d) {
          root.innerHTML = `<header class="view-head"><div><h1 id="h-juegos">Juegos</h1></div></header><article class="card"><p>${esc(e.friendly || 'No se ha podido cargar.')}</p><p><button type="button" class="btn btn-soft" data-otra>Reintentar</button></p></article>`;
          $('[data-otra]').addEventListener('click', carga);
        }
        if (e.auth) handleError(e, carga);
      } finally { cargando = false; }
    }

    function pinta() {
      const a = d.ajustes, r = d.resumen, act = d.premios.filter((p) => p.activo), semana = act.reduce((s, p) => s + p.por_semana, 0);
      root.innerHTML = `
        <header class="view-head"><div><h1 id="h-juegos">Juegos</h1><p class="lead">La gente gana puntos jugando y los cambia por comida en tu puesto.</p></div>
          <a class="btn btn-soft btn-sm" href="/games/" target="_blank" rel="noopener">${icon('external')}Ver los juegos</a></header>

        <div class="seg seg-full jg-tabs" role="group" aria-label="Partes de Juegos">${HOJAS.map(([k, n]) => `<button type="button" data-tab="${k}">${n}${k === 'canjes' && r.pendientes ? ` <b>${fmt(r.pendientes)}</b>` : ''}</button>`).join('')}</div>
        <div id="jg-hojas">
          <section class="jg-hoja" data-hoja="puesto" aria-label="Puesto" hidden>
        <article class="card">
          <div class="jg-abrir">
            <div><h2 id="jg-abierto-l">${a.abierto ? 'El puesto está abierto' : 'El puesto está cerrado'}</h2>
              <p class="hint">${a.abierto ? `Como mucho saldrán ${semana} ${semana === 1 ? 'premio' : 'premios'} por semana.` : 'Se puede jugar y ganar puntos, pero no canjear.'}</p></div>
            <input type="checkbox" class="switch switch-lg" id="jg-abierto" role="switch" aria-labelledby="jg-abierto-l" ${a.abierto ? 'checked' : ''}>
          </div>
          <div class="mini-stats">
            <p><b>${fmt(r.jugadores)}</b><span>con puntos</span></p>
            <p><b>${fmt(r.partidas_semana)}</b><span>partidas en 7 días</span></p>
            <p><b>${fmt(r.pendientes)}</b><span>por entregar</span></p>
          </div>
        </article>
          </section>
          <section class="jg-hoja" data-hoja="premios" aria-label="Premios" hidden>
        <article class="card">
          <header class="card-head"><h2>Premios</h2><button type="button" class="btn btn-primary btn-sm" data-nuevo>${icon('plus')}Añadir</button></header>
          ${d.premios.length ? `<ul class="jg-premios">${d.premios.map((p) => `<li><button type="button" data-id="${esc(p.id)}"${p.activo ? '' : ' class="off"'}>
            <canvas data-dibujo="${esc(p.dibujo)}" width="120" height="120" aria-hidden="true"></canvas>
            <span class="jg-txt"><strong>${esc(p.nombre)}</strong><span>${fmt(p.coste)} puntos</span>
            <small>${!p.activo ? 'Escondido' : p.por_semana === 0 ? 'Agotado: 0 por semana' : `Quedan ${r.quedan[p.id] == null ? p.por_semana : r.quedan[p.id]} de ${p.por_semana} esta semana`}</small></span>
            ${icon('right')}</button></li>`).join('')}</ul>` : '<p class="hint">El puesto está vacío. Añade el primer premio.</p>'}
        </article>
          </section>
          <section class="jg-hoja" data-hoja="canjes" aria-label="Canjes" hidden>
        <article class="card">
          <h2 class="card-title">Últimos canjes</h2>
          ${d.canjes.length ? `<ul class="wins jg-canjes">${d.canjes.map((c) => {
            const cad = !c.canjeado_at && Date.parse(c.caduca) < Date.now();
            return `<li class="win-row${c.canjeado_at || cad ? ' done' : ''}"><div class="win-main"><strong>${esc(c.premio)}</strong><small>${esc(timeAgo(c.creado))}</small></div><span class="code-chip">${esc(c.codigo)}</span><span class="pill pill-${c.canjeado_at || cad ? 'done' : 'ok'}">${c.canjeado_at ? 'Entregado' : cad ? 'Caducado' : 'Por entregar'}</span></li>`;
          }).join('')}</ul><p class="hint">Para entregar un premio, escribe su código en Códigos.</p>` : '<p class="hint">Todavía no ha canjeado nadie.</p>'}
        </article>
          </section>
          <section class="jg-hoja" data-hoja="reglas" aria-label="Reglas" hidden>
        <article class="card">
          <h2 class="card-title">Reglas</h2>
          <div class="jg-regla"><label for="jg-sem">Canjes por persona cada semana</label>${paso('jg-sem', a.canjes_semana, 1, 20)}</div>
          <div class="jg-regla"><label for="jg-cad">Días para venir a buscarlo</label>${paso('jg-cad', a.caduca_dias, 1, 365)}</div>
        </article>
          </section>
        </div>`;
      dibuja(root);
      ponHoja(hoy);
      root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => ponHoja(b.dataset.tab, true)));
      desliza($('#jg-hojas'));
      $('#jg-abierto').addEventListener('change', abrir);
      $('[data-nuevo]').addEventListener('click', () => edita(null));
      root.querySelectorAll('.jg-premios button').forEach((b) => b.addEventListener('click', () => edita(d.premios.find((p) => String(p.id) === b.dataset.id))));
      pasos(root, (id, v) => ajustes(id === 'jg-sem' ? { canjes_semana: v } : { caduca_dias: v }));
    }

    function ponHoja(k, mueve) {
      const n = (q) => HOJAS.findIndex((h) => h[0] === q), de = n(k) >= n(hoy) ? 28 : -28, cambia = k !== hoy;
      hoy = k;
      root.querySelectorAll('[data-hoja]').forEach((h) => { h.hidden = h.dataset.hoja !== k; h.style.setProperty('--de', de + 'px'); h.classList.toggle('va', !!mueve && cambia && !h.hidden); });
      root.querySelectorAll('[data-tab]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.tab === k));
        if (b.dataset.tab === k && mueve) b.parentNode.scrollTo({ left: b.offsetLeft - (b.parentNode.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
      });
    }
    // pasar de pestaña arrastrando el dedo de lado
    function desliza(caja) {
      let x = null, y = 0;
      caja.addEventListener('touchstart', (e) => { x = e.touches.length === 1 && !e.target.closest('input') ? e.touches[0].clientX : null; y = e.touches[0].clientY; }, { passive: true });
      caja.addEventListener('touchend', (e) => {
        if (x === null) return;
        const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; x = null;
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
        const i = HOJAS.findIndex((h) => h[0] === hoy) + (dx < 0 ? 1 : -1);
        if (HOJAS[i]) ponHoja(HOJAS[i][0], true);
      }, { passive: true });
    }

    const paso = (id, v, min, max) => `<div class="stepper"><button type="button" class="step" data-paso="-1" aria-label="Menos">−</button><input id="${id}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${v}"><button type="button" class="step" data-paso="1" aria-label="Más">+</button></div>`;
    function pasos(r, cambia) {
      r.querySelectorAll('.stepper').forEach((s) => {
        const inp = s.querySelector('input');
        let t = null;
        const pon = (v) => { inp.value = clamp(Math.round(v) || 0, +inp.min, +inp.max); clearTimeout(t); if (cambia) t = setTimeout(() => cambia(inp.id, +inp.value), 700); };
        s.querySelectorAll('[data-paso]').forEach((b) => b.addEventListener('click', () => pon(+inp.value + +b.dataset.paso)));
        inp.addEventListener('change', () => pon(+inp.value));
      });
    }

    async function ajustes(cambio) {
      try { d.ajustes = await db.saveJuegosAjustes(cambio); toast('Guardado.'); } catch (e) { handleError(e, () => ajustes(cambio)); throw e; }
    }
    async function abrir(ev) {
      const quiere = ev.target.checked;
      if (quiere) {
        const act = d.premios.filter((p) => p.activo && p.por_semana > 0);
        const r = await ask({
          title: '¿Abrir el puesto?',
          text: `A partir de ahora la gente podrá canjear sus puntos por comida de verdad. Límite por semana: ${act.length ? act.map((p) => `${p.por_semana} × ${p.nombre}`).join(', ') : 'ninguno, no hay premios disponibles'}.`,
          options: [{ value: '', label: 'Todavía no', kind: 'ghost' }, { value: 'ok', label: 'Abrir', kind: 'primary' }]
        });
        if (r !== 'ok') { ev.target.checked = false; return; }
      }
      try { await ajustes({ abierto: quiere }); } catch (e) { /* ya se ha avisado */ }
      pinta();
    }

    function edita(p) {
      const x = p || { nombre: '', detalle: '', dibujo: 'regalo', coste: 1500, por_semana: 5, activo: true };
      let dibujo = x.dibujo;
      const s = sheet({
        title: p ? 'Cambiar premio' : 'Premio nuevo',
        body: `<div class="jg-form">
          <div class="jg-dibujos" role="radiogroup" aria-label="Dibujo">${DIBUJOS.map(([k, n]) => `<button type="button" role="radio" aria-checked="${k === dibujo}" data-k="${k}" aria-label="${n}"><canvas data-dibujo="${k}" width="120" height="120"></canvas></button>`).join('')}</div>
          <div class="field"><label for="jg-nombre">Nombre</label><input class="input" id="jg-nombre" maxlength="60" value="${esc(x.nombre)}" placeholder="Arepa a elegir"></div>
          <div class="field"><label for="jg-detalle">Qué incluye</label><input class="input" id="jg-detalle" maxlength="140" value="${esc(x.detalle)}" placeholder="La que quieras de la carta"></div>
          <div class="field"><label for="jg-coste">Puntos que cuesta</label><input class="input" id="jg-coste" type="number" inputmode="numeric" min="1" max="1000000" value="${x.coste}"><p class="hint">Ganar a Quim al ajedrez da 5.000. Una buena carrera, unos 25.</p></div>
          <div class="jg-regla"><label for="jg-uds">Cuántos regalas por semana</label>${paso('jg-uds', x.por_semana, 0, 1000)}</div>
          <div class="jg-regla"><label for="jg-activo">Se ve en el puesto</label><input type="checkbox" class="switch" role="switch" id="jg-activo" ${x.activo ? 'checked' : ''}></div>
          <p class="field-error" id="jg-error" role="alert"></p></div>`,
        foot: `${p ? `<button type="button" class="btn btn-danger-text" data-borra>${icon('trash')}Borrar</button>` : ''}<button type="button" class="btn btn-primary" data-guarda>Guardar</button>`
      });
      const q = (sel) => document.querySelector('#sheet ' + sel);
      dibuja(q('.jg-form'));
      pasos(q('.jg-form'));
      q('.jg-dibujos').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; dibujo = b.dataset.k; q('.jg-dibujos').querySelectorAll('[data-k]').forEach((o) => o.setAttribute('aria-checked', String(o === b))); });
      q('[data-guarda]').addEventListener('click', async (e) => {
        const b = e.currentTarget, nombre = q('#jg-nombre').value.trim(), coste = Math.round(+q('#jg-coste').value);
        if (nombre.length < 2) { q('#jg-error').textContent = 'Ponle un nombre.'; q('#jg-nombre').focus(); return; }
        if (!(coste >= 1 && coste <= 1000000)) { q('#jg-error').textContent = 'Los puntos tienen que ser entre 1 y 1.000.000.'; q('#jg-coste').focus(); return; }
        const fila = { nombre, detalle: q('#jg-detalle').value.trim(), dibujo, coste, por_semana: clamp(Math.round(+q('#jg-uds').value) || 0, 0, 1000), activo: q('#jg-activo').checked };
        if (p) fila.id = p.id; else fila.orden = d.premios.reduce((m, o) => Math.max(m, o.orden || 0), 0) + 1;
        b.disabled = true; b.classList.add('loading');
        try { await db.savePremioJuego(fila); s.close(); toast('Premio guardado.'); carga(); } catch (er) { b.disabled = false; b.classList.remove('loading'); q('#jg-error').textContent = er.friendly || 'No se ha podido guardar.'; }
      });
      if (p) q('[data-borra]').addEventListener('click', async (e) => {
        const b = e.currentTarget;
        if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.lastChild.textContent = 'Toca otra vez para borrar'; setTimeout(() => { if (b.isConnected) { delete b.dataset.seguro; b.lastChild.textContent = 'Borrar'; } }, 3500); return; }
        b.disabled = true;
        try { await db.deletePremioJuego(p.id); s.close(); toast('Premio borrado. Los tickets ya sacados siguen valiendo.'); carga(); } catch (er) { b.disabled = false; q('#jg-error').textContent = er.friendly || 'No se ha podido borrar.'; }
      });
    }

    return { route: carga };
  }
  window.PanelJuegos = PanelJuegos;
})();
