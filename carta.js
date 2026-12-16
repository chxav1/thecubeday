/* The Cube del Alma — página de la carta.
   Datos en menu.js (window.MENU y window.AREPA_BUILDER). Traducciones en carta-i18n.js (window.CARTA_I18N):
   un diccionario por idioma con el texto en español como clave. Lo que no está traducido se queda en español. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const photo = (it) => `img/${it.img}.webp`;

  /* ---------- idiomas */
  const LANGS = [
    ['es', 'Español', 'es-ES'], ['en', 'English', 'en-GB'], ['ca', 'Català', 'ca-ES'],
    ['fr', 'Français', 'fr-FR'], ['de', 'Deutsch', 'de-DE'], ['it', 'Italiano', 'it-IT'],
  ];
  const I18N = window.CARTA_I18N || {};
  let lang = store.get('cube_lang', null);
  if (!LANGS.some((l) => l[0] === lang)) lang = null;
  const T = (s) => (lang && lang !== 'es' && I18N[lang] && I18N[lang][s]) || s;
  const F = (s, o) => T(s).replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
  const locale = () => (LANGS.find((l) => l[0] === (lang || 'es')) || LANGS[0])[2];
  const euro = (p) => (p == null ? '' : new Intl.NumberFormat(locale(), { style: 'currency', currency: 'EUR' }).format(p));
  const plus = (p) => (p ? `+${euro(p)}` : '');

  /* Color e icono de cada sección */
  const THEME = {
    bebidas: { c: '#12b5a5', c2: '#0b5f7a' },
    aperitivos: { c: '#ff8a00', c2: '#e2431b' },
    arepas: { c: '#e8262b', c2: '#8e0f1f' },
    postres: { c: '#ff4f8b', c2: '#a8124f' },
  };
  /* Iconos: Material Symbols (Google, licencia Apache 2.0) */
  const svg = (d) => `<svg viewBox="0 -960 960 960" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
  const ICON = {
    bebidas: svg('M440-200v-200L138-740q-8-8-13-18.5t-5-21.5q0-26 18-43t44-17h596q26 0 44 17t18 43q0 11-5 21.5T822-740L520-400v200h160q17 0 28.5 11.5T720-160q0 17-11.5 28.5T680-120H280q-17 0-28.5-11.5T240-160q0-17 11.5-28.5T280-200h160ZM298-680h364l72-80H226l72 80Zm182 204 111-124H369l111 124Zm0 0Z'),
    aperitivos: svg('M251.5-51.5Q240-63 240-80v-320h-80q-42 0-71-29t-29-71q0-42 29-71t71-29h80v-40h-80q-42 0-71-29t-29-71q0-42 29-71t71-29h80v-40q0-17 11.5-28.5T280-920q17 0 28.5 11.5T320-880v40h80q42 0 71 29t29 71q0 42-29 71t-71 29h-80v40h80q42 0 71 29t29 71q0 42-29 71t-71 29h-80v320q0 17-11.5 28.5T280-40q-17 0-28.5-11.5ZM160-480h240q8 0 14-6t6-14q0-8-6-14t-14-6H160q-8 0-14 6t-6 14q0 8 6 14t14 6Zm0-240h240q8 0 14-6t6-14q0-8-6-14t-14-6H160q-8 0-14 6t-6 14q0 8 6 14t14 6Zm520 600v-286q-53-14-86.5-56.5T560-560v-320q0-17 11.5-28.5T600-920h240q17 0 28.5 11.5T880-880v320q0 55-33.5 97.5T760-406v286h40q17 0 28.5 11.5T840-80q0 17-11.5 28.5T800-40H640q-17 0-28.5-11.5T600-80q0-17 11.5-28.5T640-120h40Zm96.5-383.5Q800-527 800-560v-80H640v80q0 33 23.5 56.5T720-480q33 0 56.5-23.5ZM640-720h160v-120H640v120ZM140-480v-40 40Zm0-240v-40 40Zm580 80Z'),
    arepas: svg('M280-600v-240q0-17 11.5-28.5T320-880q17 0 28.5 11.5T360-840v240h40v-240q0-17 11.5-28.5T440-880q17 0 28.5 11.5T480-840v240q0 56-34.5 98T360-446v326q0 17-11.5 28.5T320-80q-17 0-28.5-11.5T280-120v-326q-51-14-85.5-56T160-600v-240q0-17 11.5-28.5T200-880q17 0 28.5 11.5T240-840v240h40Zm400 200h-80q-17 0-28.5-11.5T560-440v-240q0-70 51.5-135T718-880q18 0 30 14t12 33v713q0 17-11.5 28.5T720-80q-17 0-28.5-11.5T680-120v-280Z'),
    postres: svg('M160-80q-17 0-28.5-11.5T120-120v-200q0-33 23.5-56.5T200-400v-160q0-33 23.5-56.5T280-640h160v-58q-18-12-29-29t-11-41q0-15 6-29.5t18-26.5l42-42q2-2 14-6 2 0 14 6l42 42q12 12 18 26.5t6 29.5q0 24-11 41t-29 29v58h160q33 0 56.5 23.5T760-560v160q33 0 56.5 23.5T840-320v200q0 17-11.5 28.5T800-80H160Zm120-320h400v-160H280v160Zm-80 240h560v-160H200v160Zm80-240h400-400Zm-80 240h560-560Zm560-240H200h560Z'),
  };
  /* Iconos de los apartados de bebidas (dibujados a mano, trazo de 2) */
  const line = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const GICON = {
    vino: line('M8 3h8l-.4 5.2A3.6 3.6 0 0 1 12 11.6a3.6 3.6 0 0 1-3.6-3.4L8 3ZM12 11.6V20M8.5 20h7M8.3 6.5h7.4'),
    cerveza: line('M6 7h9v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7ZM15 10h2.5a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H15M6 7a2.5 2.5 0 0 1 2.4-3.1A3 3 0 0 1 13.6 4 2.4 2.4 0 0 1 15 7M9 11v6M12 11v6'),
    zumo: line('M7 8h10l-1.3 12.2a1 1 0 0 1-1 .8H9.3a1 1 0 0 1-1-.8L7 8ZM13 8l2-5h3M7.5 12.5h9'),
    venezuela: line('M12 3.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L12 3.5ZM5 20.5c2.3-2.2 4.6-3.3 7-3.3s4.7 1.1 7 3.3'),
    copa: line('M4.5 4h15L12 12.5 4.5 4ZM12 12.5V20M8 20h8M16.5 4l2.5-2'),
  };
  const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
  const TUNE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="15" cy="7" r="2.3" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="9" cy="17" r="2.3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const LEAF = '<span class="leaf"></span>';

  /* ---------- datos */
  const MENU = window.MENU || [];
  const BUILD = window.AREPA_BUILDER || null;
  const ITEMS = {};
  MENU.forEach((c, ci) => c.groups.forEach((g, gi) => g.items.forEach((it, ii) => {
    const id = `${ci}-${gi}-${ii}`;
    ITEMS[id] = Object.assign(it, { id, cat: c.id, catName: c.name, grp: g.name, grpTitle: g.title || g.name });
  })));
  const BUILD_ITEM = BUILD && { id: 'arepa', n: 'Tu arepa', grpTitle: 'Crea tu propia arepa', img: 'carta/arepa-budare', p: BUILD.base, ch: BUILD.steps, cat: 'arepas' };

  /* Opciones elegidas: una lista de índices por cada grupo de opciones. Se guardan en la clave de la mesa:
     "0-1-2~1.3-0" = plato 0-1-2, en el primer grupo las opciones 1 y 3, en el segundo la 0. */
  const keyOf = (id, sel) => (sel && sel.some((s) => s.length) ? `${id}~${sel.map((s) => s.join('.')).join('-')}` : id);
  /* window.mesaItem (en menu.js) traduce una clave de la mesa a plato + opciones; también la usa la web */
  function parseKey(key) {
    const r = window.mesaItem(key);
    if (!r) return null;
    return { it: r.it.id === 'arepa' ? BUILD_ITEM : r.it, sel: r.sel };
  }
  const priceOf = (it, sel) => (it.p == null ? null : (it.ch || []).reduce((a, c, i) => a + (sel[i] || []).reduce((b, n) => b + (c.o[n][1] || 0), 0), it.p));
  const selText = (it, sel) => (it.ch || []).map((c, i) => (sel[i] || []).map((n) => T(c.o[n][0])).join(', ')).filter(Boolean).join(' · ');
  const needsChoice = (it) => (it.ch || []).some((c) => c.req);
  const chHint = (it) => {
    if (!it.ch) return '';
    return it.ch.map((c) => {
      const extras = c.o.map((o) => o[1]);
      const same = extras.every((p) => p === extras[0]) && extras[0] > 0;
      if (c.o.length > 6) return `${T(c.t)}`;
      return `${T(c.t)}: ${c.o.map((o) => T(o[0])).join(c.one ? ` ${T('o')} ` : ', ')}${same ? ` (${plus(extras[0])})` : ''}`;
    }).join(' · ');
  };

  /* ---------- pintar */
  const list = $('#list');
  const tabs = $('#tabs');
  const empty = $('#empty');
  const top = $('#top');
  let query = '';
  let vegOnly = false;

  function renderTabs() {
    tabs.innerHTML = MENU.map((c) => {
      const t = THEME[c.id] || THEME.aperitivos;
      return `<button class="tab" data-cat="${c.id}" style="--c:${t.c};--c2:${t.c2}">${ICON[c.id] || ''}<span>${esc(T(c.name))}</span></button>`;
    }).join('');
    curCat = null;
  }

  const card = (it, k) => `
    <article class="card reveal" style="--d:${Math.min(k, 4) * 45}ms" data-id="${it.id}" tabindex="0" role="button" aria-label="${esc(T(it.n))}${it.p != null ? ', ' + euro(it.p) : ''}">
      <div class="ph"><img src="${photo(it)}" alt="" loading="lazy">${it.veg ? `<span class="vtag">${LEAF}${T(it.vegan ? 'Vegano' : 'Veggie')}</span>` : ''}</div>
      <div class="bd">
        ${it.tag ? `<p class="tg">★ ${esc(T(it.tag))}</p>` : ''}
        <h4>${esc(T(it.n))}</h4>
        ${it.d ? `<p class="ds">${esc(T(it.d))}</p>` : ''}
        ${it.x ? `<p class="ex">${PLUS}<span>${esc(T(it.x))}</span></p>` : ''}
        ${it.ch ? `<p class="ex ex-ch">${TUNE}<span>${esc(chHint(it))}</span></p>` : ''}
        <div class="ft">${it.p != null ? `<b class="pr">${it.ch && it.ch.some((c) => c.o.some((o) => o[1])) ? `<small>${T('desde')}</small> ` : ''}${euro(it.p)}</b>` : ''}<button class="add" data-add="${it.id}" aria-label="${esc(F('Añadir {n} a tu mesa', { n: T(it.n) }))}">${it.ch ? TUNE : PLUS}</button></div>
      </div>
    </article>`;

  const builderCta = () => (BUILD ? `
    <button class="build-cta reveal" data-build>
      <span class="build-ico" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="build-txt"><b>${T('Crea tu propia arepa')}</b><small>${F('Elige tus ingredientes · desde {p}', { p: euro(BUILD.base) })}</small></span>
      <span class="build-go" aria-hidden="true">${PLUS}</span>
    </button>` : '');

  function render() {
    const q = norm(query.trim());
    let html = `
      <div class="menus reveal">
        <button class="menu-b menu-est" data-menu="est"><span class="menu-ico" aria-hidden="true">${line('M2.5 9 12 4.5 21.5 9 12 13.5 2.5 9ZM6.5 11v4.6c1.6 1.6 3.4 2.4 5.5 2.4s3.9-.8 5.5-2.4V11M21.5 9v5')}</span><span><b>${T('Menú estudiante')}</b><small>${T('Solo en el local')}</small></span></button>
        <button class="menu-b menu-trab" data-menu="trab"><span class="menu-ico" aria-hidden="true">${line('M4 8h16v11H4zM9 8V5.5h6V8M4 13h16')}</span><span><b>${T('Menú trabajador')}</b><small>${T('Solo en el local')}</small></span></button>
      </div>`;
    let any = false;
    MENU.forEach((c) => {
      const t = THEME[c.id] || THEME.aperitivos;
      let inner = '';
      const shown = [];
      c.groups.forEach((g) => {
        const its = g.items.filter((it) => (!vegOnly || it.veg) && (!q || norm(`${it.n} ${T(it.n)} ${it.d} ${T(it.d)} ${g.name} ${T(g.title || g.name)} ${(it.ch || []).map((x) => x.o.map((o) => `${o[0]} ${T(o[0])}`).join(' ')).join(' ')}`).includes(q)));
        if (!its.length) return;
        any = true;
        shown.push(g);
        const chip = g.sub || (g.title && g.title !== g.name ? g.name : '');
        const meta = g.note || chip;
        inner += `
          <section class="grp" id="g-${c.id}-${slug(g.name)}" data-cat="${c.id}" data-grp="${esc(g.name)}">
            <header class="banner reveal">
              <img src="${photo(g.items[0])}" alt="" loading="lazy">
              <div class="banner-txt">
                ${meta ? `<p class="banner-meta">${g.icon && GICON[g.icon] ? `<span class="banner-ico">${GICON[g.icon]}</span>` : ''}${chip ? `<span>${esc(T(chip))}</span>` : ''}${g.note ? `<b>${esc(g.note)}</b>` : ''}</p>` : ''}
                <h3>${esc(T(g.title || g.name))}</h3>
              </div>
            </header>
            ${g.build && !q && !vegOnly ? builderCta() : ''}
            <div class="cards">${its.map(card).join('')}</div>
          </section>`;
      });
      if (!inner) return;
      const index = shown.length > 1
        ? `<nav class="idx${c.id === 'bebidas' ? ' idx-big' : ''} reveal" aria-label="${esc(T(c.name))}">${shown.map((g) => `<button class="idx-b" data-go="g-${c.id}-${slug(g.name)}">${g.icon && GICON[g.icon] ? GICON[g.icon] : ''}<span>${esc(T(g.arepas ? (g.title || g.name) : g.name))}</span></button>`).join('')}</nav>`
        : '';
      const intro = c.intro && !q && !vegOnly ? `
          <div class="intro reveal">
            <img src="img/arepas-plate.webp" alt="" loading="lazy">
            <div class="intro-txt"><h3>${esc(T(c.intro.t))}</h3><p><span class="gf">${T('Sin gluten')}</span>${esc(T(c.intro.d))}</p></div>
          </div>` : '';
      html += `
        <div class="cat" id="c-${c.id}" data-cat="${c.id}" style="--c:${t.c};--c2:${t.c2}">
          <div class="cat-h reveal"><span class="cat-ico">${ICON[c.id] || ''}</span><div><h2>${esc(T(c.name))}</h2>${c.sub ? `<p>${esc(T(c.sub))}</p>` : ''}</div></div>
          ${intro}
          ${index}
          ${inner}
        </div>`;
    });
    list.innerHTML = html;
    empty.hidden = any;
    if (!any) empty.innerHTML = `${esc(F('No hay nada con “{q}”', { q: query }))}${vegOnly ? ` (${T('Veggie')})` : ''}.<small>${T('Prueba con otro ingrediente o quita el filtro.')}</small>`;
    observeReveals();
    spy(true);
  }

  /* ---------- aparición al deslizar */
  let revealIO;
  function observeReveals() {
    if (revealIO) revealIO.disconnect();
    if (reduceMotion || !('IntersectionObserver' in window)) { $$('.reveal', list).forEach((el) => el.classList.add('in')); return; }
    revealIO = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      revealIO.unobserve(e.target);
    }), { rootMargin: '0px 0px 12% 0px', threshold: 0 });
    $$('.reveal', list).forEach((el) => revealIO.observe(el));
  }

  /* ---------- sección activa y saltos (cabecera de altura fija) */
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
    let cur = null;
    const cats = $$('.cat', list);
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
  findBtn.addEventListener('click', () => {
    const open = find.hidden;
    find.hidden = !open;
    findBtn.setAttribute('aria-expanded', String(open));
    if (open) $('#q').focus();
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

  /* ---------- hojas (detalle, mesa, arepa, menús, idioma) */
  let toastT;
  function toast(m) {
    const t = $('#toast');
    t.textContent = m;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2200);
  }
  let lastFocus = null;
  function openS(el) {
    lastFocus = document.activeElement;
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    const card = $('.sheet-card', el);
    if (card) { card.scrollTop = 0; setTimeout(() => { const f = $('[data-autofocus]', el) || $('.sheet-x', el); if (f) f.focus({ preventScroll: true }); }, 60); }
  }
  function closeS(el) {
    if (!el || !el.classList.contains('open')) return;
    if (el.id === 'lang' && !lang) return; // primera visita: hay que elegir idioma
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    if (!$('.sheet.open')) document.body.style.overflow = '';
    if (el.id === 'builder') stopSpin();
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-close]'); if (b) closeS(b.closest('.sheet')); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('.sheet.open').forEach(closeS); });

  /* Selector de opciones: lo usan el detalle del plato y "Crea tu propia arepa" */
  function choicesHTML(ch, sel, name) {
    return ch.map((c, i) => {
      const s = sel[i] || [];
      const rule = c.one ? T('Elige una') : c.req ? F('Elige {n}', { n: c.req }) : c.max ? F('Hasta {n}', { n: c.max }) : T('Opcional');
      return `
        <fieldset class="chg" data-i="${i}">
          <legend><span>${esc(T(c.t))}</span><small class="${c.req ? 'req' : ''}">${rule}</small></legend>
          <div class="chips">${c.o.map((o, j) => `
            <label class="chip${s.includes(j) ? ' on' : ''}"${o[2] ? ` style="--sw:${o[2]}"` : ''}>
              <input type="${c.one ? 'radio' : 'checkbox'}" name="${name}-${i}" value="${j}"${s.includes(j) ? ' checked' : ''}>
              ${o[2] ? '<i class="sw"></i>' : `<i class="tick">${CHECK}</i>`}<span>${esc(T(o[0]))}</span>${o[1] ? `<em>${plus(o[1])}</em>` : ''}
            </label>`).join('')}
          </div>
        </fieldset>`;
    }).join('');
  }
  /* Lee la selección y aplica los máximos (si te pasas, se desmarca la más antigua) */
  function readChoices(root, ch, sel, changed) {
    if (changed) {
      const i = Number(changed.closest('.chg').dataset.i);
      const j = Number(changed.value);
      const c = ch[i];
      let s = sel[i] || [];
      if (c.one) s = [j];
      else if (changed.checked) { s = s.filter((n) => n !== j).concat(j); const max = c.max || c.req; if (max && s.length > max) s = s.slice(s.length - max); }
      else s = s.filter((n) => n !== j);
      sel[i] = s;
    }
    $$('.chg', root).forEach((fs) => {
      const s = sel[Number(fs.dataset.i)] || [];
      $$('input', fs).forEach((inp) => { const on = s.includes(Number(inp.value)); inp.checked = on; inp.closest('.chip').classList.toggle('on', on); });
    });
    return sel;
  }
  const missing = (ch, sel) => ch.findIndex((c, i) => c.req && (sel[i] || []).length < (c.one ? 1 : c.req));

  /* ---------- detalle del plato */
  const sheet = $('#sheet');
  let sheetItem = null;
  let sheetSel = [];
  function sheetPrice() {
    const p = priceOf(sheetItem, sheetSel);
    $('#shPrice').textContent = euro(p);
    const miss = sheetItem.ch ? missing(sheetItem.ch, sheetSel) : -1;
    $('#shAdd').classList.toggle('wait', miss >= 0);
  }
  function openSheet(id) {
    const it = ITEMS[id];
    if (!it) return;
    sheetItem = it;
    sheetSel = (it.ch || []).map(() => []);
    const t = THEME[it.cat] || THEME.aperitivos;
    sheet.style.setProperty('--c', t.c);
    sheet.style.setProperty('--c2', t.c2);
    $('#shMedia').innerHTML = `<img src="${photo(it)}" alt="">`;
    $('#shGrp').textContent = `${T(it.catName)} · ${T(it.grpTitle)}`;
    $('#shName').textContent = T(it.n);
    $('#shTag').textContent = it.tag ? `★ ${T(it.tag)}` : '';
    $('#shTag').hidden = !it.tag;
    $('#shDesc').textContent = it.d ? T(it.d) : '';
    $('#shDesc').hidden = !it.d;
    $('#shX').textContent = it.x ? T(it.x) : '';
    $('#shX').hidden = !it.x;
    $('#shOpts').innerHTML = it.ch ? choicesHTML(it.ch, sheetSel, 'sh') : '';
    $('#shOpts').hidden = !it.ch;
    sheetPrice();
    openS(sheet);
  }
  $('#shOpts').addEventListener('change', (e) => { if (e.target.matches('input')) { readChoices($('#shOpts'), sheetItem.ch, sheetSel, e.target); sheetPrice(); } });
  $('#shAdd').addEventListener('click', (e) => {
    if (!sheetItem) return;
    const miss = sheetItem.ch ? missing(sheetItem.ch, sheetSel) : -1;
    if (miss >= 0) {
      const fs = $$('.chg', $('#shOpts'))[miss];
      fs.classList.remove('shake'); void fs.offsetWidth; fs.classList.add('shake');
      fs.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
      toast(F('Elige: {t}', { t: T(sheetItem.ch[miss].t) }));
      return;
    }
    add(keyOf(sheetItem.id, sheetSel), e.currentTarget);
    closeS(sheet);
  });
  list.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { go(document.getElementById(g.dataset.go)); return; }
    if (e.target.closest('[data-build]')) { openBuilder(); return; }
    const m = e.target.closest('[data-menu]');
    if (m) { openMenuInfo(m.dataset.menu); return; }
    const a = e.target.closest('[data-add]');
    if (a) {
      e.stopPropagation();
      const it = ITEMS[a.dataset.add];
      if (it && it.ch) openSheet(it.id); else add(a.dataset.add, a);
      return;
    }
    const c = e.target.closest('.card');
    if (c) openSheet(c.dataset.id);
  });
  list.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.card')) openSheet(e.target.dataset.id); });

  /* ---------- tu mesa (la comparte la web: misma clave en localStorage) */
  let mesa = store.get('cube_mesa', {});
  const mesaEl = $('#mesa');
  function cleanMesa() { Object.keys(mesa).forEach((k) => { if (!(mesa[k] > 0) || !parseKey(k)) delete mesa[k]; }); }
  function renderMesa() {
    cleanMesa();
    const keys = Object.keys(mesa);
    const n = keys.reduce((a, k) => a + mesa[k], 0);
    $('#mesaCount').textContent = n;
    $('#mesaCount').hidden = !n;
    $('#mesaTotal').textContent = euro(keys.reduce((a, k) => { const r = parseKey(k); return a + (priceOf(r.it, r.sel) || 0) * mesa[k]; }, 0));
    $('#mesaList').innerHTML = keys.length
      ? keys.map((k) => {
        const { it, sel } = parseKey(k);
        const o = selText(it, sel);
        const p = priceOf(it, sel);
        return `<li><img src="${photo(it)}" alt=""><div class="mn">${esc(T(it.n))}<small>${esc(o || T(it.grpTitle))}</small>${p != null ? `<small class="mp">${euro(p)}</small>` : ''}</div><div class="qty"><button data-q="-1" data-k="${esc(k)}" aria-label="${T('Quitar uno')}">−</button><b>${mesa[k]}</b><button data-q="1" data-k="${esc(k)}" aria-label="${T('Añadir uno')}">+</button></div></li>`;
      }).join('')
      : `<li class="mesa-empty">${T('Todavía no has apuntado nada. Pulsa + en cualquier plato.')}</li>`;
    store.set('cube_mesa', mesa);
  }
  function add(key, from) {
    mesa[key] = (mesa[key] || 0) + 1;
    renderMesa();
    const { it } = parseKey(key);
    const btn = $('#mesaBtn');
    btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump');
    if (!reduceMotion && from) {
      const r1 = from.getBoundingClientRect();
      const r2 = btn.getBoundingClientRect();
      const f = document.createElement('div');
      f.className = 'fly';
      f.innerHTML = `<img src="${photo(it)}" alt="">`;
      f.style.left = `${r1.left + r1.width / 2 - 21}px`;
      f.style.top = `${r1.top + r1.height / 2 - 21}px`;
      document.body.appendChild(f);
      const dx = r2.left + r2.width / 2 - (r1.left + r1.width / 2);
      const dy = r2.top + r2.height / 2 - (r1.top + r1.height / 2);
      f.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx * 0.5}px,${dy - 80}px) scale(1.1)`, offset: 0.45 }, { transform: `translate(${dx}px,${dy}px) scale(.3)` }], { duration: 700, easing: 'cubic-bezier(.5,0,.5,1)' }).onfinish = () => f.remove();
    }
    toast(F('{n}, apuntado en tu mesa', { n: T(it.n) }));
  }
  $('#mesaBtn').addEventListener('click', () => { renderMesa(); openS(mesaEl); });
  $('#mesaList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    const k = b.dataset.k;
    mesa[k] = Math.max(0, (mesa[k] || 0) + Number(b.dataset.q));
    renderMesa();
  });
  $('#mesaClear').addEventListener('click', () => { mesa = {}; renderMesa(); });
  addEventListener('storage', (e) => { if (e.key === 'cube_mesa') { mesa = store.get('cube_mesa', {}); renderMesa(); } });

  /* ---------- crea tu propia arepa */
  const builder = $('#builder');
  let bSel = [];
  let spinOn = true;
  let rotY = -24;
  let rotX = 58;
  let spinRaf = 0;
  let lastT = 0;
  function stack() {
    const layers = [];
    BUILD.steps.forEach((c, i) => (bSel[i] || []).forEach((n) => layers.push({ name: c.o[n][0], color: c.o[n][2] || '#ccc', sauce: i === BUILD.steps.length - 1 })));
    return layers;
  }
  function draw3D() {
    const st = $('#b3d');
    const layers = stack();
    let z = 14;
    const html = ['<div class="ar ar-base" style="--z:0px"></div><div class="ar ar-base" style="--z:5px"></div><div class="ar ar-base ar-face" style="--z:10px"></div>'];
    layers.forEach((l, i) => {
      html.push(`<div class="ly${l.sauce ? ' ly-sauce' : ''}" style="--z:${z}px;--lc:${l.color};--r:${(i * 47) % 360}deg;--k:${i}"></div>`);
      z += l.sauce ? 2 : 7;
    });
    html.push(`<div class="ar ar-top" style="--z:${z + 4}px"></div>`);
    st.innerHTML = html.join('');
    $('#b3dLabel').textContent = layers.length ? layers.map((l) => T(l.name)).join(' · ') : T('Elige ingredientes y mira cómo crece tu arepa');
  }
  function setRot() { $('#b3d').style.transform = `rotateX(${rotX}deg) rotateZ(${rotY}deg)`; }
  function tick(t) {
    if (!spinOn) { spinRaf = 0; return; }
    if (lastT) rotY += (t - lastT) * 0.03;
    lastT = t;
    setRot();
    spinRaf = requestAnimationFrame(tick);
  }
  function startSpin() { if (reduceMotion || spinRaf) return; spinOn = true; lastT = 0; spinRaf = requestAnimationFrame(tick); }
  function stopSpin() { spinOn = false; cancelAnimationFrame(spinRaf); spinRaf = 0; }
  function builderPrice() {
    $('#bPrice').textContent = euro(priceOf(BUILD_ITEM, bSel));
    const n = bSel.reduce((a, s) => a + s.length, 0);
    $('#bAdd').classList.toggle('wait', !n);
  }
  function openBuilder() {
    if (!BUILD) return;
    bSel = BUILD.steps.map(() => []);
    $('#bOpts').innerHTML = choicesHTML(BUILD.steps, bSel, 'b');
    $('#bBase').textContent = F('La arepa sola: {p}. Cada ingrediente suma su suplemento.', { p: euro(BUILD.base) });
    draw3D();
    setRot();
    builderPrice();
    openS(builder);
    if ($('#b3dToggle').getAttribute('aria-pressed') === 'true') startSpin();
  }
  $('#bOpts').addEventListener('change', (e) => {
    if (!e.target.matches('input')) return;
    readChoices($('#bOpts'), BUILD.steps, bSel, e.target);
    draw3D();
    builderPrice();
    const v = $('#b3dWrap');
    v.classList.remove('pop'); void v.offsetWidth; v.classList.add('pop');
  });
  $('#bAdd').addEventListener('click', (e) => {
    if (!bSel.some((s) => s.length)) { toast(T('Elige al menos un ingrediente')); return; }
    add(keyOf('arepa', bSel), e.currentTarget);
    closeS(builder);
  });
  $('#b3dToggle').addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    $('#b3dWrap').hidden = !on;
    if (on) startSpin(); else stopSpin();
  });
  /* Girar la arepa con el dedo o el ratón */
  (() => {
    const wrap = $('#b3dWrap');
    let drag = null;
    wrap.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, ry: rotY, rx: rotX }; stopSpin(); wrap.setPointerCapture(e.pointerId); });
    wrap.addEventListener('pointermove', (e) => {
      if (!drag) return;
      rotY = drag.ry + (e.clientX - drag.x) * 0.6;
      rotX = Math.max(20, Math.min(78, drag.rx - (e.clientY - drag.y) * 0.3));
      setRot();
    });
    const end = () => { if (!drag) return; drag = null; setTimeout(startSpin, 1400); };
    wrap.addEventListener('pointerup', end);
    wrap.addEventListener('pointercancel', end);
  })();

  /* ---------- menú estudiante y menú trabajador */
  const MENUS = {
    est: { t: 'Menú estudiante', d: 'El menú estudiante se pide en persona, en el local. Enséñanos tu carnet y te contamos qué lleva hoy y su precio.' },
    trab: { t: 'Menú trabajador', d: 'El menú trabajador se pide en persona, en el local. Pregunta en barra y te contamos qué lleva hoy y su precio.' },
  };
  function openMenuInfo(k) {
    const m = MENUS[k];
    const el = $('#menuInfo');
    el.dataset.kind = k;
    $('#miTitle').textContent = T(m.t);
    $('#miText').textContent = T(m.d);
    openS(el);
  }

  /* ---------- idioma */
  const langEl = $('#lang');
  $('#langList').innerHTML = LANGS.map(([code, name]) => `<button class="lang-b" data-lang="${code}" lang="${code}"><b>${code.toUpperCase()}</b><span>${name}</span></button>`).join('');
  function applyStatic() {
    document.documentElement.lang = lang || 'es';
    $$('[data-t]').forEach((el) => { el.textContent = T(el.dataset.t); });
    $$('[data-t-label]').forEach((el) => { el.setAttribute('aria-label', T(el.dataset.tLabel)); });
    $$('[data-t-ph]').forEach((el) => { el.setAttribute('placeholder', T(el.dataset.tPh)); });
    $('#langCode').textContent = (lang || 'es').toUpperCase();
    $$('.lang-b').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang));
    document.title = `${T('La carta')} · The Cube del Alma`;
  }
  function setLang(code) {
    lang = code;
    store.set('cube_lang', code);
    applyStatic();
    renderTabs();
    render();
    renderMesa();
    closeS(langEl);
  }
  $('#langList').addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });
  $('#langBtn').addEventListener('click', () => { langEl.classList.remove('first'); openS(langEl); });

  /* ---------- arranque: ?q=... y #categoria o #categoria|apartado (o el tipo de plato, p. ej. aperitivos|Patacones) */
  const params = new URLSearchParams(location.search);
  if (params.get('q')) { query = params.get('q'); $('#q').value = query; find.hidden = false; findBtn.setAttribute('aria-expanded', 'true'); updateDot(); }
  applyStatic();
  renderTabs();
  render();
  renderMesa();
  if (!lang) { langEl.classList.add('first'); openS(langEl); }
  const h = decodeURIComponent(location.hash.slice(1));
  if (h) {
    const [c, g] = h.split('|');
    requestAnimationFrame(() => {
      let el = g ? document.getElementById(`g-${c}-${slug(g)}`) : document.getElementById(`c-${c}`);
      if (!el && g) {
        const it = Object.values(ITEMS).find((i) => i.cat === c && (i.k === g || i.grp === g));
        el = it && list.querySelector(`.card[data-id="${it.id}"]`);
      }
      if (el) { setActive(c); go(el); }
    });
  }
})();
