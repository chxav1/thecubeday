/* The Cube del Alma — página de la carta.
   Datos en menu.js (window.MENU): categorías → grupos (name, title, kind, note) → platos
   (n nombre, p precio o null, d descripción, img foto en img/ sin extensión, x extras, opts sabores, veg, vegan). */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
  };
  const euro = (p) => (p == null ? '' : p.toFixed(2).replace('.', ',') + ' €');
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const photo = (it) => `img/${it.img}.webp`;

  /* Color e icono de cada sección */
  const THEME = {
    bebidas: { c: '#12b5a5', c2: '#0b5f7a' },
    aperitivos: { c: '#ff8a00', c2: '#e2431b' },
    arepas: { c: '#e8262b', c2: '#8e0f1f' },
    postres: { c: '#ff4f8b', c2: '#a8124f' },
  };
  /* Iconos de sección: Material Symbols (Google, licencia Apache 2.0) */
  const ICON = {
    bebidas: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path fill="currentColor" d="M440-200v-200L138-740q-8-8-13-18.5t-5-21.5q0-26 18-43t44-17h596q26 0 44 17t18 43q0 11-5 21.5T822-740L520-400v200h160q17 0 28.5 11.5T720-160q0 17-11.5 28.5T680-120H280q-17 0-28.5-11.5T240-160q0-17 11.5-28.5T280-200h160ZM298-680h364l72-80H226l72 80Zm182 204 111-124H369l111 124Zm0 0Z"/></svg>', // local_bar
    aperitivos: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path fill="currentColor" d="M251.5-51.5Q240-63 240-80v-320h-80q-42 0-71-29t-29-71q0-42 29-71t71-29h80v-40h-80q-42 0-71-29t-29-71q0-42 29-71t71-29h80v-40q0-17 11.5-28.5T280-920q17 0 28.5 11.5T320-880v40h80q42 0 71 29t29 71q0 42-29 71t-71 29h-80v40h80q42 0 71 29t29 71q0 42-29 71t-71 29h-80v320q0 17-11.5 28.5T280-40q-17 0-28.5-11.5ZM160-480h240q8 0 14-6t6-14q0-8-6-14t-14-6H160q-8 0-14 6t-6 14q0 8 6 14t14 6Zm0-240h240q8 0 14-6t6-14q0-8-6-14t-14-6H160q-8 0-14 6t-6 14q0 8 6 14t14 6Zm520 600v-286q-53-14-86.5-56.5T560-560v-320q0-17 11.5-28.5T600-920h240q17 0 28.5 11.5T880-880v320q0 55-33.5 97.5T760-406v286h40q17 0 28.5 11.5T840-80q0 17-11.5 28.5T800-40H640q-17 0-28.5-11.5T600-80q0-17 11.5-28.5T640-120h40Zm96.5-383.5Q800-527 800-560v-80H640v80q0 33 23.5 56.5T720-480q33 0 56.5-23.5ZM640-720h160v-120H640v120ZM140-480v-40 40Zm0-240v-40 40Zm580 80Z"/></svg>', // tapas
    arepas: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path fill="currentColor" d="M280-600v-240q0-17 11.5-28.5T320-880q17 0 28.5 11.5T360-840v240h40v-240q0-17 11.5-28.5T440-880q17 0 28.5 11.5T480-840v240q0 56-34.5 98T360-446v326q0 17-11.5 28.5T320-80q-17 0-28.5-11.5T280-120v-326q-51-14-85.5-56T160-600v-240q0-17 11.5-28.5T200-880q17 0 28.5 11.5T240-840v240h40Zm400 200h-80q-17 0-28.5-11.5T560-440v-240q0-70 51.5-135T718-880q18 0 30 14t12 33v713q0 17-11.5 28.5T720-80q-17 0-28.5-11.5T680-120v-280Z"/></svg>', // restaurant
    postres: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path fill="currentColor" d="M160-80q-17 0-28.5-11.5T120-120v-200q0-33 23.5-56.5T200-400v-160q0-33 23.5-56.5T280-640h160v-58q-18-12-29-29t-11-41q0-15 6-29.5t18-26.5l42-42q2-2 14-6 2 0 14 6l42 42q12 12 18 26.5t6 29.5q0 24-11 41t-29 29v58h160q33 0 56.5 23.5T760-560v160q33 0 56.5 23.5T840-320v200q0 17-11.5 28.5T800-80H160Zm120-320h400v-160H280v160Zm-80 240h560v-160H200v160Zm80-240h400-400Zm-80 240h560-560Zm560-240H200h560Z"/></svg>', // cake
  };
  const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
  const LEAF = '<span class="leaf"></span>';

  /* ---------- datos */
  const MENU = window.MENU || [];
  const ITEMS = {};
  MENU.forEach((c, ci) => c.groups.forEach((g, gi) => g.items.forEach((it, ii) => {
    const id = `${ci}-${gi}-${ii}`;
    ITEMS[id] = Object.assign(it, { id, cat: c.id, catName: c.name, grp: g.name, grpTitle: g.title || g.name });
  })));

  /* ---------- pintar */
  const list = $('#list');
  const tabs = $('#tabs');
  const empty = $('#empty');
  const top = $('#top');
  let query = '';
  let vegOnly = false;

  tabs.innerHTML = MENU.map((c) => {
    const t = THEME[c.id] || THEME.aperitivos;
    return `<button class="tab" data-cat="${c.id}" style="--c:${t.c};--c2:${t.c2}">${ICON[c.id] || ''}<span>${c.name}</span></button>`;
  }).join('');

  const card = (it, k) => `
    <article class="card reveal" style="--d:${Math.min(k, 4) * 45}ms" data-id="${it.id}" tabindex="0" role="button" aria-label="${it.n}${it.p != null ? ', ' + euro(it.p) : ''}">
      <div class="ph"><img src="${photo(it)}" alt="" loading="lazy">${it.veg ? `<span class="vtag">${LEAF}${it.vegan ? 'Vegano' : 'Veggie'}</span>` : ''}</div>
      <div class="bd">
        <h4>${it.n}</h4>
        ${it.d ? `<p class="ds">${it.d}</p>` : ''}
        ${it.x ? `<p class="ex">${PLUS}<span>${it.x}</span></p>` : ''}
        ${it.opts ? `<ul class="op" aria-label="Sabores">${it.opts.map((o) => `<li>${o}</li>`).join('')}</ul>` : ''}
        <div class="ft">${it.p != null ? `<b class="pr">${euro(it.p)}</b>` : ''}<button class="add" data-add="${it.id}" aria-label="Añadir ${it.n} a tu mesa">${PLUS}</button></div>
      </div>
    </article>`;

  function render() {
    const q = norm(query.trim());
    let html = '';
    let any = false;
    MENU.forEach((c) => {
      const t = THEME[c.id] || THEME.aperitivos;
      let inner = '';
      const shown = [];
      c.groups.forEach((g) => {
        const its = g.items.filter((it) => (!vegOnly || it.veg) && (!q || norm(`${it.n} ${it.d} ${g.name} ${g.title || ''} ${(it.opts || []).join(' ')}`).includes(q)));
        if (!its.length) return;
        any = true;
        shown.push(g);
        const kind = g.kind || (g.title && g.title !== g.name ? g.name : '');
        inner += `
          <section class="grp" id="g-${c.id}-${slug(g.name)}" data-cat="${c.id}" data-grp="${g.name}">
            <header class="banner reveal">
              <img src="${photo(g.items[0])}" alt="" loading="lazy">
              <div class="banner-txt">
                ${kind || g.note ? `<p class="banner-meta">${kind ? `<span>${kind}</span>` : ''}${g.note ? `<b>${g.note}</b>` : ''}</p>` : ''}
                <h3>${g.title || g.name}</h3>
              </div>
            </header>
            <div class="cards">${its.map(card).join('')}</div>
          </section>`;
      });
      if (!inner) return;
      const index = shown.length > 1
        ? `<nav class="idx reveal" aria-label="Apartados de ${c.name}">${shown.map((g) => `<button class="idx-b" data-go="g-${c.id}-${slug(g.name)}">${g.kind ? g.title : g.name}</button>`).join('')}</nav>`
        : '';
      html += `
        <div class="cat" id="c-${c.id}" data-cat="${c.id}" style="--c:${t.c};--c2:${t.c2}">
          <div class="cat-h reveal"><span class="cat-ico">${ICON[c.id] || ''}</span><div><h2>${c.name}</h2>${c.sub ? `<p>${c.sub}</p>` : ''}</div></div>
          ${index}
          ${inner}
        </div>`;
    });
    list.innerHTML = html;
    empty.hidden = any;
    if (!any) empty.innerHTML = `No hay nada con “${query}”${vegOnly ? ' en veggie' : ''}.<small>Prueba con otro ingrediente o quita el filtro.</small>`;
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

  /* ---------- sección activa y saltos (cabecera de altura fija: no se recoge al hacer scroll) */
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
    $$('.cat', list).forEach((c) => { if (c.getBoundingClientRect().top <= y) cur = c; });
    const cats = $$('.cat', list);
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
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (b) go(document.getElementById(b.dataset.go));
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

  /* ---------- detalle del plato */
  let toastT;
  function toast(m) {
    const t = $('#toast');
    t.textContent = m;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2000);
  }
  const sheet = $('#sheet');
  const mesaEl = $('#mesa');
  let sheetItem = null;
  function openS(el) { el.classList.add('open'); el.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; }
  function closeS(el) { el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); if (!$('.sheet.open')) document.body.style.overflow = ''; }
  function openSheet(id) {
    const it = ITEMS[id];
    if (!it) return;
    sheetItem = it;
    const t = THEME[it.cat] || THEME.aperitivos;
    sheet.style.setProperty('--c', t.c);
    sheet.style.setProperty('--c2', t.c2);
    $('#shMedia').innerHTML = `<img src="${photo(it)}" alt="">`;
    $('#shGrp').textContent = `${it.catName} · ${it.grpTitle}`;
    $('#shName').textContent = it.n;
    $('#shDesc').textContent = it.d || '';
    $('#shDesc').hidden = !it.d;
    $('#shX').textContent = it.x || '';
    $('#shX').hidden = !it.x;
    $('#shOpts').innerHTML = (it.opts || []).map((o) => `<li>${o}</li>`).join('');
    $('#shOpts').hidden = !it.opts;
    $('#shPrice').textContent = euro(it.p);
    openS(sheet);
  }
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => closeS(b.closest('.sheet'))));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('.sheet.open').forEach(closeS); });
  list.addEventListener('click', (e) => {
    const a = e.target.closest('[data-add]');
    if (a) { e.stopPropagation(); add(a.dataset.add, a); return; }
    const c = e.target.closest('.card');
    if (c) openSheet(c.dataset.id);
  });
  list.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.card')) openSheet(e.target.dataset.id); });
  $('#shAdd').addEventListener('click', (e) => { if (sheetItem) { add(sheetItem.id, e.currentTarget); closeS(sheet); } });

  /* ---------- tu mesa (compartida con la web) */
  let mesa = store.get('cube_mesa', {});
  function renderMesa() {
    const ids = Object.keys(mesa).filter((id) => ITEMS[id] && mesa[id] > 0);
    const n = ids.reduce((a, id) => a + mesa[id], 0);
    $('#mesaCount').textContent = n;
    $('#mesaCount').hidden = !n;
    $('#mesaTotal').textContent = euro(ids.reduce((a, id) => a + (ITEMS[id].p || 0) * mesa[id], 0)) || '0,00 €';
    $('#mesaList').innerHTML = ids.length
      ? ids.map((id) => `<li><img src="${photo(ITEMS[id])}" alt=""><div class="mn">${ITEMS[id].n}<small>${ITEMS[id].grpTitle}</small></div><div class="qty"><button data-q="-1" data-id="${id}" aria-label="Quitar uno">−</button><b>${mesa[id]}</b><button data-q="1" data-id="${id}" aria-label="Añadir uno">+</button></div></li>`).join('')
      : '<li class="mesa-empty">Todavía no has apuntado nada. Pulsa + en cualquier plato.</li>';
    store.set('cube_mesa', mesa);
  }
  function add(id, from) {
    mesa[id] = (mesa[id] || 0) + 1;
    renderMesa();
    const it = ITEMS[id];
    const btn = $('#mesaBtn');
    btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump');
    if (!reduceMotion) {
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
    toast(`${it.n}, apuntado en tu mesa`);
  }
  $('#mesaBtn').addEventListener('click', () => { renderMesa(); openS(mesaEl); });
  $('#mesaList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    mesa[b.dataset.id] = Math.max(0, (mesa[b.dataset.id] || 0) + Number(b.dataset.q));
    if (!mesa[b.dataset.id]) delete mesa[b.dataset.id];
    renderMesa();
  });
  $('#mesaClear').addEventListener('click', () => { mesa = {}; renderMesa(); });
  addEventListener('storage', (e) => { if (e.key === 'cube_mesa') { mesa = store.get('cube_mesa', {}); renderMesa(); } });

  /* ---------- arranque: ?q=... y #categoria o #categoria|apartado */
  const params = new URLSearchParams(location.search);
  if (params.get('q')) { query = params.get('q'); $('#q').value = query; find.hidden = false; findBtn.setAttribute('aria-expanded', 'true'); updateDot(); }
  render();
  renderMesa();
  const h = decodeURIComponent(location.hash.slice(1));
  if (h) {
    const [c, g] = h.split('|');
    requestAnimationFrame(() => {
      const el = g ? document.getElementById(`g-${c}-${slug(g)}`) : document.getElementById(`c-${c}`);
      if (el) { setActive(c); go(el); }
    });
  }
})();
