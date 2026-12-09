/* The Cube — carta (página propia, scroll nativo) */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const REPO = 'Tux3er-Isma/TheCubeDay', CDN = 'https://cdn.jsdelivr.net/gh/' + REPO + '@main/';
const IMG = {
  'reina': ['src/assets/Main/Img1.png', 700], 'salchi-bomba': ['src/assets/Main/Img2.png', 700], 'bravas-a': ['src/assets/Main/Img4.png', 700],
  'd-banofee': ['src/assets/Restaurants/r-2/dishes/img-4.jpeg', 700], 'd-bomba': ['src/assets/Restaurants/r-3/dishes/img-4.jpeg', 700],
  'd-bravas-bacon': ['src/assets/Restaurants/r-3/dishes/img-2.jpeg', 700], 'd-carne': ['src/assets/Restaurants/r-1/dishes/img-1.png', 700],
  'd-carnivora': ['src/assets/Restaurants/r-2/dishes/img-3.jpeg', 700], 'd-maracuyito': ['src/assets/Restaurants/r-2/dishes/img-1.jpeg', 700],
  'd-pabellon': ['src/assets/Restaurants/r-1/dishes/img-4.png', 700], 'd-platano': ['src/assets/Restaurants/r-3/dishes/img-3.jpeg', 700],
  'd-teq2': ['src/assets/Restaurants/r-1/dishes/img-2.png', 700], 'd-teq3': ['src/assets/Restaurants/r-1/dishes/img-3.png', 700],
  'd-beer': ['src/assets/Restaurants/r-3/dishes/img-1.jpeg', 700],
  'st-day': ['src/assets/Restaurants/r-1/sticker-1.png', 300], 'leaf-1': ['src/assets/Restaurants/Map/r-1/leafs-1.png', 900], 'leaf-2': ['src/assets/Restaurants/Map/r-1/leafs-2.png', 900]
};
const fallback = {};
const asset = p => { const k = p.replace(/^img\//, '').replace(/\.webp$/, ''), e = IMG[k]; if (!e) return p; const u = 'https://wsrv.nl/?url=' + encodeURIComponent('raw.githubusercontent.com/' + REPO + '/main/' + e[0]) + '&w=' + e[1] * 2 + '&we&output=webp&q=80'; fallback[u] = CDN + e[0]; return u; };
document.addEventListener('error', e => { const el = e.target; if (el && el.tagName === 'IMG' && fallback[el.src]) el.src = fallback[el.src]; }, true);
$$('[data-a]').forEach(el => { el.src = asset(el.getAttribute('data-a')); });
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const euro = p => p == null ? 'Consultar' : p.toFixed(2).replace('.', ',') + ' €';
const euroS = p => p == null ? 'Consultar' : (p % 1 ? p.toFixed(2).replace('.', ',') : p.toFixed(0)) + ' €';
const S = '#603b2a';
const st = `stroke="${S}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const G = {
  arepa: `<ellipse cx="100" cy="132" rx="70" ry="28" fill="#f0bd6e" ${st}/>
    <path d="M36 118c14-16 26-4 36-12s22-10 30 0 22-8 32 0 20-6 30 8" fill="none" stroke="#3a8d3f" stroke-width="12" stroke-linecap="round"/>
    <path d="M44 120c10 6 22 2 30 6m16-2c12 4 20 0 30 4m14-4c8 2 16 0 22 4" fill="none" stroke="#fff6d6" stroke-width="6" stroke-linecap="round"/>
    <circle cx="66" cy="110" r="7" fill="#e21b1b"/><circle cx="120" cy="106" r="7" fill="#e21b1b"/><circle cx="148" cy="114" r="6" fill="#e21b1b"/>
    <g transform="rotate(-7 100 86)"><ellipse cx="100" cy="86" rx="70" ry="30" fill="#f6cf88" ${st}/>
    <g fill="#a0622d"><circle cx="70" cy="80" r="4"/><circle cx="96" cy="72" r="4"/><circle cx="124" cy="80" r="4"/><circle cx="110" cy="94" r="4"/><circle cx="82" cy="94" r="3"/></g></g>`,
  empanada: `<path d="M26 136C34 56 166 56 174 136Z" fill="#f2a936" ${st}/>
    <g fill="#e08a1e" stroke="${S}" stroke-width="3">${[40,58,76,94,112,130,148,164].map(x=>`<circle cx="${x}" cy="136" r="8"/>`).join('')}</g>
    <path d="M70 92c8-6 16-6 22 0m14-4c8-4 16-2 20 4" fill="none" stroke="#c97412" stroke-width="5" stroke-linecap="round"/>`,
  papas: `<g ${st} fill="#ffd23f">
    <rect x="60" y="40" width="16" height="80" rx="4" transform="rotate(-10 68 80)"/><rect x="84" y="30" width="16" height="90" rx="4"/>
    <rect x="106" y="36" width="16" height="84" rx="4" transform="rotate(8 114 78)"/><rect x="124" y="46" width="16" height="74" rx="4" transform="rotate(16 132 83)"/></g>
    <path d="M52 96h96l-12 80H64Z" fill="#e21b1b" ${st}/><path d="M60 118h80" stroke="#fff" stroke-width="8"/>
    <circle cx="100" cy="146" r="13" fill="#ffd23f" ${st}/>`,
  nachos: `<g ${st}><path d="M40 150 70 70l40 70Z" fill="#ffc83d"/><path d="M84 150l36-90 36 88Z" fill="#ffb21f"/><path d="M60 160l50-60 34 64Z" fill="#ffd45e"/></g>
    <path d="M64 120c10 8 18-6 28 4s20-4 30 6 18-2 24 6" fill="none" stroke="#ff9500" stroke-width="10" stroke-linecap="round"/>
    <circle cx="100" cy="100" r="8" fill="#3a8d3f"/><circle cx="132" cy="112" r="6" fill="#e21b1b"/>`,
  ensalada: `<g fill="#46a957" ${st}><circle cx="72" cy="92" r="22"/><circle cx="104" cy="80" r="24"/><circle cx="134" cy="94" r="20"/></g>
    <circle cx="90" cy="100" r="10" fill="#e21b1b" ${st}/><circle cx="122" cy="104" r="9" fill="#ffd23f" ${st}/>
    <path d="M30 104h140a70 64 0 0 1-140 0Z" fill="#fff" ${st}/><path d="M50 128h100" stroke="#ff9500" stroke-width="6" stroke-linecap="round"/>`,
  sopa: `<path d="M74 66c-8-12 8-18 0-30m26 30c-8-12 8-18 0-30m26 30c-8-12 8-18 0-30" fill="none" ${st}/>
    <path d="M28 96h144a72 66 0 0 1-144 0Z" fill="#ff9500" ${st}/><ellipse cx="100" cy="96" rx="72" ry="14" fill="#ffc062" ${st}/>
    <circle cx="80" cy="96" r="5" fill="#46a957"/><circle cx="112" cy="94" r="5" fill="#e21b1b"/><circle cx="130" cy="98" r="4" fill="#46a957"/>`,
  platano: `<g ${st}>${[[62,80],[110,70],[146,96],[78,128],[124,130]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="30" ry="22" fill="#f4b400"/><ellipse cx="${x}" cy="${y}" rx="18" ry="12" fill="#ffd96a" stroke="none"/>`).join('')}</g>
    <path d="M52 110c20 8 40-6 60 4s40-2 56 8" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`,
  patacon: `<path d="M30 112c0-30 30-48 70-48s70 18 70 48-30 46-70 46-70-16-70-46Z" fill="#f2b84b" ${st}/>
    <path d="M58 104c10-14 30-16 40-6s30 6 44 0" fill="none" stroke="#3a8d3f" stroke-width="14" stroke-linecap="round"/>
    <path d="M52 122l12-8 12 8 12-8 12 8 12-8 12 8 12-8 12 8" fill="none" stroke="#e21b1b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M60 136h80" stroke="#fff6d6" stroke-width="6" stroke-linecap="round"/>`,
  tequeno: `<g ${st}>${[[50,-18],[86,-6],[122,8]].map(([y,r],i)=>`<g transform="rotate(${r} 100 ${y+40})"><rect x="40" y="${y+24}" width="120" height="30" rx="15" fill="#f2b250"/>
    <path d="M70 ${y+24}l-10 30M96 ${y+24}l-10 30M122 ${y+24}l-10 30" stroke="#c9802a" stroke-width="4"/><ellipse cx="160" cy="${y+39}" rx="8" ry="13" fill="#fff6d6"/></g>`).join('')}</g>`,
  crep: `<path d="M34 150h132L100 44Z" fill="#f7d79a" ${st}/><path d="M66 110l14 10 12-12 14 12 12-10 14 12" fill="none" stroke="#5b2b14" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="#fff3b0" ${st}><circle cx="82" cy="140" r="11"/><circle cx="108" cy="136" r="11"/><circle cx="132" cy="142" r="10"/></g>`,
  cerveza: `<path d="M140 80h16a16 16 0 0 1 16 16v26a16 16 0 0 1-16 16h-16" fill="none" ${st} stroke-width="10"/>
    <rect x="48" y="66" width="96" height="104" rx="12" fill="#ffb300" ${st}/>
    <path d="M70 90v60M96 90v60M122 90v60" stroke="#ffd45e" stroke-width="7" stroke-linecap="round"/>
    <g fill="#fff" ${st}><circle cx="62" cy="62" r="16"/><circle cx="88" cy="54" r="18"/><circle cx="116" cy="56" r="17"/><circle cx="136" cy="64" r="14"/></g>`,
  copa: `<path d="M128 40l14 48" ${st}/><path d="M104 44a40 22 0 0 1 64-8Z" fill="#e21b1b" ${st}/>
    <path d="M44 72h112l-56 58Z" fill="#ff7a3d" ${st}/><path d="M100 130v34m-30 6h60" fill="none" ${st}/>
    <circle cx="152" cy="74" r="16" fill="#9be15d" ${st}/><path d="M152 62v24M140 74h24" stroke="${S}" stroke-width="3"/>`,
  vino: `<path d="M64 46h72c4 46-12 74-36 74S60 92 64 46Z" fill="#fff" ${st}/><path d="M64 74h72c-4 28-16 46-36 46S66 102 64 74Z" fill="#8b1a2b"/>
    <path d="M64 46h72c4 46-12 74-36 74S60 92 64 46Z" fill="none" ${st}/><path d="M100 120v40m-28 8h56" fill="none" ${st}/>`,
  zumo: `<path d="M110 30l-6 70" ${st} stroke-width="8"/><path d="M110 30l-6 70" stroke="#e21b1b" stroke-width="3" stroke-dasharray="8 8"/>
    <path d="M58 64h84l-10 108H68Z" fill="#ff9500" ${st}/><path d="M62 86h76" stroke="#ffc062" stroke-width="6"/>
    <circle cx="142" cy="66" r="22" fill="#ffd23f" ${st}/><path d="M142 48v36M126 66h32M130 54l24 24M154 54l-24 24" stroke="#e8a400" stroke-width="3"/>`
};
function fillings(txt) {
  const t = (txt || '').toLowerCase(), L = [];
  const has = r => r.test(t);
  if (has(/lechuga|ensalada|repollo|heura/)) L.push(`<path d="M34 120c14-14 26-2 36-10s22-8 30 0 22-8 32 0 20-4 34 8" fill="none" stroke="#4caf50" stroke-width="12" stroke-linecap="round"/>`);
  if (has(/carne|mechad|bolo/)) L.push(`<path d="M42 116c8-8 16 4 24-4s16 4 24-2 16 6 24-2 16 4 24-2 10 4 16 2" fill="none" stroke="#7a3b1e" stroke-width="13" stroke-linecap="round"/>`);
  if (has(/pollo|reina/)) L.push(`<path d="M44 114c8-6 14 4 22-2s14 4 22-2 14 4 22-2 14 4 22-2 10 4 14 2" fill="none" stroke="#e8b86a" stroke-width="13" stroke-linecap="round"/>`);
  if (has(/atún|atun|salm/)) L.push(`<path d="M44 114c10-8 22 4 34-2s22 4 34-2 20 6 26 2" fill="none" stroke="#f28c74" stroke-width="12" stroke-linecap="round"/>`);
  if (has(/bacon|jamón|jamon|serrano/)) L.push(`<path d="M48 108c10 8 20-8 30 0s20-8 30 0 20-8 30 0" fill="none" stroke="#d9534f" stroke-width="8" stroke-linecap="round"/>`);
  if (has(/aguacate|guacamole|guasaca/)) L.push(`<g fill="#8bc34a" stroke="${S}" stroke-width="3"><ellipse cx="62" cy="110" rx="13" ry="8"/><ellipse cx="98" cy="106" rx="13" ry="8"/><ellipse cx="136" cy="110" rx="13" ry="8"/></g>`);
  if (has(/plátano|platano/)) L.push(`<g fill="#f4b400" stroke="${S}" stroke-width="3"><ellipse cx="78" cy="108" rx="15" ry="9"/><ellipse cx="120" cy="106" rx="15" ry="9"/></g>`);
  if (has(/caraotas|judías|judias/)) L.push(`<g fill="#2b2b2b">${[56,70,84,112,126,142].map((x,i)=>`<ellipse cx="${x}" cy="${112 + (i%2)*4}" rx="5" ry="4"/>`).join('')}</g>`);
  if (has(/huevo/)) L.push(`<ellipse cx="100" cy="104" rx="26" ry="11" fill="#fff" stroke="${S}" stroke-width="3"/><circle cx="104" cy="103" r="7" fill="#ffb300"/>`);
  if (has(/tomate|brava|sriracha|ají|aji/)) L.push(`<g fill="#e21b1b"><circle cx="66" cy="106" r="6"/><circle cx="150" cy="110" r="6"/><circle cx="110" cy="114" r="5"/></g>`);
  if (has(/queso|parmesano|crema de queso/)) L.push(`<path d="M50 118l10-6m6 8 12-8m8 8 12-8m8 8 12-8m8 8 12-8" stroke="#fff3b0" stroke-width="5" stroke-linecap="round"/>`);
  if (!L.length) L.push(`<path d="M36 118c14-16 26-4 36-12s22-10 30 0 22-8 32 0 20-6 30 8" fill="none" stroke="#3a8d3f" stroke-width="12" stroke-linecap="round"/>`);
  return L.slice(0, 5).join('');
}
function arepaFor(it) {
  return `<ellipse cx="100" cy="132" rx="70" ry="28" fill="#f0bd6e" ${st}/>${fillings(it.d + ' ' + it.n)}
    <g transform="translate(0 -18) rotate(-10 100 84)"><ellipse cx="100" cy="82" rx="70" ry="30" fill="#f6cf88" ${st}/>
    <g fill="#a0622d"><circle cx="70" cy="76" r="4"/><circle cx="96" cy="68" r="4"/><circle cx="124" cy="76" r="4"/><circle cx="110" cy="90" r="4"/><circle cx="82" cy="90" r="3"/></g></g>`;
}
function pataconFor(it) {
  return `<path d="M28 124c0-26 30-42 72-42s72 16 72 42-30 40-72 40-72-14-72-40Z" fill="#f2b84b" ${st}/>
    <path d="M44 128c10 10 30 16 56 16s46-6 56-16" fill="none" stroke="#d99a2b" stroke-width="5" stroke-linecap="round"/>
    <g transform="translate(0 4)">${fillings(it.d + ' ' + it.n)}</g>`;
}
const BG = { arepas: '#e5c6a5', aperitivos: '#ffd3ac', postres: '#f6d3c4', bebidas: '#ffc85a' };
function glyphSVG(type, cat, it) {
  const bg = BG[cat] || '#ffd3ac';
  const dots = `<pattern id="p${type}${cat}" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.6" fill="rgba(96,59,42,.16)"/></pattern>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice"><defs>${dots}</defs><rect width="200" height="200" fill="${bg}"/><rect width="200" height="200" fill="url(#p${type}${cat})"/><g transform="translate(14 10) scale(.86)">${it && type === 'arepa' ? arepaFor(it) : it && type === 'patacon' ? pataconFor(it) : (G[type] || G.arepa)}</g></svg>`;
}
const ingredients = d => (d || '').replace(/\(.*?\)/g, '').replace(/[.!¡¿?]/g, ',').split(/,|\+| y | con /i).map(s => s.trim()).filter(s => s.length > 2 && s.length < 32 && !/^(un|una|el|la|para|si|recomendado)\b/i.test(s)).slice(0, 8);

/* ---------- datos */
const MENU = window.MENU || [];
const ITEMS = {};
MENU.forEach((c, ci) => c.groups.forEach((g, gi) => g.items.forEach((it, ii) => { const id = `${ci}-${gi}-${ii}`; ITEMS[id] = Object.assign(it, { id, cat: c.id, catName: c.name, grp: g.name }); })));
const imgOf = it => it.img ? asset(`img/${it.img}.webp`) : null;
const media = (it, eager) => it.img ? `<img src="${imgOf(it)}" alt="" loading="${eager ? 'eager' : 'lazy'}">` : glyphSVG(it.g, it.cat, it);
const thumb = (cat, g) => { const it = (g ? g.items : cat.groups.flatMap(x => x.items)).find(i => i.img) || (g || cat.groups[0]).items[0]; return media(it, true); };
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ---------- pintar */
const list = $('#list'), tabs = $('#tabs'), chips = $('#chips'), empty = $('#empty'), top = $('#top');
let query = '', vegOnly = false, curCat = null, curGrp = null;
tabs.innerHTML = MENU.map(c => `<button class="tab" data-cat="${c.id}"><span class="ti">${thumb(c)}</span><span>${c.name}</span></button>`).join('');
function render() {
  const q = norm(query.trim()); let html = '', any = false;
  MENU.forEach(c => {
    let inner = '';
    c.groups.forEach(g => {
      const its = g.items.filter(it => (!vegOnly || it.veg) && (!q || norm(it.n + ' ' + it.d + ' ' + g.name).includes(q)));
      if (!its.length) return; any = true;
      inner += `<section class="grp" id="g-${c.id}-${slug(g.name)}" data-cat="${c.id}" data-grp="${g.name}">
        ${c.groups.length > 1 || g.name !== c.name ? `<div class="grp-h"><h3>${g.name}</h3><small>${its.length}</small></div>` : ''}
        <div class="grid">${its.map((it, k) => `<article class="card" data-id="${it.id}" style="transition-delay:${Math.min(k % 6, 5) * 40}ms" tabindex="0" role="button" aria-label="${it.n}, ${euro(it.p)}">
          <div class="media">${media(it)}<span class="price">${euroS(it.p)}</span>${it.veg ? `<span class="vtag"><span class="leaf"></span>${it.vegan ? 'Vegano' : 'Veggie'}</span>` : ''}</div>
          <div class="body"><h4>${it.n}</h4>${it.d ? `<p>${it.d}</p>` : ''}</div>
          <button class="add" data-add="${it.id}" aria-label="Añadir ${it.n} a tu mesa">+</button></article>`).join('')}</div></section>`;
    });
    if (inner) html += `<div class="cat" id="c-${c.id}" data-cat="${c.id}"><div class="cat-h"><h2>${c.name.split(' ').map((w, i, a) => i === a.length - 1 ? `<em>${w}</em>` : w).join(' ')}</h2></div>${inner}</div>`;
  });
  list.innerHTML = html;
  empty.hidden = any;
  if (!any) empty.innerHTML = `Nada con “${query}”${vegOnly ? ' en veggie' : ''}.<small>Prueba con otro ingrediente o quita el filtro.</small>`;
  observeCards(); observeGroups(); setOffset();
  const first = $('.grp'); setActive(first ? first.dataset.cat : null, first ? first.dataset.grp : null, true);
}
function renderChips(catId) {
  const c = MENU.find(x => x.id === catId);
  const gs = c ? c.groups.filter(g => document.getElementById(`g-${c.id}-${slug(g.name)}`)) : [];
  chips.innerHTML = gs.length > 1 ? gs.map(g => `<button class="chip" data-grp="${g.name}" data-cat="${c.id}"><span class="ci">${thumb(c, g)}</span>${g.name}<small>${g.items.length}</small></button>`).join('') : '';
}
function setActive(catId, grp, force) {
  if (catId !== curCat || force) { curCat = catId; $$('.tab', tabs).forEach(t => t.classList.toggle('on', t.dataset.cat === catId)); renderChips(catId); setOffset(); }
  if (grp !== curGrp || force) { curGrp = grp; $$('.chip', chips).forEach(ch => { const on = ch.dataset.grp === grp; ch.classList.toggle('on', on); if (on) ch.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }); }
}
function setOffset() { document.documentElement.style.setProperty('--off', (top.offsetHeight + 8) + 'px'); }

/* ---------- scroll */
let cardIO, grpIO;
function observeCards() {
  if (cardIO) cardIO.disconnect();
  cardIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); cardIO.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
  $$('.card', list).forEach(c => cardIO.observe(c));
}
let lock = 0;
function observeGroups() {
  if (grpIO) grpIO.disconnect();
  grpIO = new IntersectionObserver(() => {
    if (Date.now() < lock) return;
    const y = top.offsetHeight + 20; let cur = null;
    $$('.grp', list).forEach(g => { if (g.getBoundingClientRect().top <= y + 40) cur = g; });
    cur = cur || $('.grp', list); if (cur) setActive(cur.dataset.cat, cur.dataset.grp);
  }, { rootMargin: `-${top.offsetHeight}px 0px -55% 0px`, threshold: [0, 1] });
  $$('.grp', list).forEach(g => grpIO.observe(g));
}
function go(el) { if (!el) return; lock = Date.now() + 900; window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - top.offsetHeight - 6, behavior: 'smooth' }); }
tabs.addEventListener('click', e => { const t = e.target.closest('.tab'); if (!t) return; const sec = $(`#c-${t.dataset.cat}`); setActive(t.dataset.cat, sec && $('.grp', sec) ? $('.grp', sec).dataset.grp : null); go(sec); });
chips.addEventListener('click', e => { const ch = e.target.closest('.chip'); if (!ch) return; setActive(ch.dataset.cat, ch.dataset.grp); go(document.getElementById(`g-${ch.dataset.cat}-${slug(ch.dataset.grp)}`)); });
let lastY = 0;
addEventListener('scroll', () => {
  const y = scrollY; top.classList.toggle('scrolled', y > 10);
  const compact = y > 140 && y > lastY; if (compact !== top.classList.contains('compact')) { top.classList.toggle('compact', compact); setTimeout(setOffset, 380); }
  lastY = y;
}, { passive: true });
addEventListener('resize', setOffset);

/* ---------- filtros */
let qT; $('#q').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { query = e.target.value; render(); }, 160); });
$('#veg').addEventListener('click', e => { vegOnly = !vegOnly; e.currentTarget.setAttribute('aria-pressed', vegOnly); render(); });

/* ---------- detalle */
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2000); }
const sheet = $('#sheet'), mesaEl = $('#mesa'); let sheetItem = null;
function openS(el) { el.classList.add('open'); el.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; }
function closeS(el) { el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); if (!$('.sheet.open')) document.body.style.overflow = ''; }
function openSheet(id) {
  const it = ITEMS[id]; if (!it) return; sheetItem = it;
  $('#shMedia').innerHTML = media(it, true);
  $('#shGrp').textContent = it.grp === it.catName ? it.catName : `${it.catName} · ${it.grp}`;
  $('#shName').textContent = it.n;
  $('#shDesc').textContent = it.d || (it.cat === 'bebidas' ? 'Pregunta por las opciones del día.' : 'Pregunta al equipo por los detalles de este plato.');
  $('#shIng').innerHTML = ingredients(it.d).map(s => `<li>${s.charAt(0).toUpperCase() + s.slice(1)}</li>`).join('') + (it.veg ? `<li style="background:#2f6b3a;color:#fbeee0;border:0">${it.vegan ? 'Vegano' : 'Veggie'}</li>` : '');
  $('#shPrice').textContent = euro(it.p);
  openS(sheet);
}
$$('[data-close]').forEach(b => b.addEventListener('click', () => closeS(b.closest('.sheet'))));
addEventListener('keydown', e => { if (e.key === 'Escape') $$('.sheet.open').forEach(closeS); });
list.addEventListener('click', e => { const a = e.target.closest('[data-add]'); if (a) { e.stopPropagation(); add(a.dataset.add, a); return; } const c = e.target.closest('.card'); if (c) openSheet(c.dataset.id); });
list.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.card')) openSheet(e.target.dataset.id); });
$('#shAdd').addEventListener('click', e => { if (sheetItem) { add(sheetItem.id, e.currentTarget); closeS(sheet); } });

/* ---------- tu mesa (compartida con la web) */
let mesa = store.get('cube_mesa', {});
function renderMesa() {
  const ids = Object.keys(mesa).filter(id => ITEMS[id] && mesa[id] > 0);
  const n = ids.reduce((a, id) => a + mesa[id], 0); $('#mesaCount').textContent = n; $('#mesaCount').hidden = !n;
  $('#mesaTotal').textContent = euro(ids.reduce((a, id) => a + (ITEMS[id].p || 0) * mesa[id], 0));
  $('#mesaList').innerHTML = ids.length ? ids.map(id => `<li><div class="mn">${ITEMS[id].n}<small>${ITEMS[id].grp}</small></div><div class="qty"><button data-q="-1" data-id="${id}" aria-label="Quitar uno">−</button><b>${mesa[id]}</b><button data-q="1" data-id="${id}" aria-label="Añadir uno">+</button></div></li>`).join('') : '<li>Todavía nada. Pulsa + en lo que te apetezca.</li>';
  store.set('cube_mesa', mesa);
}
function add(id, from) {
  mesa[id] = (mesa[id] || 0) + 1; renderMesa();
  const it = ITEMS[id], btn = $('#mesaBtn'), r1 = from.getBoundingClientRect(), r2 = btn.getBoundingClientRect();
  const f = document.createElement('div'); f.className = 'fly'; f.innerHTML = it.img ? `<img src="${imgOf(it)}" alt="">` : '';
  f.style.left = r1.left + r1.width / 2 - 21 + 'px'; f.style.top = r1.top + r1.height / 2 - 21 + 'px'; document.body.appendChild(f);
  const dx = r2.left + r2.width / 2 - (r1.left + r1.width / 2), dy = r2.top + r2.height / 2 - (r1.top + r1.height / 2);
  f.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx * .5}px,${dy - 80}px) scale(1.1)`, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(.3)` }], { duration: 700, easing: 'cubic-bezier(.5,0,.5,1)' }).onfinish = () => { f.remove(); btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump'); };
  toast(`${it.n} — añadido a tu mesa`);
}
$('#mesaBtn').addEventListener('click', () => { renderMesa(); openS(mesaEl); });
$('#mesaList').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; mesa[b.dataset.id] = Math.max(0, (mesa[b.dataset.id] || 0) + +b.dataset.q); if (!mesa[b.dataset.id]) delete mesa[b.dataset.id]; renderMesa(); });
$('#mesaClear').addEventListener('click', () => { mesa = {}; renderMesa(); });
addEventListener('storage', e => { if (e.key === 'cube_mesa') { mesa = store.get('cube_mesa', {}); renderMesa(); } });

/* ---------- arranque: ?q=... y #categoria|apartado */
const params = new URLSearchParams(location.search);
if (params.get('q')) { query = params.get('q'); $('#q').value = query; }
render(); renderMesa();
const h = decodeURIComponent(location.hash.slice(1));
if (h) { const [c, g] = h.split('|'); requestAnimationFrame(() => { const el = g ? document.getElementById(`g-${c}-${slug(g)}`) : document.getElementById(`c-${c}`); if (el) { setActive(c, g || null); window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - top.offsetHeight - 6 }); } }); }
})();
