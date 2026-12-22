/* The Cube Games · portada: juegos, puesto de premios, tickets e historial */
import { urlsPiezas } from '/games/ajedrez/piezas.js';
import { SpriteQuim } from '/games/ajedrez/quim.js';

const P = window.CubePuntos;
const fmt = (n) => String(Math.round(Math.abs(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
// con signo: +5.000 / −5 (signo menos tipográfico)
const conSigno = (n) => (Number(n) < 0 ? '\u2212' : '+') + fmt(n);
const reducido = matchMedia('(prefers-reduced-motion: reduce)');
const NOMBRE_JUEGO = { ajedrez: 'Ajedrez', carrera: 'Carrera de arepas', catatumbo: 'Catatumbo', canje: 'Canje' };
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pts = (n) => `${fmt(n)} ${Math.abs(n) === 1 ? 'punto' : 'puntos'}`;
// 'tablas' solo para entradas antiguas del historial (ya no da puntos)
const TIPO = { victoria: 'Victoria', derrota: 'Derrota', partida: 'Partida', tablas: 'Tablas' };

// la mesa de ajedrez del cartel: tablero tumbado y piezas de pie
{
  const u = urlsPiezas(), COL = 6, FIL = 5;
  const piezas = { 1: 'br', 3: 'bk', 8: 'bp', 10: 'bn', 13: 'wn', 16: 'bp', 21: 'wp', 25: 'wq', 28: 'wk' };
  let h = '';
  for (let i = 0; i < COL * FIL; i++) {
    const clara = (Math.floor(i / COL) + (i % COL)) % 2 === 0, p = piezas[i];
    h += `<span class="${clara ? 'mc-clara' : 'mc-oscura'}">${p ? `<i style="background-image:url('${u[p]}')"></i>` : ''}</span>`;
  }
  $('miniTablero').innerHTML = h;
  $('icoAjedrez').style.backgroundImage = `url('${u.wn}')`;
  // Quim animado (respira y parpadea), nítido con escala entera
  new SpriteQuim(document.getElementById('hubQuim'), 'hub');
}

const quim = new SpriteQuim($('puestoQuim'), 'puesto');

// ---------------------------------------------------------------- premios que giran (hoja de SpriteKiln)
const girando = new Set();
let hoja = null;
const vista = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) girando.add(e.target); else girando.delete(e.target); if (hoja) dibuja(e.target, paso); }), { rootMargin: '40px' });
let paso = 0;
function dibuja(cv, n) {
  const a = hoja && (hoja.j[cv.dataset.gira] || hoja.j.regalo);
  if (!a) return;
  if (a.b == null) a.b = Math.max(...a.f.map((q) => q[5] + q[3])); // lo más bajo del dibujo se apoya en el borde de abajo
  const [x, y, w, h, dx, dy] = a.f[(n + (cv._n || 0)) % a.f.length], g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  g.drawImage(hoja.i, x, y, w, h, cv.width / 2 + dx, cv.height - (cv.width > 60 ? 3 : 7) - a.b + dy, w, h);
}
function gira(cv, dibujo, desfase = 0) {
  if (dibujo) cv.dataset.gira = dibujo;
  cv._n = desfase;
  vista.observe(cv);
  dibuja(cv, paso);
}
Promise.all([
  fetch('/games/comun/premios/premios.json?v=1').then((r) => r.json()),
  new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = '/games/comun/premios/premios.webp?v=1'; }),
]).then(([j, i]) => {
  hoja = { j, i };
  document.querySelectorAll('canvas[data-gira]').forEach((c) => dibuja(c, 0));
  if (!reducido.matches) setInterval(() => { if (document.hidden) return; paso++; girando.forEach((c) => (c.isConnected ? dibuja(c, paso) : girando.delete(c))); }, 95);
}).catch(() => { /* sin dibujos: quedan los nombres */ });
document.querySelectorAll('canvas[data-gira]').forEach((c) => gira(c));

// ---------------------------------------------------------------- vídeos de los juegos: solo se cargan y mueven a la vista
{
  const ahorra = reducido.matches || (navigator.connection && navigator.connection.saveData);
  const ver = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting }) => {
    if (isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => { /* sin batería: se queda la foto */ }); } else if (v.src) v.pause();
  }), { threshold: 0.25 });
  if (!ahorra) document.querySelectorAll('video[data-src]').forEach((v) => ver.observe(v));
}

// ---------------------------------------------------------------- pasar carteles: el del centro manda (color de la página e iconos de abajo)
{
  const pista = $('juegos'), carteles = [...pista.querySelectorAll('.juego')], botones = [...document.querySelectorAll('.elige button')];
  const quien = () => { const c = pista.scrollLeft + pista.clientWidth / 2; return carteles.reduce((a, b) => (Math.abs(b.offsetLeft + b.offsetWidth / 2 - c) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - c) ? b : a)); };
  const marca = (el) => {
    if (document.body.dataset.juego === el.dataset.cartel) return;
    document.body.dataset.juego = el.dataset.cartel;
    carteles.forEach((c) => c.classList.toggle('activo', c === el));
    botones.forEach((b) => { if (b.dataset.ir === el.dataset.cartel) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    try { sessionStorage.setItem('cartel', el.dataset.cartel); } catch (e) { /* nada */ }
  };
  const lleva = (el, suave) => pista.scrollTo({ left: el.offsetLeft - (pista.clientWidth - el.offsetWidth) / 2, behavior: suave && !reducido.matches ? 'smooth' : 'instant' });
  const desliza = () => pista.scrollWidth > pista.clientWidth + 4;
  let pide = 0;
  pista.addEventListener('scroll', () => { if (!pide) pide = requestAnimationFrame(() => { pide = 0; if (desliza()) marca(quien()); }); }, { passive: true });
  botones.forEach((b) => b.addEventListener('click', () => lleva($('cartel-' + b.dataset.ir), true)));
  // en el ordenador caben los tres: manda el que se señala
  carteles.forEach((c) => { c.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !desliza()) marca(c); }); c.addEventListener('focus', () => { if (!desliza()) marca(c); }); });
  // al volver de un juego se queda en su cartel
  let ultimo = null; try { ultimo = sessionStorage.getItem('cartel'); } catch (e) { /* nada */ }
  const el = ultimo && $('cartel-' + ultimo);
  if (el) { if (desliza()) lleva(el); marca(el); }
}

// ---------------------------------------------------------------- puntos
let mostrado = null;
function animarTotal(destino) {
  const nodo = $('total'), desde = mostrado == null ? destino : mostrado;
  mostrado = destino;
  if (desde === destino || reducido.matches) { nodo.textContent = fmt(destino); return; }
  const t0 = performance.now();
  const sube = (t) => {
    const k = Math.min(1, (t - t0) / 700);
    nodo.textContent = fmt(Math.round(desde + (destino - desde) * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(sube);
  };
  requestAnimationFrame(sube);
}

// hasta que la base de datos diga otra cosa, se enseña la lista de siempre
const LISTA = [
  { id: '', nombre: 'Ración de tequeños', detalle: 'Seis tequeños con su salsa', dibujo: 'tequenos', coste: 1500, quedan: null },
  { id: '', nombre: 'Arepa a elegir', detalle: 'La que quieras de la carta', dibujo: 'arepa', coste: 3000, quedan: null },
  { id: '', nombre: 'Menú para dos', detalle: 'Dos platos y dos bebidas', dibujo: 'menu', coste: 6000, quedan: null },
];
const fecha = (t) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
let firma = '';

function pintar() {
  const e = P.estado(), total = e.total, premios = e.modo === 'servidor' ? e.premios : LISTA;
  animarTotal(total);
  document.querySelectorAll('[data-record]').forEach((c) => {
    let v = 0; try { v = Number(localStorage.getItem(c.dataset.record + '_record_v2')) || 0; } catch (err) { /* nada */ }
    c.hidden = !v; c.firstChild.textContent = c.dataset.record === 'carrera' ? `${fmt(v)} m` : fmt(v); c.lastChild.textContent = 'tu récord';
  });
  for (const juego of Object.keys(P.REGLAS)) {
    const caja = document.querySelector(`.progreso[data-juego="${juego}"]`), h = P.hoy(juego), tope = P.REGLAS[juego].topeDiario;
    if (!caja) continue;
    caja.hidden = !h;
    caja.querySelector('i').style.width = Math.min(100, Math.round((h / tope) * 100)) + '%';
    caja.querySelector('.progreso-texto').textContent = h >= tope ? 'Máximo de hoy conseguido. Mañana más.' : `Hoy ${fmt(h)} de ${fmt(tope)}`;
  }

  // el premio que toca: el más caro que ya puedes pagar o, si no llegas, el más barato
  const orden = premios.slice().sort((a, b) => a.coste - b.coste), paga = orden.filter((p) => p.coste <= total).pop(), m = paga || orden[0];
  $('meta').hidden = !m || !total;
  if (m) {
    gira($('metaDibujo'), m.dibujo, 3);
    $('metaTitulo').textContent = paga ? `Ya tienes para: ${m.nombre}` : m.nombre;
    $('metaFalta').textContent = paga ? (e.abierto ? 'Pasa por el puesto' : 'Los canjes abren pronto') : `Te faltan ${pts(m.coste - total)}`;
    $('metaBarra').style.width = Math.min(100, (total / m.coste) * 100) + '%';
  }

  // el estante solo se rehace si cambia algo (así no se cortan las animaciones)
  const f = JSON.stringify([premios, e.abierto, total]);
  if (f !== firma) {
    firma = f;
    $('estante').innerHTML = premios.map((p, i) => {
      const agotado = p.quedan === 0, llega = total >= p.coste;
      return `<li><button type="button" class="premio${agotado ? ' agotado' : ''}${llega && !agotado ? ' llega' : ''}" data-i="${i}">
        <span class="premio-luz"><canvas width="120" height="120" aria-hidden="true"></canvas></span>
        <span class="premio-balda" aria-hidden="true"></span>
        <span class="premio-nombre">${esc(p.nombre)}</span>
        <span class="premio-precio">${agotado ? 'Agotado' : fmt(p.coste)}</span>
      </button></li>`;
    }).join('');
    $('estante').querySelectorAll('canvas').forEach((c, i) => gira(c, premios[i].dibujo, i * 5));
    $('estante')._premios = premios;
  }
  $('puestoDice').textContent = !premios.length ? 'Hoy el puesto está vacío. Vuelve pronto.' : paga && e.abierto ? '¿Qué te pongo, papi?' : 'Trae puntos, llévate comida.';
  $('puestoNota').textContent = e.modo !== 'servidor' ? 'El puesto todavía no ha abierto. Los puntos de ahora son de prueba y no pasarán a los canjes.'
    : !e.conexion ? 'Sin conexión: puede que esto no esté al día.'
    : e.abierto ? `${e.canjesSemana === 1 ? 'Un canje' : e.canjesSemana + ' canjes'} por semana. Cada premio tiene unidades limitadas y se renuevan el lunes.`
    : 'El puesto abre pronto. Mientras tanto, los puntos se van guardando.';

  $('tickets').hidden = !e.canjes.length;
  $('listaTickets').innerHTML = e.canjes.map((c) => {
    const caducado = !c.canjeado_at && Date.parse(c.caduca) < Date.now(), vale = !c.canjeado_at && !caducado;
    return `<li class="${vale ? 'vale' : 'usado'}"><span><b>${esc(c.premio)}</b><small>${c.canjeado_at ? `Entregado el ${fecha(c.canjeado_at)}` : caducado ? 'Caducado' : `Enséñalo en el local antes del ${fecha(c.caduca)}`}</small></span><code>${esc(c.codigo)}</code></li>`;
  }).join('');

  const hist = P.historial().slice(0, 5);
  $('historial').hidden = !hist.length;
  $('listaHistorial').innerHTML = hist.map((h) => {
    const d = new Date(h.t), cuando = d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    return `<li${h.puntos < 0 ? ' class="resta"' : ''}><span class="h-juego">${esc(h.juego === 'canje' ? h.tipo : NOMBRE_JUEGO[h.juego] || h.juego)}<small>${h.juego === 'canje' ? 'Canje' : esc(TIPO[h.tipo] || h.tipo)} · ${cuando}</small></span><b>${conSigno(h.puntos)}</b></li>`;
  }).join('');
  $('guardar').hidden = !(e.modo === 'servidor' && e.jugador && total > 0);
}

// ---------------------------------------------------------------- hoja del premio y canje
const dlg = $('hoja'), btn = $('btnCanjear');
let premio = null, seguro = 0, enCurso = false;
const MOTIVO = {
  cerrado: 'El puesto todavía no ha abierto.', agotado: 'Se han acabado esta semana. El lunes hay más.', semana: 'Ya has canjeado esta semana. Vuelve en unos días.',
  puntos: 'Todavía no te llegan los puntos.', premio: 'Este premio ya no está.', conexion: 'Sin conexión. Mira en Tus tickets antes de volver a probar.', jugador: 'Juega una partida primero.', error: 'Algo ha fallado. Prueba otra vez.',
};
function pintaHoja(aviso) {
  const e = P.estado(), llega = e.total >= premio.coste, puede = llega && e.abierto && premio.quedan !== 0;
  $('hojaNombre').textContent = premio.nombre; $('hojaDetalle').textContent = premio.detalle || ''; $('hojaCoste').textContent = fmt(premio.coste);
  $('hojaBarra').style.width = Math.min(100, (e.total / premio.coste) * 100) + '%';
  $('hojaEstado').textContent = aviso || (premio.quedan === 0 ? MOTIVO.agotado : !llega ? `Tienes ${fmt(e.total)}. Te faltan ${pts(premio.coste - e.total)}.` : !e.abierto ? 'Ya te llega. El puesto abre pronto.' : premio.quedan != null && premio.quedan <= 3 ? (premio.quedan === 1 ? 'Queda 1 esta semana.' : `Quedan ${premio.quedan} esta semana.`) : `Te quedarán ${pts(e.total - premio.coste)}.`);
  btn.textContent = puede ? 'Canjear' : 'Seguir jugando'; btn.dataset.puede = puede ? '1' : ''; btn.classList.toggle('flojo', !puede); btn.disabled = false; seguro = 0;
}
function abre(p) {
  premio = p; $('hojaPremio').hidden = false; $('hojaTicket').hidden = true;
  gira($('hojaDibujo'), p.dibujo); pintaHoja(); dlg.showModal();
}
$('estante').addEventListener('click', (ev) => { const b = ev.target.closest('.premio'); if (b) abre($('estante')._premios[+b.dataset.i]); });
btn.addEventListener('click', async () => {
  if (enCurso) return;
  if (!btn.dataset.puede) { dlg.close(); scrollTo({ top: 0, behavior: reducido.matches ? 'auto' : 'smooth' }); return; }
  if (!seguro) { seguro = 1; btn.textContent = `¿Seguro? Son ${pts(premio.coste)}`; setTimeout(() => { if (seguro && !enCurso) { seguro = 0; btn.textContent = 'Canjear'; } }, 4000); return; }
  enCurso = true; btn.disabled = true; btn.textContent = 'Preparando…';
  const p = premio, r = await P.canjea(p.id);
  enCurso = false;
  if (r && r.ok) ensenaTicket({ premio: r.premio, codigo: r.codigo, caduca: r.caduca, dibujo: p.dibujo }, true);
  else { const n = P.estado().premios.find((x) => x.id === p.id); if (n) premio = n; pintaHoja(MOTIVO[r && r.motivo] || MOTIVO.error); }
});
function ensenaTicket(t, nuevo) {
  $('hojaPremio').hidden = true; $('hojaTicket').hidden = false; $('hojaTicket').classList.toggle('sale', !!nuevo);
  gira($('papelDibujo'), t.dibujo || 'regalo'); $('papelPremio').textContent = t.premio; $('papelCodigo').textContent = t.codigo;
  $('papelPie').textContent = `Enséñalo en The Cube antes del ${fecha(t.caduca)}. También lo tienes en Tus tickets.`; $('btnCopiar').textContent = 'Copiar código';
  if (!dlg.open) dlg.showModal();
  if (nuevo) { quim.poner('celebra', true); setTimeout(() => quim.poner('neutral', true), 6000); confeti(); if (navigator.vibrate) navigator.vibrate([30, 60, 30]); }
}
$('btnCopiar').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('papelCodigo').textContent); $('btnCopiar').textContent = 'Copiado'; } catch (e) { $('btnCopiar').textContent = 'Haz una captura'; } });
$('hojaCerrar').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); });

function confeti() {
  if (reducido.matches) return;
  const cv = $('confeti'), g = cv.getContext('2d'), W = (cv.width = 130), H = (cv.height = Math.round((130 * dlg.clientHeight) / dlg.clientWidth)), C = ['#ffcf00', '#2a5ed0', '#e21b1b', '#fff6dc', '#ff9500'];
  const ps = Array.from({ length: 90 }, (_, i) => ({ x: W / 2, y: H * 0.35, vx: (Math.random() - 0.5) * 150, vy: -40 - Math.random() * 110, c: C[i % 5], r: Math.random() * 6 }));
  let ant = performance.now(); const fin = ant + 2600;
  const cae = (t) => {
    const dt = Math.min(0.04, (t - ant) / 1000); ant = t; g.clearRect(0, 0, W, H);
    for (const p of ps) { p.vy += 150 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; g.fillStyle = p.c; const s = Math.sin(t / 90 + p.r); g.fillRect(p.x | 0, p.y | 0, s > 0 ? 2 : 1, 2); }
    if (t < fin && dlg.open) requestAnimationFrame(cae); else g.clearRect(0, 0, W, H);
  };
  requestAnimationFrame(cae);
}

// ---------------------------------------------------------------- llevarse los puntos a otro móvil
$('btnGuardar').addEventListener('click', async () => {
  const url = P.enlace(), av = $('guardarAviso');
  if (!url) return;
  try {
    if (navigator.share) await navigator.share({ title: 'Mis puntos de The Cube Games', url }); else await navigator.clipboard.writeText(url);
    av.textContent = 'Guárdalo donde solo lo veas tú: quien lo abra puede gastar tus puntos.';
  } catch (e) { if (e.name !== 'AbortError') av.textContent = 'No se ha podido copiar. Prueba otra vez.'; }
});
async function traePuntos() {
  const m = /^#mis-puntos=([0-9a-f]{64})$/.exec(location.hash);
  if (!m) return;
  history.replaceState(null, '', location.pathname);   // la clave no se queda en la barra
  if (P.estado().jugador && P.total() > 0 && !confirm(`Este móvil ya tiene ${pts(P.total())}. ¿Cambiarlos por los del enlace?`)) return;
  if (!(await P.usaClave(m[1]))) alert('No se han encontrado puntos con ese enlace.');
}

for (const p of document.querySelectorAll('.juego-regla')) {
  const r = P.REGLAS[p.dataset.juego];
  p.innerHTML = Object.values(r.tipos).map((t) => (typeof t.puntos === 'number' ? `${t.texto} <b>${conSigno(t.puntos)}</b>` : t.texto)).join('<br>');
}
pintar();
P.onChange(pintar);
traePuntos();
// al volver de un juego (botón atrás) o a la pestaña, se piden los puntos otra vez
addEventListener('pageshow', (e) => { if (e.persisted) { pintar(); P.actualiza(); } });
addEventListener('visibilitychange', () => { if (!document.hidden) P.actualiza(); });
