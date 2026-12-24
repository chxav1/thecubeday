/* The Cube del Alma — página de la carta.
   Datos en window.MENU: categorías → grupos → platos. Los pone carta-datos.js (lo que Quim edita en su panel; menu.js es el respaldo).
     Plato: k clave estable, n nombre, p precio (o null), d descripción, img foto (img/<img>.webp), veg, vegan, out (agotado),
            opts: grupos de opciones
              { type:'one',  t, req, choices:[{n, p?}] }   elegir una; si la opción trae p, ese es el precio del plato
              { type:'many', t, req?, max?, choices:[{n, add}] }  extras; add se suma al precio (max = tope de elecciones)
              { type:'pick', t, n, choices:[{n}] }          elegir exactamente n (p. ej. 2 sabores)
   Traducciones en carta-i18n.js (window.I18N[idioma]["texto en español"] = "traducción"). */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- idiomas */
  // Banderas en SVG (círculo de 60×60)
  const FLAG = {
    es: '<rect width="60" height="60" fill="#c60b1e"/><rect y="15" width="60" height="30" fill="#ffc400"/>',
    en: '<rect width="60" height="60" fill="#012169"/><path d="M0 0l60 60M60 0 0 60" stroke="#fff" stroke-width="12"/><path d="M0 0l60 60M60 0 0 60" stroke="#c8102e" stroke-width="4"/><path d="M30 0v60M0 30h60" stroke="#fff" stroke-width="18"/><path d="M30 0v60M0 30h60" stroke="#c8102e" stroke-width="10"/>',
    ca: '<rect width="60" height="60" fill="#fcdd09"/>' + [1, 3, 5, 7].map((i) => `<rect y="${i * 60 / 9}" width="60" height="${60 / 9}" fill="#da121a"/>`).join(''),
    fr: '<rect width="60" height="60" fill="#fff"/><rect width="20" height="60" fill="#0055a4"/><rect x="40" width="20" height="60" fill="#ef4135"/>',
    de: '<rect width="60" height="20" fill="#000"/><rect y="20" width="60" height="20" fill="#dd0000"/><rect y="40" width="60" height="20" fill="#ffce00"/>',
    it: '<rect width="60" height="60" fill="#fff"/><rect width="20" height="60" fill="#009246"/><rect x="40" width="20" height="60" fill="#ce2b37"/>',
  };
  const flag = (id) => `<svg class="flag" viewBox="0 0 60 60" aria-hidden="true"><defs><clipPath id="fc-${id}"><circle cx="30" cy="30" r="30"/></clipPath></defs><g clip-path="url(#fc-${id})">${FLAG[id]}</g></svg>`;
  const LANGS = [
    { id: 'es', code: 'ES', name: 'Español', hi: 'Elige tu idioma' },
    { id: 'en', code: 'EN', name: 'English', hi: 'Choose your language' },
    { id: 'ca', code: 'CA', name: 'Català', hi: 'Tria el teu idioma' },
    { id: 'fr', code: 'FR', name: 'Français', hi: 'Choisissez votre langue' },
    { id: 'de', code: 'DE', name: 'Deutsch', hi: 'Wähle deine Sprache' },
    { id: 'it', code: 'IT', name: 'Italiano', hi: 'Scegli la tua lingua' },
  ];
  let lang = store.get('cube_lang', null);
  const T = (s) => {
    if (s == null || s === '') return s;
    if (!lang || lang === 'es') return s;
    const d = (window.I18N || {})[lang] || {};
    return d[s] || s;
  };
  const fmt = (p) => (p == null ? '' : new Intl.NumberFormat(lang === 'en' ? 'en-IE' : (lang || 'es') + '-ES', { style: 'currency', currency: 'EUR' }).format(p));

  /* ---------- iconos (Material Symbols, Google, licencia Apache 2.0) */
  const mi = (d) => `<svg viewBox="0 -960 960 960" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
  const ICON = {
    bebidas: mi('M440-200v-200L138-740q-8-8-13-18.5t-5-21.5q0-26 18-43t44-17h596q26 0 44 17t18 43q0 11-5 21.5T822-740L520-400v200h160q17 0 28.5 11.5T720-160q0 17-11.5 28.5T680-120H280q-17 0-28.5-11.5T240-160q0-17 11.5-28.5T280-200h160ZM298-680h364l72-80H226l72 80Z'),
    aperitivos: mi('M251.5-51.5Q240-63 240-80v-320h-80q-42 0-71-29t-29-71q0-42 29-71t71-29h80v-40h-80q-42 0-71-29t-29-71q0-42 29-71t71-29h80v-40q0-17 11.5-28.5T280-920q17 0 28.5 11.5T320-880v40h80q42 0 71 29t29 71q0 42-29 71t-71 29h-80v40h80q42 0 71 29t29 71q0 42-29 71t-71 29h-80v320q0 17-11.5 28.5T280-40q-17 0-28.5-11.5ZM680-120v-286q-53-14-86.5-56.5T560-560v-320q0-17 11.5-28.5T600-920h240q17 0 28.5 11.5T880-880v320q0 55-33.5 97.5T760-406v286h40q17 0 28.5 11.5T840-80q0 17-11.5 28.5T800-40H640q-17 0-28.5-11.5T600-80q0-17 11.5-28.5T640-120h40Zm-40-600h160v-120H640v120Z'),
    arepas: mi('M280-600v-240q0-17 11.5-28.5T320-880q17 0 28.5 11.5T360-840v240h40v-240q0-17 11.5-28.5T440-880q17 0 28.5 11.5T480-840v240q0 56-34.5 98T360-446v326q0 17-11.5 28.5T320-80q-17 0-28.5-11.5T280-120v-326q-51-14-85.5-56T160-600v-240q0-17 11.5-28.5T200-880q17 0 28.5 11.5T240-840v240h40Zm400 200h-80q-17 0-28.5-11.5T560-440v-240q0-70 51.5-135T718-880q18 0 30 14t12 33v713q0 17-11.5 28.5T720-80q-17 0-28.5-11.5T680-120v-280Z'),
    postres: mi('M160-80q-17 0-28.5-11.5T120-120v-160q0-33 23.5-56.5T200-360h560q33 0 56.5 23.5T840-280v160q0 17-11.5 28.5T800-80H160Zm40-360v-120q0-33 23.5-56.5T280-640h160v-58q-18-12-29-29t-11-41q0-15 6-29.5t18-26.5l42-42q2-2 14-6 2 0 14 6l42 42q12 12 18 26.5t6 29.5q0 24-11 41t-29 29v58h160q33 0 56.5 23.5T760-560v120H200Z'),
    student: mi('M242-249q-20-11-31-29.5T200-320v-192l-96-53q-11-6-16-15t-5-20q0-11 5-20t16-15l338-184q9-5 18.5-7.5T480-829q10 0 19.5 2.5T518-819l381 208q10 5 15.5 14.5T920-576v256q0 17-11.5 28.5T880-280q-17 0-28.5-11.5T840-320v-236l-80 44v192q0 23-11 41.5T718-249L518-141q-9 5-18.5 7.5T480-131q-10 0-19.5-2.5T442-141L242-249Zm238-203 274-148-274-148-274 148 274 148Zm0 241 200-108v-151l-161 89q-9 5-19 7.5t-20 2.5q-10 0-20-2.5t-19-7.5l-161-89v151l200 108Zm0-241Zm0 121Zm0 0Z'),
    worker: mi('M160-120q-33 0-56.5-23.5T80-200v-440q0-33 23.5-56.5T160-720h160v-80q0-33 23.5-56.5T400-880h160q33 0 56.5 23.5T640-800v80h160q33 0 56.5 23.5T880-640v440q0 33-23.5 56.5T800-120H160Zm0-80h640v-440H160v440Zm240-520h160v-80H400v80ZM160-200v-440 440Z'),
    spark: mi('m706-706-70-32q-6-3-8.5-8t-2.5-10q0-5 2.5-10t8.5-8l70-32 32-70q3-6 8-9t10-3q5 0 10 3t8 9l32 70 70 32q6 3 9 8t3 10q0 5-3 10t-9 8l-70 32-32 70q-3 6-8 8.5t-10 2.5q-5 0-10-2.5t-8-8.5l-32-70ZM260-380l-160-73q-9-4-13-11.5T83-480q0-8 4-15.5t13-11.5l160-73 73-160q4-9 11.5-13t15.5-4q8 0 15.5 4t11.5 13l73 160 160 73q9 4 13 11.5t4 15.5q0 8-4 15.5T620-453l-160 73-73 160q-4 9-11.5 13t-15.5 4q-8 0-15.5-4T333-220l-73-160Zm100 26 40-86 86-40-86-40-40-86-40 86-86 40 86 40 40 86Zm350 204-70-32q-6-3-9-8t-3-10q0-5 3-10t9-8l70-32 32-70q3-6 8-9t10-3q5 0 10 3t8 9l32 70 70 32q6 3 9 8t3 10q0 5-3 10t-9 8l-70 32-32 70q-3 6-8 9t-10 3q-5 0-10-3t-8-9l-32-70ZM360-480Z'),
  };
  const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const LEAF = '<span class="leaf"></span>';

  const THEME = {
    bebidas: { c: '#12b5a5', c2: '#0b5f7a' },
    aperitivos: { c: '#ff8a00', c2: '#e2431b' },
    arepas: { c: '#e8262b', c2: '#8e0f1f' },
    postres: { c: '#ff4f8b', c2: '#a8124f' },
  };
  // Foto de reserva si falta la de un producto
  const FALLBACK = { Vinos: 'carta/vino-tinto', Cervezas: 'carta/cerveza-pinta', 'Refrescos y zumos': 'carta/refresco', 'Bebidas venezolanas': 'carta/papelon-limon', Cafetería: 'carta/refresco' };
  // Carta del QR de mesa (carta-solo/): sin enlaces a la web ni "Crea tu propia arepa"
  const SOLO = window.CARTA_SOLO === true;
  // Modo pedido (/pedir): misma carta, pero la mesa se guarda como pedido y usa sus textos
  const PEDIDO = window.CARTA_PEDIDO === true;
  // Vista previa del panel (/carta?vista=1 dentro de un marco): ver vistaPrevia()
  const VISTA = parent !== window && /[?&]vista=/.test(location.search);
  const ABS = SOLO || PEDIDO;
  const IMG_BASE = ABS ? '/img/' : 'img/';
  const photo = (img) => (/^(https?|blob):/.test(img) ? img : `${ABS ? '/' : ''}img/${img}.webp`); // las subidas desde el panel son URL completas
  // Fotos de producto (carta/p/) son packshots sobre blanco: se muestran enteras, sin recortar.
  const imgTag = (it, lazy = true, src = it.img) => `<img src="${photo(src)}" alt="" ${lazy ? 'loading="lazy"' : ''}${it.pk && src === it.img ? ' class="pack"' : ''} data-fb="${photo(FALLBACK[it.grp] || 'carta/arepa-budare')}">`;
  document.addEventListener('error', (e) => {
    const el = e.target;
    if (el.tagName === 'IMG' && el.dataset.fb && el.src.indexOf(el.dataset.fb) < 0) el.src = el.dataset.fb;
  }, true);

  /* ---------- datos */
  let MENU = [];
  let ITEMS = {};
  function cargaMenu() {
    MENU = window.MENU || [];
    ITEMS = {};
    MENU.forEach((c) => c.groups.forEach((g) => g.items.forEach((it) => {
      ITEMS[it.k] = Object.assign(it, { cat: c.id, catName: c.name, grp: g.name, grpTitle: g.title || g.name });
    })));
  }
  cargaMenu();
  const priceRange = (it) => {
    const ps = (it.opts || []).filter((o) => o.type === 'one').flatMap((o) => o.choices.map((c) => c.p)).filter((p) => p != null);
    if (!ps.length) return { from: it.p, varies: false };
    return { from: Math.min(...ps), varies: Math.min(...ps) !== Math.max(...ps) };
  };

  /* ---------- elementos fijos */
  const list = $('#list');
  const tabs = $('#tabs');
  const empty = $('#empty');
  const top = $('#top');
  let query = '';
  let vegOnly = false;

  function applyStatic() {
    document.documentElement.lang = lang || 'es';
    $$('[data-t]').forEach((el) => { el.dataset.t0 = el.dataset.t0 || el.dataset.t; el.textContent = T(el.dataset.t0); });
    $$('[data-ta]').forEach((el) => el.setAttribute('aria-label', T(el.dataset.ta)));
    $$('[data-tp]').forEach((el) => el.setAttribute('placeholder', T(el.dataset.tp)));
    $('#langBtn').innerHTML = flag((LANGS.find((l) => l.id === lang) || LANGS[0]).id);
    tabs.innerHTML = MENU.map((c) => {
      const t = THEME[c.id] || THEME.aperitivos;
      return `<button class="tab${c.id === curCat ? ' on' : ''}" data-cat="${c.id}" style="--c:${t.c};--c2:${t.c2}"><span class="tic">${ICON[c.id] || ''}</span><span>${esc(T(c.name))}</span></button>`;
    }).join('');
    const icoStudent = $('#icoStudent');
    const icoWorker = $('#icoWorker');
    if (icoStudent) icoStudent.innerHTML = ICON.student;
    if (icoWorker) icoWorker.innerHTML = ICON.worker;
  }

  /* ---------- pintar la carta */
  // Tira con la foto de cada sabor (refrescos, cervezas, cafés…)
  const flavorStrip = (it) => {
    const o = (it.opts || [])[0];
    if (!o || !o.choices.some((c) => c.img)) return '';
    const max = 5;
    const thumbs = o.choices.slice(0, max).map((c) => `<span class="ft-i${c.pk ? ' pk' : ''}" title="${esc(T(c.n))}"><img src="${photo(c.img)}" alt="" loading="lazy"></span>`).join('');
    const more = o.choices.length > max ? `<span class="ft-more">+${o.choices.length - max}</span>` : '';
    return `<p class="flv" aria-label="${esc(T(o.t))}">${thumbs}${more}</p>`;
  };
  const card = (it, k) => {
    const pr = priceRange(it);
    const price = pr.from != null ? `<b class="pr">${pr.varies ? `<small>${esc(T('desde'))}</small> ` : ''}${fmt(pr.from)}</b>` : '';
    return `
    <article class="card reveal${it.out ? ' out' : ''}" style="--d:${Math.min(k, 4) * 45}ms" data-k="${it.k}" tabindex="0" role="button" aria-label="${esc(T(it.n))}${pr.from != null ? ', ' + fmt(pr.from) : ''}">
      <div class="ph">${imgTag(it)}${it.veg ? `<span class="vtag">${LEAF}${esc(T(it.vegan ? 'Vegano' : 'Veggie'))}</span>` : ''}</div>
      <div class="bd">
        <h4>${esc(T(it.n))}</h4>
        ${it.d ? `<p class="ds">${esc(T(it.d))}</p>` : ''}
        ${flavorStrip(it) || (it.opts ? `<p class="custom">${ICON.spark}<span>${esc(T(it.opts[0].t))}</span></p>` : '')}
        <div class="ft">${price}${it.out ? `<span class="agotado">${esc(T('Agotado'))}</span>` : `<button class="add" data-add="${it.k}" aria-label="${esc(T(PEDIDO ? 'Añadir al pedido' : 'Añadir a tu mesa'))}: ${esc(T(it.n))}">${PLUS}</button>`}</div>
      </div>
    </article>`;
  };
  const builderCta = () => `
    <button class="build-cta reveal" id="buildCta">
      <span class="bc-ico">${ICON.spark}</span>
      <span class="bc-txt"><b>${esc(T('Crea tu propia arepa'))}</b><small>${esc(T('Elige relleno, queso y extras. Desde 10,00 €'))}</small></span>
      <span class="bc-go"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13.5M13 6.5 18.5 12 13 17.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
    </button>`;

  function render() {
    const q = norm(query.trim());
    let html = '';
    let any = false;
    MENU.forEach((c) => {
      const t = THEME[c.id] || THEME.aperitivos;
      let inner = '';
      const shown = [];
      c.groups.forEach((g) => {
        const its = g.items.filter((it) => (!vegOnly || it.veg) && (!q || norm([it.n, it.d, g.name, g.title, T(it.n), T(it.d), T(g.title)].join(' ')).includes(q)));
        if (!its.length) return;
        any = true;
        shown.push(g);
        inner += `
          <section class="grp" id="g-${c.id}-${slug(g.name)}" data-cat="${c.id}">
            <header class="gh reveal">
              ${g.kind ? `<p class="gh-kind">${esc(T(g.kind))}</p>` : ''}
              <h3>${esc(T(g.title || g.name))}</h3>
              ${g.tip ? `<p class="gh-tip">${ICON.spark}${esc(T(g.tip))}</p>` : ''}
              <div class="strip">${imgTag(g.items[0], true, g.banner || g.items[0].img).replace(' class="pack"', '')}</div>
            </header>
            ${g.builder && !SOLO && !q && !vegOnly ? builderCta() : ''}
            <div class="cards">${its.map(card).join('')}</div>
          </section>`;
      });
      if (!inner) return;
      const index = shown.length > 1
        ? `<nav class="idx reveal" aria-label="${esc(T(c.name))}">${shown.map((g) => `<button class="idx-b" data-go="g-${c.id}-${slug(g.name)}">${esc(T(g.title || g.name))}</button>`).join('')}</nav>`
        : '';
      html += `
        <div class="cat" id="c-${c.id}" data-cat="${c.id}" style="--c:${t.c};--c2:${t.c2}">
          <div class="cat-h reveal"><span class="cat-ico">${ICON[c.id] || ''}</span><div><h2>${esc(T(c.name))}</h2>${c.sub ? `<p>${esc(T(c.sub))}</p>` : ''}</div></div>
          ${c.note ? `<p class="cat-note reveal">${LEAF}${esc(T(c.note))}</p>` : ''}
          ${index}
          ${inner}
        </div>`;
    });
    list.innerHTML = html;
    empty.hidden = any;
    if (!any) empty.innerHTML = `${esc(T('No hay nada con'))} “${esc(query)}”.<small>${esc(T('Prueba con otro ingrediente o quita el filtro.'))}</small>`;
    observeReveals();
    spy(true);
  }
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  /* ---------- aparición al deslizar (se dispara al asomar por abajo) */
  let revealIO;
  function observeReveals() {
    if (revealIO) revealIO.disconnect();
    if (reduceMotion || !('IntersectionObserver' in window)) { $$('.reveal').forEach((el) => el.classList.add('in')); return; }
    revealIO = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      revealIO.unobserve(e.target);
    }), { rootMargin: '0px 0px 12% 0px', threshold: 0 });
    $$('.reveal').forEach((el) => revealIO.observe(el));
  }

  /* ---------- sección activa y saltos */
  let lock = 0;
  let unlockT = 0;
  let curCat = null;
  function setActive(catId) {
    if (catId === curCat) return;
    curCat = catId;
    $$('.tab', tabs).forEach((t) => t.classList.toggle('on', t.dataset.cat === catId));
  }
  function spy(force) {
    if (!force && lock) return;
    const y = top.offsetHeight + 90;
    const cats = $$('.cat', list);
    let cur = null;
    cats.forEach((c) => { if (c.getBoundingClientRect().top <= y) cur = c; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && cats.length) cur = cats[cats.length - 1];
    cur = cur || cats[0];
    setActive(cur ? cur.dataset.cat : null);
  }
  function releaseSoon(ms) { clearTimeout(unlockT); unlockT = setTimeout(() => { lock = 0; }, ms); }
  function go(el) {
    if (!el) return;
    lock = 1;
    releaseSoon(1200);
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - top.offsetHeight - 10, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  tabs.addEventListener('click', (e) => {
    const t = e.target.closest('.tab');
    if (!t) return;
    setActive(t.dataset.cat);
    go($(`#c-${t.dataset.cat}`));
  });
  let raf = 0;
  addEventListener('scroll', () => {
    top.classList.toggle('scrolled', scrollY > 8);
    if (lock) releaseSoon(160);
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; spy(); });
  }, { passive: true });

  /* ---------- buscador y filtro */
  const find = $('#find');
  const findBtn = $('#findBtn');
  const updateDot = () => { $('#findDot').hidden = !(query.trim() || vegOnly); };
  let findT = 0;
  findBtn.addEventListener('click', () => {
    clearTimeout(findT);
    const open = find.hidden;
    if (open) {
      find.classList.remove('is-closing');
      find.hidden = false;
      findBtn.setAttribute('aria-expanded', 'true');
      $('#q').focus();
      return;
    }
    findBtn.setAttribute('aria-expanded', 'false');
    if (reduceMotion) { find.hidden = true; return; }
    find.classList.add('is-closing');
    findT = setTimeout(() => { find.hidden = true; find.classList.remove('is-closing'); }, 240);
  });
  let qT;
  $('#q').addEventListener('input', (e) => {
    clearTimeout(qT);
    qT = setTimeout(() => { query = e.target.value; render(); updateDot(); }, 160);
  });
  $('#veg').addEventListener('click', (e) => {
    vegOnly = !vegOnly;
    e.currentTarget.setAttribute('aria-pressed', String(vegOnly));
    render();
    updateDot();
  });

  /* ---------- bloqueo del scroll de fondo sin ocultar el scrollbar de la página */
  let scrollLock = null;
  const SCROLL_KEYS = new Set(['PageDown', 'PageUp', 'Home', 'End', 'ArrowDown', 'ArrowUp']);
  const isControl = (t) => !!(t && t.closest && t.closest('button,input,textarea,select,a,summary,[role="button"]'));
  const canScrollY = (card) => !!card && card.scrollHeight > card.clientHeight + 1;
  function onLockWheel(e) {
    if (e.ctrlKey) return;
    const card = e.target.closest && e.target.closest('.sheet-card');
    if (canScrollY(card)) {
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? card.clientHeight : 1);
      const atTop = card.scrollTop <= 0;
      const atBottom = card.scrollTop + card.clientHeight >= card.scrollHeight - 1;
      // Si la hoja todavía puede moverse en esa dirección, que se mueva ella
      if (!((dy < 0 && atTop) || (dy > 0 && atBottom))) return;
    }
    e.preventDefault();
  }
  function onLockTouch(e) {
    if (e.touches && e.touches.length > 1) return; // deja hacer zoom con dos dedos
    const card = e.target.closest && e.target.closest('.sheet-card');
    if (canScrollY(card)) return;
    e.preventDefault();
  }
  function onLockKey(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === ' ') { if (isControl(e.target)) return; }
    else if (!SCROLL_KEYS.has(e.key)) return;
    const card = e.target.closest && e.target.closest('.sheet-card');
    if (canScrollY(card)) return;
    e.preventDefault();
  }
  function onLockScroll() {
    if (scrollLock && (scrollX !== scrollLock.x || scrollY !== scrollLock.y)) scrollTo(scrollLock.x, scrollLock.y);
  }
  function lockScroll() {
    if (scrollLock) return;
    scrollLock = { x: scrollX, y: scrollY };
    addEventListener('wheel', onLockWheel, { passive: false });
    addEventListener('touchmove', onLockTouch, { passive: false });
    addEventListener('keydown', onLockKey);
    addEventListener('scroll', onLockScroll, { passive: true });
  }
  function unlockScroll() {
    if (!scrollLock) return;
    const { x, y } = scrollLock;
    scrollLock = null;
    removeEventListener('wheel', onLockWheel);
    removeEventListener('touchmove', onLockTouch);
    removeEventListener('keydown', onLockKey);
    removeEventListener('scroll', onLockScroll);
    if (scrollX !== x || scrollY !== y) scrollTo(x, y);
  }
  const syncTop = () => document.body.classList.toggle('sheet-open', !!document.querySelector('.sheet.open'));
  function releaseIfIdle() {
    syncTop();
    if (!$('.sheet.open, .sheet.closing, .lang.open')) unlockScroll();
  }

  /* ---------- hojas (detalle, creador, menús, mesa) */
  let lastFocus = null;
  const CLOSE_MS = 440;
  const closingT = new WeakMap();
  function openS(el) {
    clearTimeout(closingT.get(el));
    closingT.delete(el);
    el.classList.remove('closing');
    if (!el.classList.contains('open')) history.pushState({ cubeSheet: el.id }, '');
    lastFocus = document.activeElement;
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    lockScroll();
    syncTop();
    const f = el.querySelector('.sheet-x, button');
    if (f) setTimeout(() => f.focus({ preventScroll: true }), 60);
  }
  let pendingPop = false;
  function closeS(el, fromPop) {
    if (!el || !el.classList.contains('open')) return;
    if (fromPop) pendingPop = false;
    else if (pendingPop) return;
    if (!fromPop && history.state && history.state.cubeSheet === el.id) { pendingPop = true; history.back(); return; }
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    const done = () => {
      el.classList.remove('open', 'closing');
      closingT.delete(el);
      releaseIfIdle();
    };
    if (reduceMotion) { done(); return; }
    // Animación de cierre: se quita .open y .closing mantiene la hoja visible mientras sale
    el.classList.remove('open');
    el.classList.add('closing');
    el.setAttribute('aria-hidden', 'true');
    syncTop();
    clearTimeout(closingT.get(el));
    closingT.set(el, setTimeout(done, CLOSE_MS));
  }
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => closeS(b.closest('.sheet'))));
  const openSheets = () => [...document.querySelectorAll('.sheet.open')];
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const o = openSheets();
    if (o.length) { closeS(o[o.length - 1]); return; }
    if (lang && $('#lang').classList.contains('open')) closeLang();
  });
  // Botón o gesto de "atrás" del móvil: cierra la hoja abierta en vez de salir de la carta
  addEventListener('popstate', () => { const o = openSheets(); if (o.length) closeS(o[o.length - 1], true); });

  let toastT;
  function toast(m) {
    const t = $('#toast');
    t.textContent = m;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------- detalle del plato con opciones */
  const sheet = $('#sheet');
  let cur = null; // { it, sel: [ [índices] por grupo ], qty }
  function optHtml(o, gi, sel, base) {
    const isMany = o.type === 'many';
    const isPick = o.type === 'pick';
    const need = isPick ? `<small class="o-need">${sel.length}/${o.n}</small>` : (isMany && o.max ? `<small class="o-need">${sel.length}/${o.max}</small>` : (o.req ? `<small class="o-need">${esc(T('Obligatorio'))}</small>` : ''));
    const chips = o.choices.map((c, ci) => {
      const on = sel.includes(ci);
      let tag = '';
      if (o.type === 'one' && c.p != null && c.p !== base) tag = fmt(c.p);
      if (isMany && c.add) tag = '+' + fmt(c.add);
      const lead = c.img ? `<span class="cimg${c.pk ? ' pk' : ''}"><img src="${photo(c.img)}" alt="" loading="lazy"></span>` : (isMany || isPick ? `<span class="box">${CHECK}</span>` : '<span class="dotr"></span>');
      return `<button class="chip${c.img ? ' has-img' : ''}${on ? ' on' : ''}" data-g="${gi}" data-c="${ci}" aria-pressed="${on}">${lead}<span>${esc(T(c.n))}</span>${tag ? `<em>${tag}</em>` : ''}</button>`;
    }).join('');
    return `<fieldset class="og" data-type="${o.type}"><legend>${esc(T(o.t))}${need}</legend><div class="chips">${chips}</div></fieldset>`;
  }
  function unitPrice(it, sel) {
    let p = it.p;
    (it.opts || []).forEach((o, gi) => {
      if (o.type === 'one') { const c = o.choices[sel[gi][0]]; if (c && c.p != null) p = c.p; }
    });
    (it.opts || []).forEach((o, gi) => {
      if (o.type === 'many') sel[gi].forEach((ci) => { p = (p || 0) + (o.choices[ci].add || 0); });
    });
    return p;
  }
  const isComplete = (it, sel) => (it.opts || []).every((o, gi) => (o.type === 'pick' ? sel[gi].length === o.n : (!o.req || sel[gi].length > 0)));
  function paintSheet() {
    const { it, sel, qty } = cur;
    $('#shOpts').innerHTML = (it.opts || []).map((o, gi) => optHtml(o, gi, sel[gi], it.p)).join('');
    $('#shQty').textContent = qty;
    const u = unitPrice(it, sel);
    $('#shTotal').textContent = u != null && !it.out ? fmt(u * qty) : '';
    const ok = isComplete(it, sel) && !it.out;
    $('#shAdd').disabled = !ok;
    $('#shAdd').title = ok ? '' : T(it.out ? 'Agotado' : 'Elige las opciones para continuar');
    $('#shAdd span').textContent = T(it.out ? 'Agotado' : $('#shAdd span').dataset.t);
  }
  function openSheet(k) {
    const it = ITEMS[k];
    if (!it) return;
    const t = THEME[it.cat] || THEME.aperitivos;
    sheet.style.setProperty('--c', t.c);
    sheet.style.setProperty('--c2', t.c2);
    cur = { it, sel: preSel(it), qty: 1 };
    fillSheet(it);
    openS(sheet);
  }
  // lo que viene elegido al abrir un plato
  const preSel = (it) => (it.opts || []).map((o) => {
    if (o.type !== 'one' || !o.req || o.nopre) return [];
    const idx = o.choices.findIndex((c) => c.p == null || c.p === it.p);
    return o.choices.length && idx >= 0 ? [idx] : [0];
  });
  function fillSheet(it) {
    $('#shMedia').innerHTML = imgTag(it, false);
    $('#shGrp').textContent = `${T(it.catName)} · ${T(it.grpTitle)}`;
    $('#shName').textContent = T(it.n);
    $('#shDesc').textContent = it.d ? T(it.d) : '';
    $('#shDesc').hidden = !it.d;
    paintSheet();
  }
  $('#shOpts').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b || !cur) return;
    const gi = Number(b.dataset.g);
    const ci = Number(b.dataset.c);
    const o = cur.it.opts[gi];
    const s = cur.sel[gi];
    if (o.type === 'one') {
      cur.sel[gi] = (s[0] === ci && !o.req) ? [] : [ci];
      const c = o.choices[ci];
      if (c.img) document.getElementById('shMedia').innerHTML = imgTag({ img: c.img, pk: c.pk, grp: cur.it.grp }, false);
    }
    else if (s.includes(ci)) cur.sel[gi] = s.filter((x) => x !== ci);
    else if (o.type === 'pick' && s.length >= o.n) { cur.sel[gi] = [...s.slice(1), ci]; }
    else if (o.type === 'many' && o.max && s.length >= o.max) { cur.sel[gi] = [...s.slice(1), ci]; }
    else cur.sel[gi] = [...s, ci];
    paintSheet();
  });
  $('#shMinus').addEventListener('click', () => { if (cur && cur.qty > 1) { cur.qty--; paintSheet(); } });
  $('#shPlus').addEventListener('click', () => { if (cur && cur.qty < 20) { cur.qty++; paintSheet(); } });
  $('#shAdd').addEventListener('click', (e) => {
    if (!cur || cur.it.out || !isComplete(cur.it, cur.sel)) return;
    const { it, sel, qty } = cur;
    const picks = (it.opts || []).flatMap((o, gi) => sel[gi].map((ci) => o.choices[ci].n));
    addLine({ k: it.k, name: it.n, picks, unit: unitPrice(it, sel), qty, img: it.img }, e.currentTarget);
    closeS(sheet);
  });

  list.addEventListener('click', (e) => {
    const go2 = e.target.closest('[data-go]');
    if (go2) { go(document.getElementById(go2.dataset.go)); return; }
    if (e.target.closest('#buildCta') && !SOLO) { openBuilder(); return; }
    const a = e.target.closest('[data-add]');
    if (a) {
      e.stopPropagation();
      const it = ITEMS[a.dataset.add];
      if (!it || it.out) return;
      if (it.opts) { openSheet(it.k); return; }
      addLine({ k: it.k, name: it.n, picks: [], unit: it.p, qty: 1, img: it.img }, a);
      return;
    }
    const c = e.target.closest('.card');
    if (c) openSheet(c.dataset.k);
  });
  list.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.card')) openSheet(e.target.dataset.k); });

  /* ---------- crea tu propia arepa */
  const BASE = 10;
  const ING = [
    { g: 'Relleno principal', t: 'Relleno principal', hint: 'El primero va incluido. Cada relleno extra +3,00 €', type: 'protein', items: [
      ['Pollo mechado', '#e8b86a'], ['Carne mechada', '#7a3b1e'], ['Reina pepiada', '#b9cf7a'], ['Pollo guisado', '#d0662f'],
      ['Atún', '#e6a58a'], ['Salmón ahumado', '#f08a63'], ['Jamón dulce', '#f3a3a8'], ['Jamón ibérico', '#b2394d'], ['Heura (vegana)', '#c98b52'],
    ].map(([n, c]) => ({ n, c, add: 3 })) },
    { g: 'Quesos', t: 'Quesos', type: 'many', items: [
      ['Queso rallado', '#ffe08a', 1], ['Queso blanco', '#fff6e0', 1], ['Queso amarillo', '#ffc93c', 1],
      ['Queso de cabra', '#fbf3e4', 1.5], ['Mozzarella', '#fffaf0', 1.5], ['Queso vegano', '#f6e7b0', 1.5],
    ].map(([n, c, add]) => ({ n, c, add })) },
    { g: 'Extras', t: 'Extras', type: 'many', items: [
      ['Aguacate', '#8bc34a', 1.5], ['Guacamole', '#6fa83a', 1.5], ['Plátano frito', '#f4b400', 1.5], ['Huevo frito', '#fff8e1', 1],
      ['Bacon', '#c0392b', 1.5], ['Caraotas negras', '#2b2b2b', 1], ['Tomate', '#e53935', 0.5], ['Lechuga', '#7cc35a', 0.5],
      ['Cebolla caramelizada', '#a0612a', 1], ['Cebolla crujiente', '#d9a35b', 0.5], ['Setas', '#8d6e63', 1.5], ['Jalapeños', '#3d8b37', 0.5],
    ].map(([n, c, add]) => ({ n, c, add })) },
    { g: 'Salsas', t: 'Salsas', hint: 'Gratis, hasta 2', type: 'sauce', max: 2, items: [
      ['Mayonesa de la casa', '#fff3c4'], ['Salsa brava', '#e8501a'], ['Mayo de limón', '#f6f0a0'], ['Salsa picante', '#c62828'], ['Guasacaca', '#7cb342'],
    ].map(([n, c]) => ({ n, c, add: 0 })) },
  ];
  // Foto recortada de cada ingrediente: img/carta/ing/<clave>.webp
  const ING_KEY = { 'Heura (vegana)': 'heura', 'Mayonesa de la casa': 'mayonesa', 'Mayo de limón': 'mayo-limon' };
  const ingKey = (n) => ING_KEY[n] || slug(n);
  const builder = $('#builder');
  let bSel = []; // lista ordenada de [grupo, índice]
  const bPrice = () => {
    const prot = bSel.filter(([g]) => ING[g].type === 'protein').length;
    let p = BASE + Math.max(0, prot - 1) * 3;
    bSel.forEach(([g, i]) => { if (ING[g].type === 'many') p += ING[g].items[i].add; });
    return p;
  };
  const bHas = (g, i) => bSel.some(([a, b]) => a === g && b === i);
  let bStep = 0;
  function paintBuilder() {
    const prot = bSel.filter(([g]) => ING[g].type === 'protein').length;
    $('#bSteps').innerHTML = ING.map((grp, g) => {
      const n = bSel.filter(([a]) => a === g).length;
      return `<button class="b-step${g === bStep ? ' on' : ''}" data-step="${g}" role="tab" aria-selected="${g === bStep}"><i>${g + 1}</i>${esc(T(grp.t))}${n ? `<b>${n}</b>` : ''}</button>`;
    }).join('');
    const grp = ING[bStep];
    const chips = grp.items.map((it, i) => {
      const on = bHas(bStep, i);
      let tag = '';
      if (grp.type === 'protein') tag = (on ? (bSel.filter(([a]) => a === bStep).findIndex(([, c]) => c === i) === 0) : prot === 0) ? T('Incluido') : '+' + fmt(3);
      else if (it.add) tag = '+' + fmt(it.add);
      else tag = T('Gratis');
      return `<button class="ing-card${on ? ' on' : ''}" data-g="${bStep}" data-i="${i}" aria-pressed="${on}" style="--sw:${it.c}"><span class="sw"><img src="${IMG_BASE}carta/ing/${ingKey(it.n)}.webp" alt="" loading="lazy" onerror="this.remove()"></span><span class="in">${esc(T(it.n))}</span><em>${tag}</em><span class="tick">${CHECK}</span></button>`;
    }).join('');
    $('#bOpts').innerHTML = `${grp.hint ? `<p class="b-hint2">${esc(T(grp.hint))}</p>` : ''}<div class="ing-grid">${chips}</div>
      ${bStep < ING.length - 1 ? `<button class="b-next" data-step="${bStep + 1}">${esc(T('Siguiente'))}: ${esc(T(ING[bStep + 1].t))} →</button>` : ''}`;
    $('#bTotal').textContent = fmt(bPrice());
    $('#bPrice').textContent = fmt(bPrice());
    $('#bAdd').disabled = prot === 0;
    $('#bAdd').title = prot === 0 ? T('Elige al menos un relleno principal') : '';
    const n = bSel.length;
    $('#bCount').textContent = n ? `${n} ${T(n === 1 ? 'ingrediente' : 'ingredientes')}` : T('Elige tu relleno principal para empezar');
    drawArepa();
  }
  // Vista previa: foto real de arepas vacías que pasa a una arepa rellena al elegir el relleno principal.
  // Debajo, el nombre de tu arepa se va escribiendo y los ingredientes aparecen como fotos en fila.
  let lastLayers = 0;
  const lista = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${T('y')} ${xs[xs.length - 1]}`);
  function drawArepa() {
    const layers = bSel.map(([g, i]) => ({ ...ING[g].items[i], tipo: ING[g].type }));
    const n = layers.length;
    const ring = $('#bPile');
    const old = new Map([...ring.querySelectorAll('.pi')].map((el) => [el.dataset.n, el]));
    const MAX = 7;
    layers.slice(0, MAX).forEach((ing, idx) => {
      let el = old.get(ing.n);
      if (!el) {
        el = document.createElement('div');
        el.className = 'pi drop';
        el.dataset.n = ing.n;
        el.style.setProperty('--sw', ing.c);
        el.innerHTML = `<img src="${IMG_BASE}carta/ing/${ingKey(ing.n)}.webp" alt="" onerror="this.remove()">`;
      }
      old.delete(ing.n);
      el.style.zIndex = String(20 - idx);
      ring.appendChild(el); // mantiene el orden de elección
    });
    old.forEach((el) => { el.classList.add('out'); setTimeout(() => el.remove(), 260); });
    ring.querySelector('.b-more')?.remove();
    if (n > MAX) ring.insertAdjacentHTML('beforeend', `<span class="b-more">+${n - MAX}</span>`);
    const nombres = layers.map((l) => T(l.n).toLowerCase());
    if (nombres.length) nombres[0] = nombres[0].charAt(0).toUpperCase() + nombres[0].slice(1);
    const corto = nombres.length > 4 ? [...nombres.slice(0, 3), `${nombres.length - 3} ${T('más')}`] : nombres;
    $('#bName').innerHTML = n ? `<small>${esc(T('Tu arepa'))}</small>${esc(lista(corto))}` : `<small>${esc(T('Tu arepa'))}</small>${esc(T('Elige tu relleno principal para empezar'))}`;
    const stage = $('#bStage');
    stage.classList.toggle('empty', !n);
    stage.classList.toggle('filled', layers.some((l) => l.tipo === 'protein'));
    lastLayers = n;
  }
  $('#bSteps').addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b) { bStep = Number(b.dataset.step); paintBuilder(); } });
  $('#bOpts').addEventListener('click', (e) => {
    const nx = e.target.closest('.b-next');
    if (nx) { bStep = Number(nx.dataset.step); paintBuilder(); const sc = builder.querySelector('.sheet-card'); sc.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
    const b = e.target.closest('.ing-card');
    if (!b) return;
    const g = Number(b.dataset.g);
    const i = Number(b.dataset.i);
    if (bHas(g, i)) { bSel = bSel.filter(([a, c]) => !(a === g && c === i)); lastLayers = Math.min(lastLayers, bSel.length); }
    else {
      const grp = ING[g];
      if (grp.max && bSel.filter(([a]) => a === g).length >= grp.max) { toast(T('Máximo 2 salsas')); return; }
      bSel.push([g, i]);
    }
    paintBuilder();
  });
  $('#bReset').addEventListener('click', () => { bSel = []; lastLayers = 0; bStep = 0; paintBuilder(); });
  $('#bAdd').addEventListener('click', (e) => {
    if (!bSel.some(([g]) => ING[g].type === 'protein')) return;
    addLine({ k: 'custom-arepa', name: 'Arepa personalizada', picks: bSel.map(([g, i]) => ING[g].items[i].n), unit: bPrice(), qty: 1, img: 'carta/arepa-budare' }, e.currentTarget);
    closeS(builder);
  });
  function openBuilder() {
    const t = THEME.arepas;
    builder.style.setProperty('--c', t.c);
    builder.style.setProperty('--c2', t.c2);
    lastLayers = bSel.length;
    paintBuilder();
    openS(builder);
  }

  /* ---------- menú estudiante y menú trabajador: solo en persona */
  const MENUS = {
    student: { title: 'Menú estudiante', text: 'Este menú solo se pide en persona. Enséñanos tu carnet de estudiante en el local y te contamos el menú del día.' },
    worker: { title: 'Menú trabajador', text: 'Este menú solo se pide en persona. Pregunta en barra por el menú del día para trabajadores y te lo servimos al momento.' },
  };
  const menuModal = $('#menuModal');
  $$('[data-menu]').forEach((b) => b.addEventListener('click', () => {
    const m = MENUS[b.dataset.menu];
    menuModal.dataset.kind = b.dataset.menu;
    $('#mmIco').innerHTML = ICON[b.dataset.menu];
    $('#mmTitle').textContent = T(m.title);
    $('#mmText').textContent = T(m.text);
    const conf = $('#confetti');
    conf.innerHTML = reduceMotion ? '' : Array.from({ length: 26 }, (_, i) => `<i style="--x:${Math.round(Math.cos(i) * 140 + (i % 5) * 12)}px;--y:${-80 - (i * 37) % 160}px;--r:${(i * 47) % 360}deg;--d:${(i % 6) * 40}ms;background:${['#ff8a00', '#e8262b', '#12b5a5', '#ffd166', '#ff4f8b'][i % 5]}"></i>`).join('');
    menuModal.classList.remove('play');
    void menuModal.offsetWidth;
    menuModal.classList.add('play');
    openS(menuModal);
  }));

  /* ---------- tu mesa */
  const MESA_KEY = PEDIDO ? 'cube_domicilio_cart' : 'cube_mesa_carta';
  let mesa = store.get(MESA_KEY, []);
  if (!Array.isArray(mesa)) mesa = [];
  if (PEDIDO) {
    // Compatibilidad con pedidos guardados por la versión anterior de /pedir
    mesa = mesa.map((l) => (l && l.picks ? l : (l && l.k ? { k: l.k, name: l.n || l.name || '', picks: Array.isArray(l.opts) ? l.opts : [], unit: l.unit, qty: l.qty || 1, img: l.img } : null)))
      .filter((l) => l && l.name);
  }
  const lineId = (l) => l.k + '|' + l.picks.join('+');
  function renderMesa() {
    const n = mesa.reduce((a, l) => a + l.qty, 0);
    $('#mesaCount').textContent = n;
    $('#mesaCount').hidden = !n;
    $('#mesaTotal').textContent = fmt(mesa.reduce((a, l) => a + (l.unit || 0) * l.qty, 0));
    const TRASH = '<svg viewBox="0 -960 960 960" aria-hidden="true"><path fill="currentColor" d="M280-120q-33 0-56.5-23.5T200-200v-520q-17 0-28.5-11.5T160-760q0-17 11.5-28.5T200-800h160q0-17 11.5-28.5T400-840h160q17 0 28.5 11.5T600-800h160q17 0 28.5 11.5T800-760q0 17-11.5 28.5T760-720v520q0 33-23.5 56.5T680-120H280Zm120-160q17 0 28.5-11.5T440-320v-280q0-17-11.5-28.5T400-640q-17 0-28.5 11.5T360-600v280q0 17 11.5 28.5T400-280Zm160 0q17 0 28.5-11.5T600-320v-280q0-17-11.5-28.5T560-640q-17 0-28.5 11.5T520-600v280q0 17 11.5 28.5T560-280Z"/></svg>';
    $('#mesaList').innerHTML = mesa.length
      ? mesa.map((l, i) => {
        const title = l.picks.length === 1 && l.k.startsWith('bebidas-') ? l.picks[0] : l.name;
        const sub = l.picks.length === 1 && l.k.startsWith('bebidas-') ? [] : l.picks;
        return `<li>
          <img src="${photo(l.img)}" alt="">
          <div class="mn"><b>${esc(T(title))}</b>${sub.length ? `<small>${esc(sub.map(T).join(' · '))}</small>` : ''}${l.unit != null ? `<span class="mp">${fmt(l.unit * l.qty)}${l.qty > 1 ? ` <i>${l.qty} × ${fmt(l.unit)}</i>` : ''}</span>` : ''}</div>
          <div class="stepper">
            <button data-q="-1" data-i="${i}" aria-label="${esc(T(l.qty === 1 ? 'Quitar' : 'Quitar uno'))}" class="${l.qty === 1 ? 'del' : ''}">${l.qty === 1 ? TRASH : '−'}</button>
            <b aria-live="polite">${l.qty}</b>
            <button data-q="1" data-i="${i}" aria-label="${esc(T('Añadir uno'))}">+</button>
          </div>
        </li>`;
      }).join('')
      : `<li class="mesa-empty"><b>${esc(T(PEDIDO ? 'Tu pedido está vacío' : 'Tu mesa está vacía'))}</b><span>${esc(T(PEDIDO ? 'Todavía no has añadido nada. Pulsa + en cualquier plato.' : 'Todavía no has apuntado nada. Pulsa + en cualquier plato.'))}</span></li>`;
    $('#mesaFoot').hidden = !mesa.length;
    store.set(MESA_KEY, mesa);
    // Aviso para la capa de pedido (/pedir): envío, subtotal, total…
    if (PEDIDO) document.dispatchEvent(new CustomEvent('carta:mesa', { detail: { mesa, count: n, subtotal: mesa.reduce((a, l) => a + (l.unit || 0) * l.qty, 0) } }));
  }
  // Si Quim cambia la carta: la mesa coge los precios nuevos y suelta lo que ya no se puede pedir.
  // Las ofertas de reparto y la arepa a medida no están en la carta: no se tocan.
  function revisaMesa() {
    if (!window.CUBE_CARTA || !window.CUBE_CARTA.v) return;
    const fuera = [];
    mesa = mesa.filter((l) => {
      if (!/^(bebidas|aperitivos|arepas|postres)-/.test(l.k || '')) return true;
      const it = ITEMS[l.k];
      const quedan = [...l.picks];
      const sel = ((it && it.opts) || []).map((o) => {
        const s = [];
        const max = o.type === 'one' ? 1 : (o.type === 'pick' ? o.n : o.max || o.choices.length);
        while (quedan.length && s.length < max) {
          const i = o.choices.findIndex((c) => c.n === quedan[0]);
          if (i < 0) break;
          s.push(i);
          quedan.shift();
        }
        return s;
      });
      if (!it || it.out || quedan.length || !isComplete(it, sel)) { fuera.push(l.name); return false; }
      l.unit = unitPrice(it, sel);
      l.name = it.n;
      l.img = it.img;
      return true;
    });
    if (fuera.length) toast(`${T('Ya no está disponible')}: ${fuera.map(T).join(', ')}`);
  }
  document.addEventListener('cube:carta', () => {
    cargaMenu();
    applyStatic();
    render();
    $$('.reveal', list).forEach((el) => el.classList.add('in')); // sin repetir la animación de entrada
    revisaMesa();
    renderMesa();
    if (!cur) return;
    const it = ITEMS[cur.it.k];
    if (!it) { closeS(sheet); return; }
    if (JSON.stringify(it.opts) !== JSON.stringify(cur.it.opts)) cur.sel = preSel(it);
    cur.it = it;
    if (sheet.classList.contains('open')) fillSheet(it);
  });
  function addLine(line, from) {
    const ex = mesa.find((l) => lineId(l) === lineId(line));
    if (ex) ex.qty += line.qty; else mesa.push(line);
    renderMesa();
    const btn = $('#mesaBtn');
    btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump');
    if (!reduceMotion && from) {
      const r1 = from.getBoundingClientRect();
      const r2 = btn.getBoundingClientRect();
      const f = document.createElement('div');
      f.className = 'fly';
      f.innerHTML = `<img src="${photo(line.img)}" alt="">`;
      f.style.left = `${r1.left + r1.width / 2 - 21}px`;
      f.style.top = `${r1.top + r1.height / 2 - 21}px`;
      document.body.appendChild(f);
      const dx = r2.left + r2.width / 2 - (r1.left + r1.width / 2);
      const dy = r2.top + r2.height / 2 - (r1.top + r1.height / 2);
      f.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx * 0.5}px,${dy - 80}px) scale(1.1)`, offset: 0.45 }, { transform: `translate(${dx}px,${dy}px) scale(.3)` }], { duration: 700, easing: 'cubic-bezier(.5,0,.5,1)' }).onfinish = () => f.remove();
    }
    toast(`${T(line.name)}: ${T(PEDIDO ? 'añadido a tu pedido' : 'apuntado en tu mesa')}`);
  }
  $('#mesaBtn').addEventListener('click', () => { renderMesa(); openS($('#mesa')); });
  $('#mesaList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    const l = mesa[Number(b.dataset.i)];
    l.qty += Number(b.dataset.q);
    if (l.qty <= 0) mesa.splice(Number(b.dataset.i), 1);
    renderMesa();
  });
  // Vaciar la comanda con animación: las líneas salen escalonadas y luego entra el estado vacío
  let clearing = false;
  function clearMesa() {
    if (clearing || !mesa.length) return;
    const listEl = $('#mesaList');
    const rows = listEl ? [...listEl.children] : [];
    const sheet = $('#mesa');
    const finish = () => {
      clearing = false;
      mesa = [];
      renderMesa();
      const emp = $('#mesaList .mesa-empty');
      if (emp && !reduceMotion) emp.classList.add('is-in');
      toast(T(PEDIDO ? 'Pedido vaciado' : 'Mesa vaciada'));
    };
    if (reduceMotion || !sheet || !rows.length) { finish(); return; }
    clearing = true;
    sheet.classList.add('is-clearing');
    if (listEl) listEl.classList.add('is-clearing');
    rows.forEach((li, i) => {
      li.style.setProperty('--out-delay', `${i * 45}ms`);
      li.classList.add('is-clearing');
    });
    setTimeout(() => {
      sheet.classList.remove('is-clearing');
      if (listEl) listEl.classList.remove('is-clearing');
      finish();
    }, 360 + (rows.length - 1) * 45);
  }
  $('#mesaClear').addEventListener('click', clearMesa);
  addEventListener('storage', (e) => { if (e.key === MESA_KEY) { mesa = store.get(MESA_KEY, []); renderMesa(); } });

  /* ---------- selector de idioma */
  const langEl = $('#lang');
  $('#langGrid').innerHTML = LANGS.map((l, i) => `<button class="lang-b" data-lang="${l.id}" style="--i:${i}" lang="${l.id}"><span class="fl">${flag(l.id)}<i class="ok">${CHECK}</i></span><span class="ln">${l.name}</span></button>`).join('');
  // El título va rotando por los idiomas mientras se elige
  let hiT = 0;
  let hiI = 0;
  function rotateHi() {
    const h = $('#langTitle');
    h.classList.remove('swap'); void h.offsetWidth; h.classList.add('swap');
    h.textContent = LANGS[hiI % LANGS.length].hi;
    hiI++;
  }
  let langT = 0;
  function openLang() {
    clearTimeout(langT);
    langEl.classList.remove('closing');
    $$('.lang-b').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang));
    langEl.classList.add('open');
    langEl.setAttribute('aria-hidden', 'false');
    hiI = 0; rotateHi(); clearInterval(hiT); if (!reduceMotion) hiT = setInterval(rotateHi, 1800);
    lockScroll();
    setTimeout(() => { const b = $('.lang-b.on') || $('.lang-b'); b.focus({ preventScroll: true }); }, 80);
  }
  function closeLang() {
    if (!langEl.classList.contains('open')) return;
    clearInterval(hiT);
    const release = () => releaseIfIdle();
    if (reduceMotion) {
      langEl.classList.remove('open', 'closing');
      langEl.setAttribute('aria-hidden', 'true');
      release();
      return;
    }
    // Animación de cierre: el fondo se desvanece, la tarjeta baja y las banderas se recogen
    langEl.classList.remove('open');
    langEl.classList.add('closing');
    langEl.setAttribute('aria-hidden', 'true');
    clearTimeout(langT);
    langT = setTimeout(() => { langEl.classList.remove('closing'); release(); }, 360);
  }
  function setLang(id) {
    lang = id;
    store.set('cube_lang', id);
    closeLang();
    applyStatic();
    render();
    renderMesa();
    if (PEDIDO) document.dispatchEvent(new CustomEvent('carta:lang', { detail: { lang } }));
  }
  $('#langGrid').addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });
  langEl.addEventListener('click', (e) => { if (e.target === langEl && lang) closeLang(); });
  $('#langBtn').addEventListener('click', openLang);

  /* ---------- vista previa del panel (/admin → Carta): esta página dentro de un marco, con un solo apartado.
     Recibe { vista, cat, grupo, lang, tr: { es: traducción }, ficha: clave del plato abierto, marca: parte señalada }
     y contesta con su altura y con la parte que se toca, para llevar a Quim a ese campo. */
  function vistaPrevia() {
    const raiz = document.documentElement;
    const base = MENU;
    const PARTES = { antetitulo: '.gh-kind', titulo: '.gh h3', nota: '.gh-tip', cabecera: '.strip', foto: '.ph, #shMedia', nombre: '.card h4, #shName', descripcion: '.ds, #shDesc', precio: '.pr, #shTotal', opciones: '.custom, .flv, #shOpts' };
    const avisa = (m) => parent.postMessage(m, location.origin);
    raiz.classList.add('vista');
    addEventListener('message', (e) => {
      const m = e.data;
      if (e.origin !== location.origin || !m || !m.vista) return;
      lang = m.lang || 'es';
      window.I18N[lang] = Object.assign(window.I18N[lang] || {}, m.tr);
      window.MENU = base.filter((c) => c.id === m.cat).map((c) => Object.assign({}, c, { groups: [m.grupo] }));
      cargaMenu();
      applyStatic();
      render();
      $$('.reveal', list).forEach((el) => el.classList.add('in'));
      const it = m.ficha && ITEMS[m.ficha];
      raiz.classList.toggle('vista-ficha', !!it);
      sheet.classList.toggle('open', !!it);
      if (it) {
        const t = THEME[it.cat] || THEME.aperitivos;
        sheet.style.setProperty('--c', t.c);
        sheet.style.setProperty('--c2', t.c2);
        cur = { it, sel: preSel(it), qty: 1 };
        fillSheet(it);
      }
      $$('.marca').forEach((el) => el.classList.remove('marca'));
      raiz.classList.toggle('vista-solo', !!m.solo); // sin la cabecera del apartado
      if (PARTES[m.marca]) $$(PARTES[m.marca]).forEach((el) => el.classList.add('marca'));
      const cab = $('.gh', list);
      avisa({ alto: Math.ceil(list.getBoundingClientRect().height), cab: cab ? Math.ceil(cab.getBoundingClientRect().height) : 0 });
    });
    document.addEventListener('click', (e) => {
      if (e.target.closest('#shOpts .chip, .qty-big')) return; // las opciones se pueden probar
      e.preventDefault();
      e.stopPropagation();
      const campo = Object.keys(PARTES).find((k) => e.target.closest(PARTES[k]));
      if (campo) avisa({ campo });
    }, true);
    avisa({ lista: true });
  }

  /* ---------- arranque: ?lang=xx, ?q=... y #categoria o #categoria|apartado */
  const params = new URLSearchParams(location.search);
  if (LANGS.some((l) => l.id === params.get('lang'))) { lang = params.get('lang'); store.set('cube_lang', lang); }
  if (params.get('q')) { query = params.get('q'); $('#q').value = query; find.hidden = false; findBtn.setAttribute('aria-expanded', 'true'); updateDot(); }
  applyStatic();
  render();
  revisaMesa();
  renderMesa();
  if (VISTA) vistaPrevia(); else if (!lang) openLang();
  const h = decodeURIComponent(location.hash.slice(1));
  if (h) {
    const [c, g] = h.split('|');
    requestAnimationFrame(() => {
      const el = g ? document.getElementById(`g-${c}-${slug(g)}`) : document.getElementById(`c-${c}`);
      if (el) { setActive(c); go(el); }
    });
  }
})();
