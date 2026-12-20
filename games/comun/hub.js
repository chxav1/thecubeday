/* The Cube Games · portada (saldo, juegos, historial) */
import { urlsPiezas } from '/games/ajedrez/piezas.js';
import { SpriteQuim } from '/games/ajedrez/quim.js';

const P = window.CubePuntos;
const fmt = (n) => String(Math.round(Math.abs(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
// con signo: +5.000 / −5 (signo menos tipográfico)
const conSigno = (n) => (Number(n) < 0 ? '\u2212' : '+') + fmt(n);
const reducido = matchMedia('(prefers-reduced-motion: reduce)');
const NOMBRE_JUEGO = { ajedrez: 'Ajedrez', carrera: 'Carrera de arepas' };
// 'tablas' solo para entradas antiguas del historial (ya no da puntos)
const TIPO = { victoria: 'Victoria', derrota: 'Derrota', partida: 'Partida', tablas: 'Tablas' };

// mini tablero 5x3 con un par de piezas
{
  const u = urlsPiezas();
  const piezas = { 3: 'bk', 6: 'wn', 9: 'bp', 12: 'wq' };
  const t = document.getElementById('miniTablero');
  let h = '';
  for (let i = 0; i < 15; i++) {
    const clara = (Math.floor(i / 5) + (i % 5)) % 2 === 0;
    const p = piezas[i];
    h += `<span class="${clara ? 'mc-clara' : 'mc-oscura'}">${p ? `<i style="background-image:url('${u[p]}')"></i>` : ''}</span>`;
  }
  t.innerHTML = h;
  // Quim animado (respira y parpadea), nítido con escala entera
  new SpriteQuim(document.getElementById('hubQuim'), 'hub');
}

function textoRegla(t) {
  if (typeof t.puntos === 'number') {
    return `<li${t.puntos < 0 ? ' class="resta"' : ''}><span>${t.texto}</span><b>${conSigno(t.puntos)} pts</b></li>`;
  }
  return `<li><span>${t.texto}</span></li>`;
}

function pintarReglas() {
  for (const ul of document.querySelectorAll('.juego-reglas')) {
    const r = P.REGLAS[ul.dataset.juego];
    if (!r) continue;
    ul.innerHTML = Object.values(r.tipos).map(textoRegla).join('');
  }
}

let mostrado = null;
function animarTotal(destino) {
  const nodo = document.getElementById('total');
  const desde = mostrado == null ? destino : mostrado;
  mostrado = destino;
  if (desde === destino || reducido.matches) { nodo.textContent = fmt(destino); return; }
  const t0 = performance.now();
  const dur = 700;
  const paso = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    nodo.textContent = fmt(Math.round(desde + (destino - desde) * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

function pintar() {
  animarTotal(P.total());
  let hoy = 0;
  for (const juego of Object.keys(P.REGLAS)) {
    const h = P.hoy(juego);
    hoy += h;
    const tope = P.REGLAS[juego].topeDiario;
    const caja = document.querySelector(`.progreso[data-juego="${juego}"]`);
    if (!caja) continue;
    const pct = Math.min(100, Math.round((h / tope) * 100));
    caja.querySelector('i').style.width = pct + '%';
    caja.querySelector('.progreso-texto').textContent =
      h >= tope ? `Tope de hoy conseguido (${fmt(tope)} pts). Mañana más.` : `Hoy ${fmt(h)} de ${fmt(tope)} pts`;
    caja.classList.toggle('lleno', h >= tope);
  }
  document.getElementById('hoyTotal').textContent = hoy ? `+${fmt(hoy)} hoy` : 'Hoy todavía no has jugado';

  const hist = P.historial().slice(0, 5);
  const sec = document.getElementById('historial');
  sec.hidden = !hist.length;
  document.getElementById('listaHistorial').innerHTML = hist
    .map((e) => {
      const d = new Date(e.t);
      const cuando = d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
      return `<li${e.puntos < 0 ? ' class="resta"' : ''}><span class="h-juego">${NOMBRE_JUEGO[e.juego] || e.juego}<small>${TIPO[e.tipo] || e.tipo} · ${cuando}</small></span><b>${conSigno(e.puntos)}</b></li>`;
    })
    .join('');
}

if (P) {
  pintarReglas();
  pintar();
  P.onChange(pintar);
  // al volver de un juego con el botón atrás (bfcache)
  addEventListener('pageshow', (e) => { if (e.persisted) pintar(); });
}

// Chigüi corriendo en la tarjeta de la carrera (si la hoja no carga, no pasa nada)
{
  const cv = document.querySelector('.chigui');
  if (cv) {
    Promise.all([
      fetch('/games/carrera/sprites/chiguire.json').then((r) => r.json()),
      new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = '/games/carrera/sprites/chiguire.png'; }),
    ]).then(([j, img]) => {
      const fr = Object.keys(j.frames).filter((k) => k.startsWith('run_e_')).sort().map((k) => j.frames[k]);
      if (!fr.length) return;
      const g = cv.getContext('2d');
      const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let n = 0, t0 = 0;
      const pinta = (t) => {
        const f = fr[n % fr.length];
        if (t - t0 >= (f.duration || 80)) { t0 = t; n++; }
        g.clearRect(0, 0, 64, 64);
        const q = fr[n % fr.length].frame;
        g.drawImage(img, q.x, q.y, q.w, q.h, 0, 0, 64, 64);
        if (!quieto) requestAnimationFrame(pinta);
      };
      pinta(0); // primer fotograma ya, aunque la pestaña esté en segundo plano
    }).catch(() => cv.remove());
  }
}
