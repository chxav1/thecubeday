/*
 * Panel de Quim · Carta: platos, precios, fotos, opciones, apartados y traducciones.
 * admin.js la arranca con window.PanelCarta(ctx) y llama a route(sub), isDirty(), discard() y save().
 *   #carta            lista por secciones          #carta/nuevo/<apartado>   plato nuevo          #carta/<clave>   editar un plato
 * La vista previa es la propia carta (/carta?vista=1) en un marco: ver vistaPrevia() en cartas/carta.js. Tocar algo en ella lleva a su campo.
 * Datos: supabase/carta.sql. La web mira la carta cada pocos segundos, así que lo guardado sale solo (cartas/carta-datos.js).
 *
 * Traducciones: una por texto en español, compartida por todos los platos que lo usen. Primero vale lo guardado en carta_textos
 * y, si no, lo de cartas/carta-i18n.js. '' = se queda en español a propósito. Lo que falte se traduce solo con MyMemory
 * (gratis, sin clave, unos 5.000 caracteres al día); si se acaba el cupo, se intenta otra vez al volver a abrir la sección.
 */
(function () {
  'use strict';
  const SECCIONES = [['bebidas', 'Bebidas'], ['aperitivos', 'Entrantes'], ['arepas', 'Principales'], ['postres', 'Postres']];
  const COLOR = { bebidas: ['#12b5a5', '#0b5f7a'], aperitivos: ['#ff8a00', '#e2431b'], arepas: ['#e8262b', '#8e0f1f'], postres: ['#ff4f8b', '#a8124f'] }; // los de la carta
  const LANGS = [['en', 'Inglés'], ['ca', 'Catalán'], ['fr', 'Francés'], ['de', 'Alemán'], ['it', 'Italiano']];
  const ESTADOS = [['visible', 'Disponible', 'check'], ['agotado', 'Agotado', 'ban'], ['oculto', 'Escondido', 'eye-off']];
  const DIETA = [['', 'Normal', 'none'], ['veggie', 'Veggie', 'leaf'], ['vegano', 'Vegano', 'sprout']];
  const TIPOS = {
    one: { n: 'Elegir una', d: 'Tamaño o sabor', t: 'Elige una', ej: '<b class="on">Copa</b><b>Botella</b>' },
    many: { n: 'Extras', d: 'Se suman al precio', t: 'Añade extras', ej: '<b class="on">Queso +1 €</b><b>Bacon</b>' },
    pick: { n: 'Elegir varias', d: 'Un número fijo', t: 'Elige 2', ej: '<b class="on">Reina</b><b class="on">Atún</b><b>Pollo</b>' }
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const limpia = (s) => String(s == null ? '' : s).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  const eur = (p) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(p);
  const aTexto = (p) => (p == null ? '' : typeof p !== 'number' || Number.isInteger(p) ? String(p) : p.toFixed(2).replace('.', ','));
  // '12,5' → 12.5 · '' → null · 'doce' → NaN
  const aPrecio = (s) => { const t = String(s).replace(/[€\s]/g, '').replace(',', '.'); if (!t) return null; const n = /^\d+(\.\d+)?$/.test(t) ? Math.round(+t * 100) / 100 : NaN; return n <= 999 ? n : NaN; };
  const src = (img) => (!img ? '/img/logo-alma-emblema.webp' : /^(https?|blob):/.test(img) ? img : `/img/${img}.webp`);

  /* ---------- traductor ---------- */
  async function traduce(es, lang) {
    for (let i = 0; i < 2; i++) {
      const r = await fetch(`https://api.mymemory.translated.net/get?mt=1&langpair=es|${lang}&q=${encodeURIComponent(es)}`);
      const j = await r.json();
      const m = (j.matches || []).find((x) => x['created-by'] === 'MT!');
      const t = (m && m.translation) || (j.responseData && j.responseData.translatedText) || '';
      if (r.status === 429 || +j.responseStatus === 429 || j.quotaFinished || /MYMEMORY WARNING/i.test(t)) { const e = new Error('cupo'); e.cupo = true; throw e; }
      if (t) {
        const d = document.createElement('textarea'); d.innerHTML = t; // &#39; → '
        let s = limpia(d.value.split('#')[0]); // a veces pega una nota detrás de una almohadilla
        if (!/[.!?…]$/.test(es)) s = s.replace(/\.$/, '');
        return /^\p{Lu}/u.test(es) ? s.charAt(0).toUpperCase() + s.slice(1) : s;
      }
    }
    throw new Error('sin traducción');
  }

  function PanelCarta(ctx) {
    const { db, root, toast, ask, esc, icon, handleError, sheet, menu } = ctx;
    const tinte = (k) => `--c:${COLOR[k][0]};--c2:${COLOR[k][1]}`;
    const $ = (s, r = root) => r.querySelector(s);
    const $$ = (s, r = root) => Array.from(r.querySelectorAll(s));
    const bar = ctx.savebar({ view: 'carta', onSave: () => save(), onUndo: () => undo() });
    let d = null;              // { grupos, platos, textos: { es: { en… } } }
    let cargando = null;
    let sec = 'arepas';
    let busca = '';
    let filtro = '';           // '' | 'agotado' | 'oculto'
    let ed = null;             // { orig, x (borrador), tr: { es: { en… } } (tocadas a mano), sub, traduceNombre }
    let ruta = '';
    let alturaLista = 0;       // para volver al mismo punto de la lista al cerrar un plato
    let lengua = 'en';

    const grupo = (id) => d.grupos.find((g) => g.id === id);
    const deGrupo = (id) => d.platos.filter((p) => p.grupo === id).sort((a, b) => a.orden - b.orden || a.k.localeCompare(b.k));
    const gruposDe = (s) => d.grupos.filter((g) => g.seccion === s).sort((a, b) => a.orden - b.orden || a.id.localeCompare(b.id));

    /* ---------- cargar ---------- */
    const script = (s) => new Promise((ok, mal) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = () => mal(new Error('Failed to fetch')); document.head.appendChild(e); });
    let base = null;           // carta-i18n.js (y menu.js en modo demo)
    async function carga() {
      if (cargando) return cargando;
      cargando = (async () => {
        if (!base) base = Promise.all([script('/carta-i18n.js?v=64'), db.mode === 'demo' ? script('/menu.js?v=62') : null]).catch((e) => { base = null; throw e; });
        await base;
        const r = await db.getCarta();
        d = { grupos: r.grupos, platos: r.platos, textos: Object.fromEntries(r.textos.map((t) => [t.es, t.tr])) };
      })();
      try { await cargando; } finally { cargando = null; }
    }

    async function route(sub) {
      if (!ed && !ruta && sub && $('#ct-lista')) alturaLista = window.scrollY;
      ruta = sub || '';
      if (ed && ed.sub === ruta) return;
      ed = null; bar.update({ dirty: false });
      if (!d) root.innerHTML = '<div class="code-loading"><div class="loader"></div><p>Cargando la carta…</p></div>';
      const pedida = ruta;
      try { if (!d || !ruta) { if (d && d.platos.length) lista(); await carga(); } } catch (e) {
        if (!d) {
          root.innerHTML = `<header class="view-head"><div><h1 id="h-carta">Carta</h1></div></header><article class="card"><p>${esc(window.PanelData.friendly(e).friendly)}</p><p class="ct-otra"><button type="button" class="btn btn-soft">Reintentar</button></p></article>`;
          $('.ct-otra button').addEventListener('click', () => route(ruta));
        } else handleError(e, () => route(ruta));
        return;
      }
      if (pedida !== ruta || ed) return;
      if (!d.platos.length && db.cargaCartaInicial) { vacia(); return; }
      if (!ruta) { lista(); if (alturaLista) { window.scrollTo(0, alturaLista); alturaLista = 0; } faltan(); return; }
      const nuevo = ruta.match(/^nuevo\/(.+)$/);
      const p = nuevo ? null : d.platos.find((x) => x.k === ruta);
      if (!p && !(nuevo && grupo(nuevo[1]))) { toast('Ese plato ya no está en la carta.', { type: 'error' }); location.hash = 'carta'; return; }
      abre(p, nuevo && nuevo[1]);
      window.scrollTo(0, 0);
    }

    // base recién creada: se llena con la carta que ya enseña la web. Hasta entonces no se puede editar,
    // porque con un solo plato la web enseñaría solo ese.
    function vacia() {
      root.innerHTML = `<header class="view-head"><div><h1 id="h-carta">Carta</h1></div></header>
        <article class="card empty-card">${icon('carta', 'i empty-ico')}<h2>Falta meter los platos</h2><p>Carga aquí la carta que sale ahora en la web, con sus fotos, precios y traducciones. Después podrás cambiarlo todo.</p>
        <button type="button" class="btn btn-primary btn-lg" id="ct-carga">Cargar la carta actual</button></article>`;
      $('#ct-carga').addEventListener('click', async (e) => {
        const b = e.currentTarget; b.disabled = true; b.classList.add('loading');
        try {
          if (!window.MENU) await script('/menu.js?v=62');
          await db.cargaCartaInicial();
          d = null;
          toast('Carta cargada. Ya puedes editarla.');
        } catch (er) { b.disabled = false; b.classList.remove('loading'); handleError(er); return; }
        route(ruta);
      });
    }

    /* ---------- vista previa: la carta de verdad en un marco ---------- */
    // devuelve pon({ cat, grupo, lang, tr, ficha, marca }); alCampo(nombre) avisa de lo que se toca dentro
    function vista(caja, alCampo) {
      const f = document.createElement('iframe');
      f.title = 'Vista previa de la carta';
      f.tabIndex = -1;
      let datos = null, lista_ = false, raf = 0;
      const manda = () => { if (lista_ && datos && f.contentWindow) f.contentWindow.postMessage(datos, location.origin); };
      const oye = (e) => {
        if (!f.isConnected) { removeEventListener('message', oye); return; }
        if (e.source !== f.contentWindow || e.origin !== location.origin) return;
        const m = e.data || {};
        if (m.lista) { lista_ = true; manda(); }
        if (m.alto) { caja.style.setProperty('--alto', m.alto + 'px'); caja.style.setProperty('--cab', m.cab + 28 + 'px'); caja.classList.add('lista'); }
        if (m.campo) alCampo(m.campo);
      };
      addEventListener('message', oye);
      f.src = '/carta?vista=1';
      caja.appendChild(f);
      return (x) => { datos = Object.assign({ vista: 1 }, x); cancelAnimationFrame(raf); raf = requestAnimationFrame(manda); };
    }
    const enCarta = (p) => ({ k: p.k || 'nuevo', n: p.nombre || 'Nombre del plato', p: p.precio, d: p.descripcion, img: p.foto || 'carta/arepa-budare', pk: p.entera ? 1 : 0, veg: p.veggie || p.vegano, vegan: p.vegano, out: p.estado === 'agotado', opts: p.opciones && p.opciones.length ? p.opciones : undefined });
    const grupoEnCarta = (g, items) => ({ name: g.nombre || g.titulo, title: g.titulo || 'Nombre del apartado', kind: g.antetitulo, tip: g.nota, banner: g.foto || undefined, items });
    const IDIOMAS = [['es', 'ES', 'Español']].concat(LANGS.map(([k, n]) => [k, k.toUpperCase(), n]));
    const botonesIdioma = () => `<div class="ct-idi" role="group" aria-label="Idioma de la vista previa">${IDIOMAS.map(([k, t, n]) => `<button type="button" data-idi="${k}" aria-label="${n}" aria-pressed="${k === 'es'}">${t}</button>`).join('')}</div>`;

    /* ---------- textos y traducciones ---------- */
    const textosDe = (p) => [p.nombre, p.descripcion].concat(...(p.opciones || []).map((o) => [o.t].concat(o.choices.map((c) => c.n)))).filter(Boolean);
    const guardada = (es, l) => { const t = d.textos[es]; return t && l in t ? t[l] : ((window.I18N || {})[l] || {})[es]; }; // undefined = falta
    const incompleto = (es) => LANGS.some(([l]) => guardada(es, l) === undefined);
    const traducidos = (ts, l, mano = {}) => (l === 'es' ? {} : Object.fromEntries(ts.filter(Boolean).map((es) => [es, mano[es] && l in mano[es] ? mano[es][l] : guardada(es, l) || '']))); // para la vista previa
    const enEspanol = (es) => LANGS.every(([l]) => guardada(es, l) === '' || guardada(es, l) === es);
    const pendientes = () => [...new Set([].concat(...d.platos.map(textosDe), ...d.grupos.map((g) => [g.titulo, g.antetitulo, g.nota].filter(Boolean))))].filter(incompleto);

    let traduciendo = false;
    async function faltan() {
      if (traduciendo || !d) return;
      const lista_ = pendientes();
      if (!lista_.length) { avisoTr(''); return; }
      traduciendo = true;
      let hechos = 0, cupo = false, fallo = false;
      avisoTr(`Traduciendo ${lista_.length === 1 ? 'un texto' : lista_.length + ' textos'}…`);
      try {
        for (const es of lista_) {
          const tr = Object.assign({}, d.textos[es]);
          const r = await Promise.allSettled(LANGS.filter(([l]) => guardada(es, l) === undefined).map(async ([l]) => { tr[l] = await traduce(es, l); }));
          const malos = r.filter((x) => x.status === 'rejected');
          if (malos.length < r.length) { await db.saveCartaTextos([{ es, tr }]); d.textos[es] = tr; }
          if (malos.length) fallo = true; else hechos++;
          if (malos.some((x) => x.reason.cupo)) { cupo = true; break; }
        }
      } catch (e) { fallo = true; if (window.PanelData.friendly(e).auth) handleError(e); } finally { traduciendo = false; }
      const quedan = pendientes().length;
      avisoTr(quedan ? `${cupo ? 'El traductor gratuito ha llegado a su límite de hoy' : 'No se ha podido traducir todo'}. ${quedan === 1 ? 'Queda un texto' : `Quedan ${quedan} textos`} en español.` : '', quedan > 0);
      if (hechos) { toast(hechos === 1 ? 'Traducido a 5 idiomas.' : `${hechos} textos traducidos a 5 idiomas.`); if (ed) { pintaIdiomas(); verPlato(); } }
      if (!fallo && quedan) faltan(); // textos guardados mientras traducía
    }
    let aviso = ['', false];
    function avisoTr(t, reintenta) {
      if (t !== undefined) aviso = [t, !!reintenta];
      const el = $('#ct-aviso');
      if (!el) return;
      el.hidden = !aviso[0];
      el.innerHTML = `${aviso[1] ? icon('alert') : '<span class="ct-gira" aria-hidden="true"></span>'}<span>${esc(aviso[0])}</span>${aviso[1] ? '<button type="button" class="btn btn-soft btn-sm">Reintentar</button>' : ''}`;
      if (aviso[1]) $('button', el).addEventListener('click', faltan);
    }

    /* ---------- lista ---------- */
    const precioDe = (p) => {
      const ps = [].concat(...(p.opciones || []).filter((o) => o.type === 'one').map((o) => o.choices.map((c) => c.p))).filter((x) => x != null);
      if (!ps.length) return p.precio == null ? 'Sin precio' : eur(p.precio);
      const a = Math.min(...ps);
      return (a !== Math.max(...ps) ? 'desde ' : '') + eur(a);
    };
    const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const tarjeta = (p) => `<li class="ct-plato ct-${p.estado}">
      <a href="#carta/${esc(p.k)}"><span class="ct-ph"><img class="${p.entera ? 'entera' : ''}" src="${esc(src(p.foto))}" alt="" loading="lazy">${p.veggie || p.vegano ? `<i title="${p.vegano ? 'Vegano' : 'Veggie'}">${icon('leaf')}</i>` : ''}</span>
        <strong>${esc(p.nombre)}</strong><span class="ct-pre">${precioDe(p)}</span></a>
      <button type="button" class="ct-hay" data-plato="${esc(p.k)}" title="${p.estado === 'visible' ? 'Marcar como agotado' : 'Volver a ponerlo a la venta'}"><i aria-hidden="true"></i>${{ visible: 'Disponible', agotado: 'Agotado', oculto: 'Escondido' }[p.estado]}<span class="sr-only"> · ${esc(p.nombre)}. ${p.estado === 'visible' ? 'Marcar como agotado' : 'Volver a ponerlo a la venta'}</span></button></li>`;

    function lista() {
      root.innerHTML = `
        <header class="view-head"><div><h1 id="h-carta">Carta</h1><p class="lead">Toca un plato para cambiarlo. Sale en la web en unos segundos.</p></div>
          <a class="btn btn-soft btn-sm" href="/carta" target="_blank" rel="noopener">${icon('external')}Ver la carta</a></header>
        <div class="ct-secs" role="group" aria-label="Secciones">${SECCIONES.map(([k, n]) => `<button type="button" data-sec="${k}" style="${tinte(k)}"><span>${icon('s-' + k)}</span><b>${n}</b><small></small></button>`).join('')}</div>
        <div class="ct-barra"><label class="ct-busca">${icon('search')}<span class="sr-only">Buscar un plato</span><input class="input" type="search" placeholder="Buscar un plato" value="${esc(busca)}" autocomplete="off"></label><div class="ct-filtros"></div></div>
        <p class="ct-aviso" id="ct-aviso" role="status" hidden></p>
        <div id="ct-lista"></div>`;
      $('.ct-busca input').addEventListener('input', (e) => { busca = e.target.value; filtro = ''; platos(); });
      $$('[data-sec]').forEach((b) => b.addEventListener('click', () => { sec = b.dataset.sec; busca = ''; filtro = ''; $('.ct-busca input').value = ''; platos(); }));
      platos();
      avisoTr();
    }
    function platos() {
      const q = norm(busca.trim()), el = $('#ct-lista');
      if (!el) return;
      const suelta = q || filtro;
      $$('[data-sec]').forEach((b) => {
        const n = d.platos.filter((p) => grupo(p.grupo).seccion === b.dataset.sec).length;
        b.setAttribute('aria-pressed', String(!suelta && b.dataset.sec === sec));
        $('small', b).textContent = `${n} ${n === 1 ? 'plato' : 'platos'}`;
      });
      const cuenta = (e) => d.platos.filter((p) => p.estado === e).length;
      if (filtro && !cuenta(filtro)) filtro = '';
      $('.ct-filtros').innerHTML = [['agotado', 'Agotados'], ['oculto', 'Escondidos']].filter(([k]) => cuenta(k)).map(([k, n]) => `<button type="button" data-filtro="${k}" aria-pressed="${k === filtro}">${n} <b>${cuenta(k)}</b></button>`).join('');
      $$('[data-filtro]').forEach((b) => b.addEventListener('click', () => { filtro = filtro === b.dataset.filtro ? '' : b.dataset.filtro; busca = ''; $('.ct-busca input').value = ''; platos(); }));
      if (suelta) {
        const r = d.platos.filter((p) => (filtro ? p.estado === filtro : norm(p.nombre + ' ' + p.descripcion).includes(q)));
        el.innerHTML = r.length ? `<ul class="ct-platos">${r.map(tarjeta).join('')}</ul>` : `<p class="empty">No hay ningún plato con «${esc(busca.trim())}».</p>`;
      } else {
        const gs = gruposDe(sec);
        el.innerHTML = gs.map((g) => {
          const ps = deGrupo(g.id), cab = g.foto || (ps[0] && ps[0].foto);
          return `<section class="ct-grupo" style="${tinte(sec)}" aria-label="${esc(g.titulo)}">
            <header>${cab ? `<img src="${esc(src(cab))}" alt="">` : ''}<div>${g.antetitulo ? `<small>${esc(g.antetitulo)}</small>` : ''}<h2>${esc(g.titulo)}</h2>${g.nota ? `<p>${esc(g.nota)}</p>` : ''}</div>
              <span><button type="button" data-grupo="${esc(g.id)}">${icon('pen')}Editar</button>${ps.length > 1 ? `<button type="button" data-orden="${esc(g.id)}">${icon('grip')}Ordenar</button>` : ''}</span></header>
            <ul class="ct-platos">${ps.map(tarjeta).join('')}<li class="ct-anade"><a href="#carta/nuevo/${esc(g.id)}">${icon('plus')}<span>Añadir plato</span></a></li></ul></section>`;
        }).join('') + `<div class="btn-row ct-pie"><button type="button" class="btn btn-soft" data-nuevo-grupo>${icon('plus')}Añadir apartado</button>${gs.length > 1 ? `<button type="button" class="btn btn-ghost" data-orden-grupos>${icon('grip')}Ordenar apartados</button>` : ''}</div>`;
        $('[data-nuevo-grupo]', el).addEventListener('click', () => editaGrupo(null));
        const og = $('[data-orden-grupos]', el);
        if (og) og.addEventListener('click', () => ordena('grupos', 'Ordenar apartados', gs.map((g) => ({ id: g.id, n: g.titulo, foto: g.foto || (deGrupo(g.id)[0] || {}).foto }))));
      }
      $$('[data-plato]', el).forEach((b) => b.addEventListener('click', () => { const p = d.platos.find((x) => x.k === b.dataset.plato); estado(p, p.estado === 'visible' ? 'agotado' : 'visible'); }));
      $$('[data-grupo]', el).forEach((b) => b.addEventListener('click', () => editaGrupo(grupo(b.dataset.grupo))));
      $$('[data-orden]', el).forEach((b) => b.addEventListener('click', () => ordena('platos', grupo(b.dataset.orden).titulo, deGrupo(b.dataset.orden).map((p) => ({ id: p.k, n: p.nombre, foto: p.foto, entera: p.entera })))));
    }
    async function estado(p, e) {
      const antes = p.estado;
      p.estado = e; platos();
      try { await db.savePlato({ k: p.k, estado: e }); toast(e === 'visible' ? `${p.nombre} vuelve a estar a la venta.` : e === 'agotado' ? `${p.nombre} sale como agotado.` : `${p.nombre} ya no se ve en la carta.`); } catch (er) { p.estado = antes; platos(); handleError(er, () => estado(p, e)); }
    }
    // hoja para ordenar: se arrastra con el dedo o el ratón; con teclado, flechas arriba y abajo
    function ordena(tabla, titulo, filas) {
      const id = tabla === 'platos' ? 'k' : 'id', l = d[tabla];
      const s = sheet({
        title: titulo,
        body: `<p class="hint">Arrastra para cambiar el orden en el que salen en la carta.</p><ul class="ct-orden">${filas.map((x) => `<li data-id="${esc(x.id)}"><button type="button" aria-label="Mover ${esc(x.n)}">${icon('grip')}</button><img class="${x.entera ? 'entera' : ''}" src="${esc(src(x.foto))}" alt=""><strong>${esc(x.n)}</strong></li>`).join('')}</ul>`,
        foot: '<button type="button" class="btn btn-primary" data-sheet-close>Listo</button>',
        onClose: () => platos()
      });
      const ul = s.body.querySelector('.ct-orden');
      const ids = () => Array.from(ul.children).map((x) => x.dataset.id);
      let ultimo = ids().join();
      async function guarda() {
        const ahora = ids();
        if (ahora.join() === ultimo) return;
        const antes = l.map((x) => x.orden);
        ultimo = ahora.join();
        ahora.forEach((k, n) => { l.find((x) => x[id] === k).orden = n + 1; });
        try { await db.ordenaCarta(tabla, ahora); } catch (e) { l.forEach((x, n) => { x.orden = antes[n]; }); s.close(); handleError(e); }
      }
      ul.addEventListener('pointerdown', (e) => {
        const li = e.target.closest('li');
        if (!li || e.button) return;
        e.preventDefault();
        li.setPointerCapture(e.pointerId);
        li.classList.add('va');
        let y0 = e.clientY;
        const mueve = (ev) => {
          let dy = ev.clientY - y0;
          const otro = dy < 0 ? li.previousElementSibling : li.nextElementSibling;
          if (otro && Math.abs(dy) > otro.offsetHeight * 0.6) {
            const antes = li.offsetTop;
            if (dy < 0) otro.before(li); else otro.after(li);
            li.setPointerCapture(ev.pointerId); // al moverlo en el documento se suelta
            y0 += li.offsetTop - antes;
            dy = ev.clientY - y0;
          }
          li.style.transform = `translateY(${dy}px)`;
          const r = s.body.getBoundingClientRect();
          if (ev.clientY > r.bottom - 50) { const t = s.body.scrollTop; s.body.scrollTop += 8; y0 -= s.body.scrollTop - t; } else if (ev.clientY < r.top + 50) { const t = s.body.scrollTop; s.body.scrollTop -= 8; y0 -= s.body.scrollTop - t; }
        };
        const fin = () => { li.classList.remove('va'); li.style.transform = ''; li.removeEventListener('pointermove', mueve); li.removeEventListener('pointerup', fin); li.removeEventListener('pointercancel', fin); guarda(); };
        li.addEventListener('pointermove', mueve);
        li.addEventListener('pointerup', fin);
        li.addEventListener('pointercancel', fin);
      });
      ul.addEventListener('keydown', (e) => {
        const li = e.target.closest('li'), otro = e.key === 'ArrowUp' ? li.previousElementSibling : e.key === 'ArrowDown' ? li.nextElementSibling : null;
        if (!otro) return;
        e.preventDefault();
        if (e.key === 'ArrowUp') otro.before(li); else otro.after(li);
        e.target.focus();
        guarda();
      });
    }

    /* ---------- apartados ---------- */
    const clave = (s, usadas) => { const b = s + '-' + (window.PanelBlog.slugify(ed ? ed.x.nombre : '') || 'plato').slice(0, 55); let k = b, n = 2; while (usadas.includes(k)) k = `${b}-${n++}`; return k; };
    function editaGrupo(g) {
      const x = g || { titulo: '', antetitulo: '', nota: '', foto: null };
      const cat = g ? g.seccion : sec;
      const suyos = g ? deGrupo(g.id).filter((p) => p.estado !== 'oculto') : [];
      let foto = x.foto, idioma = 'es', marca = '';
      const s = sheet({
        size: 'lg',
        title: g ? 'Editar apartado' : `Apartado nuevo en ${SECCIONES.find((o) => o[0] === sec)[1]}`,
        body: `<div class="cg-dos" style="${tinte(cat)}">
          <div class="cg-ve"><div class="ct-vista cg-vista"></div><div class="ct-vpie"><span>Así se ve en la carta</span>${botonesIdioma()}</div></div>
          <div class="ct-form">
            <div class="field"><label for="cg-a">Etiqueta de arriba</label><input class="input" id="cg-a" data-campo="antetitulo" maxlength="60" value="${esc(x.antetitulo)}" placeholder="Entrantes del mundo"></div>
            <div class="field"><label for="cg-t">Título</label><input class="input input-lg" id="cg-t" data-campo="titulo" maxlength="60" value="${esc(x.titulo)}" placeholder="Batidos"></div>
            <div class="field"><label for="cg-n">Frase de debajo</label><input class="input" id="cg-n" data-campo="nota" maxlength="140" value="${esc(x.nota)}" placeholder="Para compartir en el centro de la mesa"></div>
            <div class="field"><span class="label">Foto alargada</span><p class="hint">Si no pones ninguna, sale la del primer plato.</p>
              <div class="btn-row"><label class="btn btn-soft btn-sm file-btn" data-campo="cabecera">${icon('upload')}<span></span><input type="file" accept="image/*"></label><button type="button" class="btn btn-danger-text btn-sm" data-sin>Quitar</button></div></div>
            <p class="hint">La etiqueta y la frase son opcionales. Todo se traduce solo al guardar.</p>
            <p class="field-error" role="alert"></p></div></div>`,
        foot: `${g ? `<button type="button" class="btn btn-danger-text" data-borra>${icon('trash')}Borrar</button>` : ''}<button type="button" class="btn btn-primary" data-guarda>${g ? 'Guardar' : 'Crear apartado'}</button>`
      });
      const q = (z) => s.el.querySelector(z), error = (t) => { q('.field-error').textContent = t; };
      const pon = vista(q('.cg-vista'), (campo) => { const c = q(`[data-campo="${campo}"]`); if (c) { c.scrollIntoView({ block: 'nearest' }); if (c.matches('input')) c.focus(); else $('input', c).click(); } });
      const valores = () => ({ titulo: limpia(q('#cg-t').value), antetitulo: limpia(q('#cg-a').value), nota: limpia(q('#cg-n').value), foto });
      const pinta = () => {
        q('.file-btn span').textContent = foto ? 'Cambiar foto' : 'Elegir foto';
        q('[data-sin]').hidden = !foto;
        const v = valores(), items = suyos.length ? suyos.slice(0, 2).map(enCarta) : [{ k: 'nuevo', n: 'Aquí salen los platos', d: 'Añádelos después de crear el apartado.', p: null, img: 'carta/arepa-budare' }];
        pon({ cat, grupo: grupoEnCarta(v, items), lang: idioma, tr: traducidos([v.titulo, v.antetitulo, v.nota].concat(...suyos.slice(0, 2).map(textosDe)), idioma), marca });
      };
      pinta();
      ['#cg-t', '#cg-a', '#cg-n'].forEach((z) => {
        q(z).addEventListener('input', () => { error(''); pinta(); });
        q(z).addEventListener('focus', () => { marca = q(z).dataset.campo; pinta(); });
        q(z).addEventListener('blur', () => { marca = ''; pinta(); });
      });
      q('.ct-idi').addEventListener('click', (e) => { const b = e.target.closest('[data-idi]'); if (!b) return; idioma = b.dataset.idi; s.el.querySelectorAll('[data-idi]').forEach((o) => o.setAttribute('aria-pressed', String(o === b))); pinta(); });
      q('[data-sin]').addEventListener('click', () => { foto = null; pinta(); });
      q('input[type=file]').addEventListener('change', async (e) => {
        const f = e.target.files[0], b = e.target.closest('.btn'); e.target.value = '';
        if (!f) return;
        b.classList.add('loading'); q('[data-guarda]').disabled = true; error('');
        try { foto = await sube(f, 1200); pinta(); } catch (er) { error(er.friendly || 'No se ha podido subir la foto.'); }
        b.classList.remove('loading'); q('[data-guarda]').disabled = false;
      });
      q('[data-guarda]').addEventListener('click', async (e) => {
        const b = e.currentTarget, f = valores(), titulo = f.titulo;
        if (!titulo) { error('Ponle un título.'); q('#cg-t').focus(); return; }
        if (g) f.id = g.id;
        else {
          let id = `${sec}-${window.PanelBlog.slugify(titulo) || 'apartado'}`.slice(0, 70), n = 2;
          const raiz = id; while (grupo(id)) id = `${raiz}-${n++}`;
          Object.assign(f, { id, seccion: sec, nombre: titulo, orden: gruposDe(sec).reduce((m, o) => Math.max(m, o.orden), 0) + 1 });
        }
        b.disabled = true; b.classList.add('loading');
        try {
          const r = await db.saveGrupoCarta(f, !g);
          if (g) Object.assign(g, r); else d.grupos.push(r);
          s.close(); platos(); toast(g ? 'Apartado guardado.' : 'Apartado creado. Añádele platos para que salga en la carta.'); faltan();
        } catch (er) { b.disabled = false; b.classList.remove('loading'); error(window.PanelData.friendly(er).friendly); }
      });
      if (g) q('[data-borra]').addEventListener('click', async (e) => {
        const n = deGrupo(g.id).length, b = e.currentTarget;
        if (n) { error(`Tiene ${n === 1 ? 'un plato' : n + ' platos'}. Bórralos o pásalos a otro apartado antes.`); return; }
        if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.lastChild.textContent = 'Toca otra vez para borrar'; setTimeout(() => { if (b.isConnected) { delete b.dataset.seguro; b.lastChild.textContent = 'Borrar'; } }, 3500); return; }
        b.disabled = true;
        try { await db.deleteGrupoCarta(g.id); d.grupos = d.grupos.filter((o) => o !== g); s.close(); platos(); toast('Apartado borrado.'); } catch (er) { b.disabled = false; error(window.PanelData.friendly(er).friendly); }
      });
    }

    /* ---------- fotos ---------- */
    async function sube(file, maxW, onP = () => {}) {
      if (!/^image\//.test(file.type) && !/\.(heic|heif|jpe?g|png|webp|avif)$/i.test(file.name)) { const e = new Error('no image'); e.friendly = `«${file.name}» no es una foto.`; throw e; }
      let blob;
      try { blob = await window.PanelBlog.compress(file, { maxW, maxH: 1400, target: 160 * 1024 }); } catch (e) { const er = new Error('compress'); er.friendly = `No hemos podido abrir «${file.name}». Prueba con otra foto (JPG o PNG).`; throw er; }
      return db.uploadImage(blob, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg'}`, onP, 'carta');
    }

    /* ---------- editor de un plato ---------- */
    function abre(p, g) {
      const x = p ? clone(p) : { k: null, grupo: g, nombre: '', descripcion: '', precio: null, foto: null, entera: false, veggie: false, vegano: false, opciones: [], estado: 'visible' };
      ed = { orig: p ? clone(p) : null, x, tr: {}, sub: ruta, subiendo: 0, traduceNombre: p ? !enEspanol(p.nombre) : true };
      Object.assign(ed, { precioTxt: aTexto(x.precio), idioma: 'es', abierta: false, idiomas: false, marca: '' });
      ed.inicio = foto_();
      pinta();
    }
    const foto_ = () => JSON.stringify([ed.x, ed.precioTxt, ed.tr, ed.traduceNombre]);
    const isDirty = () => !!ed && (ed.subiendo > 0 || foto_() !== ed.inicio);
    const cambia = (saving = false) => { bar.update({ dirty: isDirty(), saving, text: ed && ed.subiendo ? 'Subiendo la foto…' : 'Cambios sin guardar', saveLabel: ed && !ed.orig ? 'Añadir a la carta' : 'Guardar' }); verPlato(); };
    function undo() { const p = ed && ed.orig; if (!p) { ed = null; bar.update({ dirty: false }); location.hash = 'carta'; return; } abre(d.platos.find((q) => q.k === p.k) || p); toast('Cambios deshechos.', { type: 'info' }); }
    function discard() { ed = null; bar.update({ dirty: false }); }

    // botones grandes con dibujo para elegir una cosa
    const elige = (id, ops, v) => `<div class="ct-elige" role="group" id="${id}">${ops.map(([k, n, i]) => `<button type="button" data-v="${k}" aria-pressed="${k === v}">${icon(i)}<span>${n}</span></button>`).join('')}</div>`;
    function alElegir(id, f) { $(`#${id}`).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; $$(`#${id} [data-v]`).forEach((o) => o.setAttribute('aria-pressed', String(o === b))); f(b.dataset.v); cambia(); }); }
    let ponVista = null;
    function verPlato() {
      if (!ed || !ponVista) return;
      const x = clone(ed.x), g = grupo(x.grupo), pr = aPrecio(ed.precioTxt);
      x.precio = Number.isNaN(pr) ? null : pr;
      x.opciones = x.opciones.map((o) => Object.assign(o, { choices: o.choices.filter((c) => c.n.trim()).map((c) => { if (c.p === 'mal') delete c.p; if (c.add === 'mal') delete c.add; return c; }) })).filter((o) => o.choices.length);
      const it = enCarta(x), tr = traducidos(textosDe(x), ed.idioma, ed.tr);
      if (!ed.traduceNombre) tr[x.nombre] = '';
      ponVista({ cat: g.seccion, grupo: grupoEnCarta(g, [it]), lang: ed.idioma, tr, ficha: ed.abierta ? it.k : '', solo: innerWidth < 1080, marca: ed.marca });
      $('.ct-lado').style.cssText = tinte(g.seccion);
      $('.ct-vista').classList.toggle('abierta', ed.abierta);
      $('.ct-tapa').hidden = x.estado !== 'oculto';
    }
    // de la vista previa al campo que toca
    function irA(campo) {
      const el = $({ foto: '#ct-foto', nombre: '#ct-nombre', descripcion: '#ct-desc', precio: '#ct-precio', opciones: '#ct-ops-card' }[campo] || '#ct-grupo');
      el.scrollIntoView({ block: 'center', behavior: ctx.reducedMotion() ? 'auto' : 'smooth' });
      if (el.matches('input, textarea, select')) el.focus({ preventScroll: true });
    }

    function pinta() {
      const x = ed.x;
      root.innerHTML = `<a class="back" href="#carta">${icon('left')}Carta</a>
        <header class="view-head"><h1 id="h-carta">${ed.orig ? esc(ed.orig.nombre) : 'Plato nuevo'}</h1></header>
        <div class="ct-ed">
          <aside class="ct-lado" aria-label="Vista previa">
            <div class="seg seg-full" role="group" aria-label="Qué se ve" id="ct-modo"><button type="button" data-v="" aria-pressed="${!ed.abierta}">En la carta</button><button type="button" data-v="1" aria-pressed="${ed.abierta}">Al abrirlo</button></div>
            <div class="ct-vista"><p class="ct-tapa" hidden>${icon('eye-off')}Escondido: nadie lo ve</p></div>
            <div class="ct-vpie"><span>Toca algo para cambiarlo</span>${botonesIdioma()}</div>
          </aside>
          <div class="ct-col">
          <article class="card ct-form">
            <h2 class="ct-h">Lo básico</h2>
            <div class="ct-foto" id="ct-foto"><label class="ct-marco"><span class="ct-marco-in"></span><input type="file" accept="image/*" id="ct-file" aria-label="Foto del plato"></label>
              <div><button type="button" class="btn btn-danger-text btn-sm" id="ct-sinfoto">Quitar foto</button>
              <p class="hint">Mejor apaisada y con luz.</p></div></div>
            <div class="jg-regla ct-sin"><label for="ct-entera">Foto sin recortar<small>Para latas y botellas</small></label><input type="checkbox" class="switch" role="switch" id="ct-entera" ${x.entera ? 'checked' : ''}></div>
            <div class="field"><label for="ct-nombre">Nombre</label><input class="input input-lg" id="ct-nombre" data-marca="nombre" maxlength="80" value="${esc(x.nombre)}" placeholder="Reina Pepiada"><p class="field-error" id="ct-e-nombre" role="alert"></p></div>
            <div class="field"><label for="ct-desc">Descripción</label><textarea class="input" id="ct-desc" data-marca="descripcion" rows="3" maxlength="300" placeholder="Pollo, aguacate y mayonesa de la casa.">${esc(x.descripcion)}</textarea></div>
            <div class="field"><label for="ct-precio">Precio</label><span class="ct-eur ct-eur-g"><input class="input input-lg" id="ct-precio" data-marca="precio" inputmode="decimal" autocomplete="off" value="${esc(ed.precioTxt)}" placeholder="12,50"></span><p class="field-error" id="ct-e-precio" role="alert"></p></div>
          </article>
          <article class="card ct-form">
            <h2 class="ct-h">Cómo sale en la carta</h2>
            <div class="field"><span class="label">¿Se puede pedir?</span>${elige('ct-estado', ESTADOS, x.estado)}</div>
            <div class="field"><label for="ct-grupo">Apartado</label><select class="input" id="ct-grupo">${SECCIONES.map(([k, n]) => `<optgroup label="${n}">${gruposDe(k).map((g) => `<option value="${esc(g.id)}"${g.id === x.grupo ? ' selected' : ''}>${esc(g.titulo)}</option>`).join('')}</optgroup>`).join('')}</select></div>
            <div class="field"><span class="label">Tipo de plato</span>${elige('ct-tipo', DIETA, x.vegano ? 'vegano' : x.veggie ? 'veggie' : '')}</div>
          </article>
          <article class="card" id="ct-ops-card"><h2 class="ct-h">Opciones y extras</h2><div id="ct-ops"></div>
            <div class="ct-tipos">${Object.keys(TIPOS).map((t) => `<button type="button" data-tipo="${t}"><span class="ct-ej" aria-hidden="true">${TIPOS[t].ej}</span><strong>${icon('plus')}${TIPOS[t].n}</strong><small>${TIPOS[t].d}</small></button>`).join('')}</div></article>
          <details class="card ct-det"${ed.idiomas ? ' open' : ''}><summary><h2 class="ct-h">Idiomas</h2><span id="ct-tr-estado"></span>${icon('down')}</summary>
            <div class="jg-regla"><label for="ct-tn">Traducir también el nombre<small>Apágalo si es un nombre propio, como «Reina Pepiada»</small></label><input type="checkbox" class="switch" role="switch" id="ct-tn" ${ed.traduceNombre ? 'checked' : ''}></div>
            <div class="seg seg-full" role="group" aria-label="Idioma" id="ct-lang">${LANGS.map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${k === lengua}">${n}</button>`).join('')}</div>
            <div id="ct-idiomas"></div></details>
          ${ed.orig ? `<button type="button" class="btn btn-danger-text ct-borra">${icon('trash')}Borrar plato</button>` : ''}
          </div></div>`;
      ponVista = vista($('.ct-vista'), irA);
      pintaFoto(); pintaOps(); pintaIdiomas(); cambia();
      $('#ct-nombre').addEventListener('input', (e) => { x.nombre = e.target.value; $('#ct-e-nombre').textContent = ''; cambia(); });
      $('#ct-desc').addEventListener('input', (e) => { x.descripcion = e.target.value; cambia(); });
      $('#ct-precio').addEventListener('input', (e) => { ed.precioTxt = e.target.value; $('#ct-e-precio').textContent = ''; cambia(); });
      ['#ct-nombre', '#ct-desc'].forEach((z) => $(z).addEventListener('change', pintaIdiomas));
      $$('[data-marca]').forEach((i) => { i.addEventListener('focus', () => { ed.marca = i.dataset.marca; verPlato(); }); i.addEventListener('blur', () => { if (ed) { ed.marca = ''; verPlato(); } }); });
      $('#ct-grupo').addEventListener('change', (e) => { x.grupo = e.target.value; cambia(); });
      $('#ct-entera').addEventListener('change', (e) => { x.entera = e.target.checked; pintaFoto(); cambia(); });
      $('#ct-tn').addEventListener('change', (e) => { ed.traduceNombre = e.target.checked; pintaIdiomas(); cambia(); });
      alElegir('ct-estado', (v) => { x.estado = v; });
      alElegir('ct-tipo', (v) => { x.vegano = v === 'vegano'; x.veggie = !!v; });
      alElegir('ct-modo', (v) => { ed.abierta = !!v; });
      const idioma = (v) => { ed.idioma = v; $$('[data-idi]').forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.idi === v))); if (v !== 'es') { lengua = v; $$('#ct-lang [data-v]').forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.v === v))); pintaIdiomas(); } verPlato(); };
      $('.ct-idi').addEventListener('click', (e) => { const b = e.target.closest('[data-idi]'); if (b) idioma(b.dataset.idi); });
      $('#ct-lang').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) idioma(b.dataset.v); });
      $('.ct-det').addEventListener('toggle', (e) => { if (ed) ed.idiomas = e.target.open; });
      $('#ct-file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) ponFoto(f, (url) => { x.foto = url; x.entera = false; $('#ct-entera').checked = false; pintaFoto(); }); });
      $('#ct-sinfoto').addEventListener('click', () => { x.foto = null; pintaFoto(); cambia(); });
      $$('[data-tipo]').forEach((b) => b.addEventListener('click', () => {
        const t = b.dataset.tipo;
        x.opciones.push(Object.assign({ type: t, t: TIPOS[t].t, choices: [{ n: '' }, { n: '' }] }, t === 'one' ? { req: true } : t === 'pick' ? { n: 2 } : {}));
        pintaOps(); cambia();
        const ult = $$('.ct-op').pop(); ult.scrollIntoView({ block: 'center', behavior: ctx.reducedMotion() ? 'auto' : 'smooth' }); $('.ct-op-t', ult).select();
      }));
      if (ed.orig) $('.ct-borra').addEventListener('click', borra);
    }

    async function ponFoto(file, listo) {
      const mio = ed;
      mio.subiendo++; cambia();
      const m = $('.ct-marco'); if (m) m.classList.add('subiendo');
      try { const url = await sube(file, 1000); listo(url); } catch (e) { if (e.friendly && !e.auth) toast(e.friendly, { type: 'error' }); else handleError(e, () => ponFoto(file, listo)); }
      mio.subiendo--;
      if (ed === mio) { $('.ct-marco').classList.remove('subiendo'); cambia(); }
    }
    function pintaFoto() {
      const x = ed.x;
      $('.ct-marco-in').innerHTML = `${x.foto ? `<img class="${x.entera ? 'entera' : ''}" src="${esc(src(x.foto))}" alt="">` : ''}<b>${icon('image')}${x.foto ? 'Cambiar' : 'Añadir foto'}</b>`;
      $('.ct-marco').classList.toggle('vacia', !x.foto);
      $('#ct-sinfoto').hidden = !x.foto;
    }

    /* ----- opciones ----- */
    function pintaOps() {
      const ops = ed.x.opciones, el = $('#ct-ops');
      el.innerHTML = ops.length ? ops.map((o, i) => `<fieldset class="ct-op" data-i="${i}">
        <legend class="sr-only">${esc(o.t)}</legend>
        <header><span class="ct-tipo">${TIPOS[o.type].n}</span><button type="button" class="ct-mas" data-op aria-label="Más opciones">${icon('dots')}</button></header>
        <input class="input ct-op-t" maxlength="80" value="${esc(o.t)}" aria-label="Qué se pregunta" placeholder="${esc(TIPOS[o.type].t)}">
        <ul>${o.choices.map((c, j) => `<li data-j="${j}">
          <label class="ct-mini${c.img ? '' : ' vacia'}" title="Foto de esta opción">${c.img ? `<img class="${c.pk ? 'entera' : ''}" src="${esc(src(c.img))}" alt="">` : icon('image')}<input type="file" accept="image/*" aria-label="Foto de ${esc(c.n || 'la opción')}"></label>
          <input class="input ct-c-n" maxlength="80" value="${esc(c.n)}" placeholder="Opción ${j + 1}" aria-label="Opción ${j + 1}">
          ${o.type === 'pick' ? '' : `<span class="ct-eur${o.type === 'many' ? ' suma' : ''}"><input class="input ct-c-p" inputmode="decimal" autocomplete="off" value="${esc(aTexto(o.type === 'many' ? c.add : c.p))}" placeholder="${o.type === 'many' ? '0' : esc(ed.precioTxt || '—')}" aria-label="${o.type === 'many' ? 'Suplemento' : 'Precio con esta opción'}"></span>`}
          <button type="button" class="ct-x" data-quita aria-label="Quitar ${esc(c.n || 'opción')}">${icon('x')}</button></li>`).join('')}</ul>
        <button type="button" class="btn btn-ghost btn-sm" data-otra>${icon('plus')}Otra opción</button>
        ${o.type === 'one' ? '<p class="hint">El precio es el total del plato con esa opción. Vacío, vale el precio normal.</p>' : o.type === 'many' ? '<p class="hint">Lo que pongas se suma al precio del plato.</p>' : ''}
        ${o.type === 'pick' ? `<div class="jg-regla"><label for="ct-n${i}">Cuántas se eligen</label>${paso(`ct-n${i}`, o.n, 1, 20)}</div>` : `<div class="jg-regla"><label for="ct-r${i}">Hay que elegir algo</label><input type="checkbox" class="switch" role="switch" id="ct-r${i}" data-req ${o.req ? 'checked' : ''}></div>`}
        ${o.type === 'many' ? `<div class="jg-regla"><label for="ct-n${i}">Máximo por persona<small>0 = sin límite</small></label>${paso(`ct-n${i}`, o.max || 0, 0, 20)}</div>` : ''}
        <p class="field-error" role="alert"></p></fieldset>`).join('') : '';
      $('.ct-tipos').setAttribute('aria-label', ops.length ? 'Añadir otra' : 'Añadir opciones');
      $$('.ct-op', el).forEach((f) => {
        const i = +f.dataset.i, o = ops[i], re = () => { pintaOps(); pintaIdiomas(); cambia(); };
        $('.ct-op-t', f).addEventListener('input', (e) => { o.t = e.target.value; cambia(); });
        $$('.ct-op-t, .ct-c-n', f).forEach((n) => n.addEventListener('change', pintaIdiomas));
        $('[data-op]', f).addEventListener('click', (e) => menu(e.currentTarget, [
          i > 0 && { label: 'Subir', icon: 'up', run: () => { ops.splice(i - 1, 0, ops.splice(i, 1)[0]); re(); } },
          i < ops.length - 1 && { label: 'Bajar', icon: 'down', run: () => { ops.splice(i + 1, 0, ops.splice(i, 1)[0]); re(); } },
          { label: 'Quitar', icon: 'trash', danger: true, run: () => { ops.splice(i, 1); re(); } }
        ].filter(Boolean)));
        $('[data-otra]', f).addEventListener('click', () => { o.choices.push({ n: '' }); re(); $$(`.ct-op[data-i="${i}"] .ct-c-n`).pop().focus(); });
        const req = $('[data-req]', f); if (req) req.addEventListener('change', () => { o.req = req.checked; cambia(); });
        const st = $('.stepper', f);
        if (st) {
          const inp = $('input', st), pon = (v) => { v = Math.min(+inp.max, Math.max(+inp.min, Math.round(v) || 0)); inp.value = v; if (o.type === 'pick') o.n = v; else if (v) o.max = v; else delete o.max; cambia(); };
          $$('[data-paso]', st).forEach((b) => b.addEventListener('click', () => pon(+inp.value + +b.dataset.paso)));
          inp.addEventListener('change', () => pon(+inp.value));
        }
        $$('li', f).forEach((li) => {
          const c = o.choices[+li.dataset.j], campo = o.type === 'many' ? 'add' : 'p';
          $('.ct-c-n', li).addEventListener('input', (e) => { c.n = e.target.value; cambia(); });
          const pr = $('.ct-c-p', li);
          if (pr) pr.addEventListener('input', () => { const v = aPrecio(pr.value); pr.classList.toggle('invalid', Number.isNaN(v)); if (v == null) delete c[campo]; else c[campo] = Number.isNaN(v) ? 'mal' : v; cambia(); });
          $('[data-quita]', li).addEventListener('click', () => { o.choices.splice(+li.dataset.j, 1); re(); });
          $('input[type=file]', li).addEventListener('change', (e) => { const file = e.target.files[0]; if (file) ponFoto(file, (url) => { c.img = url; delete c.pk; if (ed) pintaOps(); }); });
        });
      });
    }
    const paso = (id, v, min, max) => `<div class="stepper"><button type="button" class="step" data-paso="-1" aria-label="Menos">−</button><input id="${id}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${v}"><button type="button" class="step" data-paso="1" aria-label="Más">+</button></div>`;

    /* ----- idiomas del plato ----- */
    const deNombre = (es) => es === limpia(ed.x.nombre) && !ed.traduceNombre;
    function pintaIdiomas() {
      const el = $('#ct-idiomas');
      if (!el) return;
      const nf = [...new Set(textosDe(ed.x).map(limpia).filter(Boolean))].filter((t) => !deNombre(t) && incompleto(t)).length;
      $('#ct-tr-estado').textContent = nf ? 'Se traduce solo al guardar' : 'Traducido a 5 idiomas';
      const ts = [...new Set(textosDe(ed.x).map(limpia).filter(Boolean))].filter((t) => !deNombre(t));
      el.innerHTML = ts.length ? ts.map((es) => {
        const v = ed.tr[es] && lengua in ed.tr[es] ? ed.tr[es][lengua] : guardada(es, lengua);
        const T = es.length > 45 ? 'textarea' : 'input', at = `class="input" maxlength="400" lang="${lengua}" data-es="${esc(es)}" aria-label="${esc(es)}" placeholder="${v === undefined ? 'Se traduce solo al guardar' : esc(es)}"`;
        return `<div class="ct-tr"><p>${esc(es)}</p>${T === 'input' ? `<input ${at} value="${esc(v || '')}">` : `<textarea rows="2" ${at}>${esc(v || '')}</textarea>`}</div>`;
      }).join('') + '<p class="hint">Si borras una traducción, ese texto sale en español. Si otro plato usa el mismo texto, cambia en los dos.</p>' : '<p class="hint">Escribe el plato y se traduce solo al guardar.</p>';
      $$('[data-es]', el).forEach((i) => i.addEventListener('input', () => {
        const es = i.dataset.es, v = limpia(i.value), t = ed.tr[es] = ed.tr[es] || {};
        if (v === (guardada(es, lengua) || '')) { delete t[lengua]; if (!Object.keys(t).length) delete ed.tr[es]; } else t[lengua] = v;
        cambia();
      }));
    }

    /* ----- guardar y borrar ----- */
    function repasa() {
      const x = clone(ed.x);
      x.nombre = limpia(x.nombre); x.descripcion = limpia(x.descripcion); x.precio = aPrecio(ed.precioTxt);
      const mal = (el, t) => { el.textContent = t; el.scrollIntoView({ block: 'center' }); return null; };
      if (!x.nombre) return mal($('#ct-e-nombre'), 'Ponle un nombre al plato.');
      if (Number.isNaN(x.precio)) return mal($('#ct-e-precio'), 'Escribe solo el número, por ejemplo 12,50.');
      for (let i = 0; i < x.opciones.length; i++) {
        const o = x.opciones[i], er = $(`.ct-op[data-i="${i}"] .field-error`);
        er.textContent = '';
        o.t = limpia(o.t) || TIPOS[o.type].t;
        o.choices = o.choices.map((c) => Object.assign(c, { n: limpia(c.n) })).filter((c) => c.n);
        if (!o.choices.length) return mal(er, 'Escribe al menos una opción, o quítala entera.');
        if (o.choices.some((c) => c.p === 'mal' || c.add === 'mal')) return mal(er, 'Hay un precio que no es un número.');
        if (new Set(o.choices.map((c) => c.n)).size < o.choices.length) return mal(er, 'Hay dos opciones con el mismo nombre.');
        if (o.type === 'pick' && o.n > o.choices.length) return mal(er, `Pides elegir ${o.n}, pero solo hay ${o.choices.length}.`);
      }
      return x;
    }
    let guardando = false;
    async function save() {
      if (!ed || guardando) return;
      if (ed.subiendo) { toast('Espera a que termine de subir la foto.', { type: 'info' }); return; }
      const x = repasa();
      if (!x) return;
      const mio = ed, nuevo = !mio.orig;
      if (nuevo || x.grupo !== mio.orig.grupo) x.orden = deGrupo(x.grupo).reduce((m, p) => Math.max(m, p.orden), 0) + 1;
      if (nuevo) x.k = clave(grupo(x.grupo).seccion, d.platos.map((p) => p.k));
      // traducciones a mano, y el nombre en español si es un nombre propio
      const filas = Object.keys(mio.tr).filter((es) => textosDe(x).includes(es)).map((es) => ({ es, tr: Object.assign({}, d.textos[es], mio.tr[es]) }));
      const nom = x.nombre;
      if (!mio.traduceNombre && !enEspanol(nom)) {
        const vacio = Object.fromEntries(LANGS.map(([l]) => [l, ''])), f = filas.find((q) => q.es === nom);
        if (f) f.tr = vacio; else filas.push({ es: nom, tr: vacio });
      } else if (mio.traduceNombre && enEspanol(nom) && !mio.tr[nom]) {
        filas.push({ es: nom, tr: {} }); // se acaba de encender: fuera el "déjalo en español" para que se traduzca
      }
      guardando = true; cambia(true);
      try {
        if (filas.length) { await db.saveCartaTextos(filas); filas.forEach((f) => { d.textos[f.es] = f.tr; }); }
        const r = await db.savePlato(x, nuevo);
        const i = d.platos.findIndex((p) => p.k === r.k);
        if (i < 0) d.platos.push(r); else d.platos[i] = r;
        guardando = false;
        if (ed !== mio) { faltan(); return; }
        sec = grupo(r.grupo).seccion;
        ruta = r.k;
        if (nuevo) { history.replaceState(null, '', '#carta/' + r.k); ctx.setHash('carta/' + r.k); }
        if (nuevo) abre(r);
        else {
          // el mismo plato: se queda todo donde estaba (la vista previa no parpadea)
          Object.assign(mio.x, clone(r));
          Object.assign(mio, { orig: clone(r), tr: {}, precioTxt: aTexto(r.precio) });
          mio.inicio = foto_();
          $('#h-carta').textContent = r.nombre;
          $('#ct-nombre').value = r.nombre; $('#ct-desc').value = r.descripcion; $('#ct-precio').value = mio.precioTxt;
          pintaOps(); pintaIdiomas(); cambia();
        }
        toast(nuevo ? 'Añadido a la carta.' : 'Guardado. En la web sale en unos segundos.');
        faltan();
      } catch (e) { guardando = false; cambia(); handleError(e, save); }
    }
    async function borra() {
      const p = ed.orig;
      const r = await ask({ title: `¿Borrar «${p.nombre}»?`, text: 'Se quita de la carta para siempre. Si solo se ha acabado, márcalo como agotado o escóndelo.', options: [{ value: '', label: 'Cancelar', kind: 'ghost' }, { value: 'ok', label: 'Borrar plato', kind: 'danger' }] });
      if (r !== 'ok') return;
      const b = $('.ct-borra'); b.disabled = true;
      try { await db.deletePlato(p.k); d.platos = d.platos.filter((q) => q.k !== p.k); discard(); toast('Plato borrado.'); location.hash = 'carta'; } catch (e) { b.disabled = false; handleError(e, borra); }
    }

    return { route, isDirty, discard, save: () => { if (ed && isDirty()) save(); } };
  }
  window.PanelCarta = PanelCarta;
})();
