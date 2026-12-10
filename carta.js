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
    aperitivos: { c: '#ff8a00', c2: '#e2431b' },
    arepas: { c: '#e8262b', c2: '#8e0f1f' },
    postres: { c: '#ff4f8b', c2: '#a8124f' },
  };
  const ICON = {
    aperitivos: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 25 12 7l5 18M14 25l6-14 5 14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M5 25h22" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    arepas: '<svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="20" rx="11" ry="5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M5.5 18c3-2 5 0 7-1.5s5-1.5 7 0 4-1 7 1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="16" cy="12" rx="11" ry="5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
    postres: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="6" y="9" width="20" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M6 15h20M6 20h20M12 9v16M20 9v16" stroke="currentColor" stroke-width="2"/></svg>',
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
    <article class="card reveal" style="--d:${Math.min(k, 6) * 70}ms" data-id="${it.id}" tabindex="0" role="button" aria-label="${it.n}${it.p != null ? ', ' + euro(it.p) : ''}">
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
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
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
