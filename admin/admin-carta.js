/*
 * Panel de Quim · Carta: platos, precios, fotos, opciones, apartados y traducciones.
 * admin.js la arranca con window.PanelCarta(ctx) y llama a route(sub), isDirty(), discard() y save().
 *   #carta            lista por secciones          #carta/nuevo/<apartado>   plato nuevo          #carta/<clave>   editar un plato
 * Datos: supabase/carta.sql. La web mira la carta cada pocos segundos, así que lo guardado sale solo (cartas/carta-datos.js).
 *
 * Traducciones: una por texto en español, compartida por todos los platos que lo usen. Primero vale lo guardado en carta_textos
 * y, si no, lo de cartas/carta-i18n.js. '' = se queda en español a propósito. Lo que falte se traduce solo con MyMemory
 * (gratis, sin clave, unos 5.000 caracteres al día); si se acaba el cupo, se intenta otra vez al volver a abrir la sección.
 */
(function () {
  'use strict';
  const SECCIONES = [['bebidas', 'Bebidas'], ['aperitivos', 'Entrantes'], ['arepas', 'Principales'], ['postres', 'Postres']];
  const LANGS = [['en', 'Inglés'], ['ca', 'Catalán'], ['fr', 'Francés'], ['de', 'Alemán'], ['it', 'Italiano']];
  const ESTADOS = [['visible', 'A la venta'], ['agotado', 'Agotado'], ['oculto', 'Escondido']];
  const TIPOS = {
    one: { n: 'Elegir una', menu: 'Elegir una: tamaño, sabor…', t: 'Elige una' },
    many: { n: 'Extras', menu: 'Extras que se suman', t: 'Añade extras' },
    pick: { n: 'Elegir varias', menu: 'Elegir varias: 2 sabores…', t: 'Elige 2' }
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
    const $ = (s, r = root) => r.querySelector(s);
    const $$ = (s, r = root) => Array.from(r.querySelectorAll(s));
    const bar = ctx.savebar({ view: 'carta', onSave: () => save(), onUndo: () => undo() });
    let d = null;              // { grupos, platos, textos: { es: { en… } } }
    let cargando = null;
    let sec = 'arepas';
    let busca = '';
    let ed = null;             // { orig, x (borrador), tr: { es: { en… } } (tocadas a mano), sub, traduceNombre }
    let ruta = '';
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
      if (!ruta) { lista(); faltan(); return; }
      const nuevo = ruta.match(/^nuevo\/(.+)$/);
      const p = nuevo ? null : d.platos.find((x) => x.k === ruta);
      if (!p && !(nuevo && grupo(nuevo[1]))) { toast('Ese plato ya no está en la carta.', { type: 'error' }); location.hash = 'carta'; return; }
      abre(p, nuevo && nuevo[1]);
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

    /* ---------- textos y traducciones ---------- */
    const textosDe = (p) => [p.nombre, p.descripcion].concat(...(p.opciones || []).map((o) => [o.t].concat(o.choices.map((c) => c.n)))).filter(Boolean);
    const guardada = (es, l) => { const t = d.textos[es]; return t && l in t ? t[l] : ((window.I18N || {})[l] || {})[es]; }; // undefined = falta
    const incompleto = (es) => LANGS.some(([l]) => guardada(es, l) === undefined);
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
      if (hechos) { toast(hechos === 1 ? 'Traducido a 5 idiomas.' : `${hechos} textos traducidos a 5 idiomas.`); if (ed) pintaIdiomas(); }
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
    const fila = (p) => `<li class="ct-fila ct-${p.estado}">
      <a href="#carta/${esc(p.k)}"><img class="${p.entera ? 'entera' : ''}" src="${esc(src(p.foto))}" alt="" width="64" height="64" loading="lazy">
        <span class="ct-txt"><strong>${esc(p.nombre)}</strong><span>${precioDe(p)}</span></span>
        ${p.estado !== 'visible' ? `<span class="pill ${p.estado === 'agotado' ? 'pill-ok' : 'pill-done'}">${p.estado === 'agotado' ? 'Agotado' : 'Escondido'}</span>` : ''}</a>
      <button type="button" class="ct-mas" data-plato="${esc(p.k)}" aria-label="Más opciones de ${esc(p.nombre)}">${icon('dots')}</button></li>`;

    function lista() {
      root.innerHTML = `
        <header class="view-head"><div><h1 id="h-carta">Carta</h1><p class="lead">Lo que cambies aquí sale en la web en unos segundos.</p></div>
          <a class="btn btn-soft btn-sm" href="/carta" target="_blank" rel="noopener">${icon('external')}Ver la carta</a></header>
        <label class="ct-busca">${icon('search')}<span class="sr-only">Buscar un plato</span><input class="input" type="search" placeholder="Buscar un plato" value="${esc(busca)}" autocomplete="off"></label>
        <p class="ct-aviso" id="ct-aviso" role="status" hidden></p>
        <div class="seg seg-full ct-secs" role="group" aria-label="Secciones">${SECCIONES.map(([k, n]) => `<button type="button" data-sec="${k}">${n}</button>`).join('')}</div>
        <div id="ct-lista"></div>`;
      $('.ct-busca input').addEventListener('input', (e) => { busca = e.target.value; platos(); });
      $$('[data-sec]').forEach((b) => b.addEventListener('click', () => { sec = b.dataset.sec; busca = ''; $('.ct-busca input').value = ''; platos(); }));
      platos();
      avisoTr();
    }
    function platos() {
      const q = norm(busca.trim()), el = $('#ct-lista');
      if (!el) return;
      $$('[data-sec]').forEach((b) => b.setAttribute('aria-pressed', String(!q && b.dataset.sec === sec)));
      if (q) {
        const r = d.platos.filter((p) => norm(p.nombre + ' ' + p.descripcion).includes(q));
        el.innerHTML = `<article class="card">${r.length ? `<ul class="ct-filas">${r.map(fila).join('')}</ul>` : `<p class="hint">No hay ningún plato con «${esc(busca.trim())}».</p>`}</article>`;
      } else {
        el.innerHTML = gruposDe(sec).map((g) => {
          const ps = deGrupo(g.id);
          return `<article class="card ct-grupo"><header class="card-head"><h2>${esc(g.titulo)}</h2>
            <button type="button" class="ct-mas" data-grupo="${esc(g.id)}" aria-label="Más opciones de ${esc(g.titulo)}">${icon('dots')}</button></header>
            ${ps.length ? `<ul class="ct-filas">${ps.map(fila).join('')}</ul>` : '<p class="hint">Vacío. En la carta no sale hasta que tenga un plato.</p>'}
            <a class="btn btn-soft btn-sm ct-nuevo" href="#carta/nuevo/${esc(g.id)}">${icon('plus')}Añadir plato</a></article>`;
        }).join('') + `<button type="button" class="btn btn-ghost btn-block ct-apartado">${icon('plus')}Añadir apartado</button>`;
        $('.ct-apartado').addEventListener('click', () => editaGrupo(null));
      }
      $$('[data-plato]', el).forEach((b) => b.addEventListener('click', () => menuPlato(b, d.platos.find((p) => p.k === b.dataset.plato))));
      $$('[data-grupo]', el).forEach((b) => b.addEventListener('click', () => menuGrupo(b, grupo(b.dataset.grupo))));
    }
    function menuPlato(b, p) {
      const l = deGrupo(p.grupo), i = l.indexOf(p);
      menu(b, [
        p.estado === 'agotado' ? { label: 'Vuelve a haber', icon: 'check', run: () => estado(p, 'visible') } : { label: 'Marcar agotado', icon: 'ban', run: () => estado(p, 'agotado') },
        p.estado === 'oculto' ? { label: 'Enseñar en la carta', icon: 'eye', run: () => estado(p, 'visible') } : { label: 'Esconder de la carta', icon: 'eye-off', run: () => estado(p, 'oculto') },
        i > 0 && { label: 'Subir', icon: 'up', run: () => mueve('platos', l.map((x) => x.k), i, -1) },
        i < l.length - 1 && { label: 'Bajar', icon: 'down', run: () => mueve('platos', l.map((x) => x.k), i, 1) }
      ].filter(Boolean));
    }
    function menuGrupo(b, g) {
      const l = gruposDe(g.seccion), i = l.indexOf(g);
      menu(b, [
        { label: 'Editar apartado', icon: 'pen', run: () => editaGrupo(g) },
        i > 0 && { label: 'Subir', icon: 'up', run: () => mueve('grupos', l.map((x) => x.id), i, -1) },
        i < l.length - 1 && { label: 'Bajar', icon: 'down', run: () => mueve('grupos', l.map((x) => x.id), i, 1) }
      ].filter(Boolean));
    }
    async function estado(p, e) {
      const antes = p.estado;
      p.estado = e; platos();
      try { await db.savePlato({ k: p.k, estado: e }); toast(e === 'visible' ? `${p.nombre} vuelve a estar a la venta.` : e === 'agotado' ? `${p.nombre} sale como agotado.` : `${p.nombre} ya no se ve en la carta.`); } catch (er) { p.estado = antes; platos(); handleError(er, () => estado(p, e)); }
    }
    async function mueve(tabla, ids, i, a) {
      [ids[i], ids[i + a]] = [ids[i + a], ids[i]];
      const l = tabla === 'platos' ? d.platos : d.grupos, id = tabla === 'platos' ? 'k' : 'id';
      const antes = l.map((x) => x.orden);
      ids.forEach((k, n) => { l.find((x) => x[id] === k).orden = n + 1; });
      platos();
      try { await db.ordenaCarta(tabla, ids); } catch (e) { l.forEach((x, n) => { x.orden = antes[n]; }); platos(); handleError(e); }
    }

    /* ---------- apartados ---------- */
    const clave = (s, usadas) => { const b = s + '-' + (window.PanelBlog.slugify(ed ? ed.x.nombre : '') || 'plato').slice(0, 55); let k = b, n = 2; while (usadas.includes(k)) k = `${b}-${n++}`; return k; };
    function editaGrupo(g) {
      const x = g || { titulo: '', nota: '', foto: null };
      let foto = x.foto;
      const s = sheet({
        title: g ? 'Editar apartado' : `Apartado nuevo en ${SECCIONES.find((q) => q[0] === sec)[1]}`,
        body: `<div class="ct-form">
          <div class="field"><label for="cg-t">Nombre</label><input class="input" id="cg-t" maxlength="60" value="${esc(x.titulo)}" placeholder="Batidos"></div>
          <div class="field"><label for="cg-n">Frase debajo del nombre</label><input class="input" id="cg-n" maxlength="140" value="${esc(x.nota)}" placeholder="Para compartir en el centro de la mesa"><p class="hint">Puedes dejarla vacía.</p></div>
          <div class="field"><span class="label">Foto de cabecera</span><div class="ct-cab"><img alt="" hidden><p class="hint">Sin foto propia, sale la del primer plato.</p></div>
            <div class="btn-row"><label class="btn btn-soft btn-sm file-btn">${icon('upload')}<span>Elegir foto</span><input type="file" accept="image/*"></label><button type="button" class="btn btn-danger-text btn-sm" data-sin>Quitar</button></div></div>
          <p class="field-error" role="alert"></p></div>`,
        foot: `${g ? `<button type="button" class="btn btn-danger-text" data-borra>${icon('trash')}Borrar</button>` : ''}<button type="button" class="btn btn-primary" data-guarda>Guardar</button>`
      });
      const q = (z) => s.el.querySelector(z), error = (t) => { q('.field-error').textContent = t; };
      const pinta = () => { const im = q('.ct-cab img'); im.hidden = !foto; if (foto) im.src = src(foto); q('.ct-cab .hint').hidden = !!foto; q('[data-sin]').hidden = !foto; };
      pinta();
      q('[data-sin]').addEventListener('click', () => { foto = null; pinta(); });
      q('input[type=file]').addEventListener('change', async (e) => {
        const f = e.target.files[0], b = e.target.closest('.btn'); e.target.value = '';
        if (!f) return;
        b.classList.add('loading'); q('[data-guarda]').disabled = true; error('');
        try { foto = await sube(f, 1200); pinta(); } catch (er) { error(er.friendly || 'No se ha podido subir la foto.'); }
        b.classList.remove('loading'); q('[data-guarda]').disabled = false;
      });
      q('[data-guarda]').addEventListener('click', async (e) => {
        const b = e.currentTarget, titulo = limpia(q('#cg-t').value);
        if (!titulo) { error('Ponle un nombre.'); q('#cg-t').focus(); return; }
        const f = { titulo, nota: limpia(q('#cg-n').value), foto };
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
      ed.precioTxt = aTexto(x.precio);
      ed.inicio = foto_();
      pinta();
    }
    const foto_ = () => JSON.stringify([ed.x, ed.precioTxt, ed.tr, ed.traduceNombre]);
    const isDirty = () => !!ed && (ed.subiendo > 0 || foto_() !== ed.inicio);
    const cambia = (saving = false) => bar.update({ dirty: isDirty(), saving, text: ed && ed.subiendo ? 'Subiendo la foto…' : 'Cambios sin guardar', saveLabel: ed && !ed.orig ? 'Añadir a la carta' : 'Guardar' });
    function undo() { const p = ed && ed.orig; if (!p) { ed = null; bar.update({ dirty: false }); location.hash = 'carta'; return; } abre(d.platos.find((q) => q.k === p.k) || p); toast('Cambios deshechos.', { type: 'info' }); }
    function discard() { ed = null; bar.update({ dirty: false }); }

    const seg = (id, ops, v) => `<div class="seg seg-full" role="group" id="${id}">${ops.map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${k === v}">${n}</button>`).join('')}</div>`;
    function seg_(id, f) { $(`#${id}`).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; $$(`#${id} [data-v]`).forEach((o) => o.setAttribute('aria-pressed', String(o === b))); f(b.dataset.v); cambia(); }); }

    function pinta() {
      const x = ed.x;
      root.innerHTML = `<a class="back" href="#carta">${icon('left')}Carta</a>
        <header class="view-head"><h1 id="h-carta">${ed.orig ? esc(ed.orig.nombre) : 'Plato nuevo'}</h1></header>
        <div class="ct-ed">
          <article class="card ct-foto"><h2 class="sr-only">Foto</h2><div class="ct-marco"></div>
            <div class="btn-row"><label class="btn btn-soft btn-sm file-btn">${icon('upload')}<span></span><input type="file" accept="image/*" id="ct-file"></label><button type="button" class="btn btn-danger-text btn-sm" id="ct-sinfoto">Quitar</button></div>
            <div class="jg-regla"><label for="ct-entera">Enseñar la foto entera<small>Para latas y botellas</small></label><input type="checkbox" class="switch" role="switch" id="ct-entera" ${x.entera ? 'checked' : ''}></div>
          </article>
          <div class="ct-col">
          <article class="card ct-form">
            <div class="field"><label for="ct-nombre">Nombre</label><input class="input input-lg" id="ct-nombre" maxlength="80" value="${esc(x.nombre)}" placeholder="Reina Pepiada"><p class="field-error" id="ct-e-nombre" role="alert"></p></div>
            <div class="field"><label for="ct-desc">Descripción</label><textarea class="input" id="ct-desc" rows="3" maxlength="300" placeholder="Pollo, aguacate y mayonesa de la casa.">${esc(x.descripcion)}</textarea></div>
            <div class="field"><label for="ct-precio">Precio</label><span class="ct-eur"><input class="input" id="ct-precio" inputmode="decimal" autocomplete="off" value="${esc(ed.precioTxt)}" placeholder="12,50"></span><p class="hint">Si lo dejas vacío, sale sin precio.</p><p class="field-error" id="ct-e-precio" role="alert"></p></div>
            <div class="field"><label for="ct-grupo">Dónde sale</label><select class="input" id="ct-grupo">${SECCIONES.map(([s, n]) => `<optgroup label="${n}">${gruposDe(s).map((g) => `<option value="${esc(g.id)}"${g.id === x.grupo ? ' selected' : ''}>${esc(g.titulo)}</option>`).join('')}</optgroup>`).join('')}</select></div>
            <div class="field"><span class="label">Estado</span>${seg('ct-estado', ESTADOS, x.estado)}</div>
            <div class="field"><span class="label">Tipo</span>${seg('ct-tipo', [['', 'Normal'], ['veggie', 'Veggie'], ['vegano', 'Vegano']], x.vegano ? 'vegano' : x.veggie ? 'veggie' : '')}</div>
          </article>
          <article class="card"><header class="card-head"><h2>Opciones</h2><button type="button" class="btn btn-soft btn-sm" id="ct-mas-op">${icon('plus')}Añadir</button></header><div id="ct-ops"></div></article>
          <article class="card"><h2 class="card-title">Idiomas</h2>
            <div class="jg-regla ct-tn"><label for="ct-tn">Traducir también el nombre<small>Apágalo si es un nombre propio, como «Reina Pepiada»</small></label><input type="checkbox" class="switch" role="switch" id="ct-tn" ${ed.traduceNombre ? 'checked' : ''}></div>
            <div class="seg seg-full" role="group" aria-label="Idioma" id="ct-lang">${LANGS.map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${k === lengua}">${n}</button>`).join('')}</div>
            <div id="ct-idiomas"></div></article>
          ${ed.orig ? `<button type="button" class="btn btn-danger-text ct-borra">${icon('trash')}Borrar plato</button>` : ''}
          </div></div>`;
      pintaFoto(); pintaOps(); pintaIdiomas(); cambia();
      $('#ct-nombre').addEventListener('input', (e) => { x.nombre = e.target.value; $('#ct-e-nombre').textContent = ''; cambia(); });
      $('#ct-desc').addEventListener('input', (e) => { x.descripcion = e.target.value; cambia(); });
      $('#ct-precio').addEventListener('input', (e) => { ed.precioTxt = e.target.value; $('#ct-e-precio').textContent = ''; cambia(); });
      ['#ct-nombre', '#ct-desc'].forEach((s) => $(s).addEventListener('change', pintaIdiomas));
      $('#ct-grupo').addEventListener('change', (e) => { x.grupo = e.target.value; cambia(); });
      $('#ct-entera').addEventListener('change', (e) => { x.entera = e.target.checked; pintaFoto(); cambia(); });
      $('#ct-tn').addEventListener('change', (e) => { ed.traduceNombre = e.target.checked; pintaIdiomas(); cambia(); });
      seg_('ct-estado', (v) => { x.estado = v; });
      seg_('ct-tipo', (v) => { x.vegano = v === 'vegano'; x.veggie = !!v; });
      seg_('ct-lang', (v) => { lengua = v; pintaIdiomas(); });
      $('#ct-file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) ponFoto(f, (url) => { x.foto = url; x.entera = false; $('#ct-entera').checked = false; pintaFoto(); }); });
      $('#ct-sinfoto').addEventListener('click', () => { x.foto = null; pintaFoto(); cambia(); });
      $('#ct-mas-op').addEventListener('click', (e) => menu(e.currentTarget, Object.keys(TIPOS).map((t) => ({ label: TIPOS[t].menu, run: () => {
        x.opciones.push(Object.assign({ type: t, t: TIPOS[t].t, choices: [{ n: '' }, { n: '' }] }, t === 'one' ? { req: true } : t === 'pick' ? { n: 2 } : {}));
        pintaOps(); cambia();
        const ult = $$('.ct-op').pop(); ult.scrollIntoView({ block: 'center', behavior: ctx.reducedMotion() ? 'auto' : 'smooth' }); $('.ct-op-t', ult).select();
      } }))));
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
      $('.ct-marco').innerHTML = x.foto ? `<img class="${x.entera ? 'entera' : ''}" src="${esc(src(x.foto))}" alt="Foto del plato">` : `<p>${icon('image')}Sin foto</p>`;
      $('.ct-foto .file-btn span').textContent = x.foto ? 'Cambiar foto' : 'Añadir foto';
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
        <p class="field-error" role="alert"></p></fieldset>`).join('') : '<p class="hint">Sin opciones. Úsalas para elegir sabor o tamaño, o para cobrar extras.</p>';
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
        const y = window.scrollY; abre(r); window.scrollTo(0, y);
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
