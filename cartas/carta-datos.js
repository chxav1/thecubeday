/*
 * La carta de verdad: la que Quim edita en su panel (/admin → Carta, tablas de supabase/carta.sql).
 * Va después de menu.js y carta-i18n.js y antes de carta.js. Sustituye window.MENU y completa window.I18N.
 *   · Al entrar usa la última carta que vio este móvil (localStorage); si no hay, la de menu.js, que queda de respaldo.
 *   · Cada pocos segundos mira si la carta ha cambiado. Si ha cambiado, la pide y avisa con el evento 'cube:carta'.
 * En la portada los datos ya los trae boot.js (window.CUBE_SITE.carta) y no hace falta vigilar.
 */
(function () {
  'use strict';
  const CADA = 10000, GUARDADA = 'cube_carta_v1';
  const cfg = window.CUBE_CONFIG || {};
  const base = window.MENU || [];   // de aquí salen las 4 secciones (nombre, frase y nota)
  const api = window.CUBE_CARTA = { v: 0 };
  const foto = (s) => (typeof s === 'string' && /^[\w/.:%-]+$/.test(s) ? s : undefined);

  function aplica(d) {
    if (!d || !Array.isArray(d.g) || !d.g.some((g) => g.items.length)) return false;
    window.MENU = base.map((c) => Object.assign({}, c, {
      groups: d.g.filter((g) => g.cat === c.id && g.items.length).map((g) => ({
        name: g.name, title: g.title, kind: g.kind, tip: g.tip, builder: g.builder, banner: foto(g.banner),
        items: g.items.map((i) => ({
          k: i.k, n: i.n, p: i.p, d: i.d, img: foto(i.img) || 'carta/arepa-budare', pk: i.pk ? 1 : 0, veg: i.veg || i.vegan, vegan: i.vegan, out: !!i.out,
          opts: i.opts && i.opts.length ? i.opts.map((o) => Object.assign({}, o, { choices: o.choices.map((x) => Object.assign({}, x, { img: foto(x.img) })) })) : undefined
        }))
      }))
    }));
    const I = window.I18N = window.I18N || {};
    Object.keys(d.t || {}).forEach((es) => Object.keys(d.t[es]).forEach((l) => { (I[l] = I[l] || {})[es] = d.t[es][l]; }));
    api.v = d.v;
    precios();
    return true;
  }
  // precios sueltos escritos en el HTML: data-precio="clave del plato"
  function precios() {
    document.querySelectorAll('[data-precio]').forEach((el) => {
      const it = window.MENU.flatMap((c) => c.groups.flatMap((g) => g.items)).find((i) => i.k === el.dataset.precio);
      if (it && it.p != null) el.textContent = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(it.p);
    });
  }

  if (/[?&]vista=/.test(location.search)) return; // vista previa del panel: los platos los manda admin-carta.js
  if (window.CUBE_SITE !== undefined) { aplica(window.CUBE_SITE && window.CUBE_SITE.carta); return; }

  try { aplica(JSON.parse(localStorage.getItem(GUARDADA))); } catch (e) { /* sin copia guardada */ }
  if (!cfg.supabaseUrl || !cfg.supabaseKey) return;

  const pide = (ruta) => fetch(cfg.supabaseUrl + '/rest/v1/' + ruta, { headers: { apikey: cfg.supabaseKey }, cache: 'no-store' }).then((r) => { if (!r.ok) throw r.status; return r.json(); });
  let turno = 0, fallos = 0, pidiendo = false;
  async function mira() {
    clearTimeout(turno);
    if (pidiendo || document.hidden) return;
    pidiendo = true;
    try {
      const v = api.v ? (await pide('carta_version?id=eq.1&select=v'))[0].v : 0;
      if (!v || v !== api.v) {
        const d = await pide('rpc/carta_publica');
        if (aplica(d)) {
          try { localStorage.setItem(GUARDADA, JSON.stringify(d)); } catch (e) { /* sin sitio: se pedirá la próxima vez */ }
          document.dispatchEvent(new CustomEvent('cube:carta'));
        }
      }
      fallos = 0;
    } catch (e) { fallos++; }
    pidiendo = false;
    turno = setTimeout(mira, CADA * Math.min(1 + fallos * 2, 12));   // sin conexión, cada vez con más calma
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) mira(); });
  mira();
})();
