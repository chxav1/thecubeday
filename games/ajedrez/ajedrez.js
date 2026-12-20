/*
 * The Cube Games · Ajedrez contra Stockfish
 * -----------------------------------------
 * - Reglas: chess.js (lib/chess.js)
 * - Motor: Stockfish 19 lite (WebAssembly) en un Web Worker, a máxima fuerza
 * - Tablero propio: clic para mover y arrastrar (pointer events, vale para táctil), animaciones con
 *   transform (GPU), coronación con selector, revisión de jugadas, partida guardada en localStorage.
 * - Puntos con window.CubePuntos (games/comun/puntos.js).
 *
 * Para pruebas: ?fen=<FEN> empieza desde esa posición (no da puntos ni se guarda).
 *               &lado=b para jugar con negras en esa posición.
 */
import { Chess } from './lib/chess.js';
import { urlsPiezas } from './piezas.js';
import { sonido } from './sonido.js';

const $ = (s) => document.querySelector(s);
const CLAVE_PARTIDA = 'cube_ajedrez_partida_v1';
const CLAVE_TEMA = 'cube_ajedrez_tema';
const MOTOR_URL = '/games/ajedrez/engine/stockfish-19-lite-single.js';
const COLUMNAS = 'abcdefgh';
const NOMBRE = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const INICIALES = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const MIN_JUGADAS_DERROTA = 10;
const reducido = matchMedia('(prefers-reduced-motion: reduce)');
const durAnim = () => (reducido.matches ? 0 : 170);
// separador de miles siempre (es-ES no lo pone en números de 4 cifras)
const fmt = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const params = new URLSearchParams(location.search);
const FEN_PRUEBA = params.get('fen');

// ---------------------------------------------------------------- piezas como imágenes de fondo
const URLS = urlsPiezas();
{
  const css = Object.entries(URLS).map(([k, u]) => `.pz-${k}{background-image:url("${u}")}`).join('\n');
  const st = document.createElement('style');
  st.textContent = css;
  document.head.append(st);
}

// ---------------------------------------------------------------- estado
const S = {
  juego: new Chess(),
  inicial: null, // FEN inicial si no es la posición normal
  jugador: 'w',
  orientacion: 'w',
  movs: [], // historial verbose
  ply: 0, // posición que se está viendo (0..movs.length)
  sel: null,
  legales: [],
  terminado: null, // { resultado, motivo }
  premiada: false,
  prueba: false,
  pensando: false,
  tokenMotor: 0,
  promo: null,
  foco: 'e2',
};

const el = {
  app: $('#app'),
  tablero: $('#tablero'),
  casillas: $('#casillas'),
  piezas: $('#piezas'),
  promo: $('#promo'),
  lista: $('#listaJugadas'),
  jugadas: $('#jugadas'),
  vacio: $('#jugadasVacio'),
  capRival: $('#capRival'),
  capYo: $('#capYo'),
  estadoRival: $('#estadoRival'),
  estadoYo: $('#estadoYo'),
  misPuntos: $('#misPuntos'),
  panelHoy: $('#panelHoy'),
  resultadoLinea: $('#resultadoLinea'),
  anuncio: $('#anuncio'),
  abandonar: $('#btnAbandonar'),
};

const enVivo = () => S.ply === S.movs.length;
const puedeJugar = () => !S.terminado && enVivo() && S.juego.turn() === S.jugador && !S.promo && motorListo;

// ---------------------------------------------------------------- geometría del tablero
function colFila(sq) {
  const f = COLUMNAS.indexOf(sq[0]);
  const r = Number(sq[1]) - 1;
  return S.orientacion === 'w' ? [f, 7 - r] : [7 - f, r];
}
function sqDe(col, fila) {
  if (col < 0 || col > 7 || fila < 0 || fila > 7) return null;
  return S.orientacion === 'w' ? COLUMNAS[col] + (8 - fila) : COLUMNAS[7 - col] + (fila + 1);
}
function sqEnPunto(x, y) {
  const r = el.tablero.getBoundingClientRect();
  return sqDe(Math.floor(((x - r.left) / r.width) * 8), Math.floor(((y - r.top) / r.height) * 8));
}
const esClara = (sq) => (COLUMNAS.indexOf(sq[0]) + Number(sq[1])) % 2 === 1;
const transformDe = (sq) => {
  const [c, f] = colFila(sq);
  return `translate(${c * 100}%, ${f * 100}%)`;
};

// ---------------------------------------------------------------- casillas (64 botones)
const casilla = {};
for (let r = 8; r >= 1; r--) {
  for (const f of COLUMNAS) {
    const sq = f + r;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'c ' + (esClara(sq) ? 'clara' : 'oscura');
    b.dataset.sq = sq;
    b.tabIndex = -1;
    casilla[sq] = b;
    el.casillas.append(b);
  }
}

function colocarCasillas() {
  for (const sq in casilla) {
    const [c, f] = colFila(sq);
    const b = casilla[sq];
    b.style.gridColumn = c + 1;
    b.style.gridRow = f + 1;
    let coords = '';
    if (c === 0) coords += `<span class="coord coord-fila">${sq[1]}</span>`;
    if (f === 7) coords += `<span class="coord coord-col">${sq[0]}</span>`;
    b.innerHTML = coords;
  }
  casilla[S.foco].tabIndex = 0;
}

// ---------------------------------------------------------------- piezas (capa animada)
let piezas = new Map(); // sq -> elemento

function crearPieza(code, sq) {
  const p = document.createElement('div');
  p.className = `pz pz-${code}`;
  p.dataset.code = code;
  p.style.transform = transformDe(sq);
  el.piezas.append(p);
  return p;
}

function moverElemento(p, sq, animar) {
  if (!animar || !durAnim()) {
    p.style.transition = 'none';
    p.style.transform = transformDe(sq);
    p.offsetWidth; // fuerza el estilo antes de devolver la transición
    p.style.transition = '';
    return;
  }
  p.classList.add('moviendo');
  p.style.transform = transformDe(sq);
  clearTimeout(p._t);
  p._t = setTimeout(() => p.classList.remove('moviendo'), durAnim() + 30);
}

function quitarPieza(p, animar) {
  if (!animar || !durAnim()) { p.remove(); return; }
  p.classList.add('saliendo');
  setTimeout(() => p.remove(), durAnim() + 40);
}

function posicionComo(chess) {
  const m = new Map();
  const b = chess.board();
  for (const fila of b) for (const c of fila) if (c) m.set(c.square, c.color + c.type);
  return m;
}

/**
 * Pone la capa de piezas igual que `objetivo` (Map sq -> code).
 * `pistas` son pares [desde, hasta] que se emparejan primero (la jugada, el enroque de la torre...),
 * así una coronación no "roba" otra dama del tablero. `instantaneas` no se animan (pieza soltada).
 */
function sincronizar(objetivo, { animar = true, pistas = [], instantaneas = [] } = {}) {
  const libres = new Map(piezas);
  const pendientes = new Map(objetivo);
  const nuevas = new Map();
  const asignar = (p, desde, hasta, code) => {
    libres.delete(desde);
    pendientes.delete(hasta);
    if (p.dataset.code !== code) {
      p.classList.remove(`pz-${p.dataset.code}`);
      p.classList.add(`pz-${code}`);
      p.dataset.code = code;
    }
    if (desde !== hasta || instantaneas.includes(hasta)) moverElemento(p, hasta, animar && !instantaneas.includes(hasta));
    nuevas.set(hasta, p);
  };
  // 1) pistas
  for (const [d, h] of pistas) {
    const p = libres.get(d);
    if (p && pendientes.has(h)) asignar(p, d, h, pendientes.get(h));
  }
  // 2) las que no se mueven
  for (const [sq, code] of [...pendientes]) {
    const p = libres.get(sq);
    if (p && p.dataset.code === code) asignar(p, sq, sq, code);
  }
  // 3) la más cercana del mismo tipo
  for (const [sq, code] of [...pendientes]) {
    let mejor = null;
    let dist = 99;
    const [c1, f1] = colFila(sq);
    for (const [s2, p] of libres) {
      if (p.dataset.code !== code) continue;
      const [c2, f2] = colFila(s2);
      const d = Math.abs(c1 - c2) + Math.abs(f1 - f2);
      if (d < dist) { dist = d; mejor = s2; }
    }
    if (mejor) asignar(libres.get(mejor), mejor, sq, code);
    else nuevas.set(sq, crearPieza(code, sq));
  }
  // 4) lo que sobra, fuera (capturas)
  for (const [, p] of libres) quitarPieza(p, animar);
  piezas = nuevas;
}

function reposicionarTodo() {
  for (const [sq, p] of piezas) moverElemento(p, sq, false);
}

// ---------------------------------------------------------------- posición que se ve
function chessEnPly(ply) {
  if (ply === S.movs.length) return S.juego;
  const fen = ply === 0 ? S.inicial || new Chess().fen() : S.movs[ply - 1].after;
  return new Chess(fen);
}

function pistasDe(mv, inverso) {
  const p = inverso ? [[mv.to, mv.from]] : [[mv.from, mv.to]];
  if (mv.flags.includes('k') || mv.flags.includes('q')) {
    const fila = mv.color === 'w' ? '1' : '8';
    const [rd, rh] = mv.flags.includes('k') ? ['h' + fila, 'f' + fila] : ['a' + fila, 'd' + fila];
    p.push(inverso ? [rh, rd] : [rd, rh]);
  }
  return p;
}

function pintar({ animar = true, mv = null, inverso = false, instantaneas = [] } = {}) {
  const ch = chessEnPly(S.ply);
  sincronizar(posicionComo(ch), { animar, pistas: mv ? pistasDe(mv, inverso) : [], instantaneas });
  pintarMarcas(ch);
  pintarCapturas(ch);
  pintarLista();
  pintarEstado();
}

function pintarMarcas(ch) {
  const ultimo = S.ply > 0 ? S.movs[S.ply - 1] : null;
  const destinos = new Map(S.legales.map((m) => [m.to, m]));
  const jaqueSq = ch.inCheck() ? reyDe(ch, ch.turn()) : null;
  const vivo = enVivo();
  for (const sq in casilla) {
    const b = casilla[sq];
    const pieza = ch.get(sq);
    const destino = vivo && destinos.get(sq);
    b.classList.toggle('ultimo', !!ultimo && (ultimo.from === sq || ultimo.to === sq));
    b.classList.toggle('sel', vivo && S.sel === sq);
    b.classList.toggle('jaque', jaqueSq === sq);
    b.classList.toggle('destino', !!destino && !pieza && !(destino.flags || '').includes('e'));
    b.classList.toggle('captura', !!destino && (!!pieza || (destino.flags || '').includes('e')));
    b.classList.toggle('propia', vivo && !!pieza && pieza.color === S.jugador && !S.terminado);
    let txt = `${sq}, ${pieza ? nombrePieza(pieza) : 'vacía'}`;
    if (vivo && S.sel === sq) txt += ', seleccionada';
    if (destino) txt += ', puedes mover aquí';
    if (jaqueSq === sq) txt += ', en jaque';
    b.setAttribute('aria-label', txt);
  }
}

function nombrePieza(p) {
  const fem = p.type === 'r' || p.type === 'q';
  return `${NOMBRE[p.type]} ${p.color === 'w' ? (fem ? 'blanca' : 'blanco') : fem ? 'negra' : 'negro'}`;
}

function reyDe(ch, color) {
  for (const fila of ch.board()) for (const c of fila) if (c && c.type === 'k' && c.color === color) return c.square;
  return null;
}

function pintarCapturas(ch) {
  const cuenta = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  let material = 0; // positivo = ventaja blanca
  for (const fila of ch.board()) {
    for (const c of fila) {
      if (!c || c.type === 'k') continue;
      cuenta[c.color][c.type]++;
      material += (c.color === 'w' ? 1 : -1) * VALOR[c.type];
    }
  }
  // piezas que le faltan a cada bando (capturadas por el otro)
  const html = (color) => {
    let h = '';
    for (const t of ['p', 'b', 'n', 'r', 'q']) {
      const n = Math.max(0, INICIALES[t] - cuenta[color][t]);
      if (!n) continue;
      h += `<span class="cap-grupo">${`<i class="cap pz-${color}${t}"></i>`.repeat(n)}</span>`;
    }
    return h;
  };
  const yo = S.jugador;
  const rival = yo === 'w' ? 'b' : 'w';
  const ventajaYo = yo === 'w' ? material : -material;
  el.capYo.innerHTML = html(rival) + (ventajaYo > 0 ? `<span class="cap-dif">+${ventajaYo}</span>` : '');
  el.capRival.innerHTML = html(yo) + (ventajaYo < 0 ? `<span class="cap-dif">+${-ventajaYo}</span>` : '');
}

// SAN con figuritas
function sanHtml(mv) {
  // figuritas siempre claras, se leen mejor sobre el panel oscuro
  const fig = (t) => `<i class="fig pz-w${t.toLowerCase()}" aria-hidden="true"></i>`;
  let s = mv.san;
  let out = '';
  if (/^[KQRBN]/.test(s)) { out += fig(s[0]); s = s.slice(1); }
  s = s.replace(/=([QRBN])/, (_, t) => '=' + fig(t));
  return out + s;
}
function sanHablado(mv) {
  if (mv.flags.includes('k')) return 'enroque corto';
  if (mv.flags.includes('q')) return 'enroque largo';
  let t = `${NOMBRE[mv.piece]} ${mv.captured ? 'captura en' : 'a'} ${mv.to}`;
  if (mv.promotion) t += `, corona ${NOMBRE[mv.promotion]}`;
  if (mv.san.includes('#')) t += ', jaque mate';
  else if (mv.san.includes('+')) t += ', jaque';
  return t;
}

let listaPintada = -1;
function pintarLista() {
  const n = S.movs.length;
  if (listaPintada !== n) {
    const inicioNegras = S.movs[0] && S.movs[0].color === 'b';
    let h = '';
    let num = S.inicial ? Number(S.inicial.split(' ')[5]) || 1 : 1;
    let i = 0;
    while (i < n) {
      h += `<li><span class="num">${num}.</span>`;
      if (i === 0 && inicioNegras) {
        h += `<span class="jug jug-vacia">…</span>`;
      } else {
        h += `<button type="button" class="jug" data-ply="${i + 1}">${sanHtml(S.movs[i])}</button>`;
        i++;
      }
      if (i < n) {
        h += `<button type="button" class="jug" data-ply="${i + 1}">${sanHtml(S.movs[i])}</button>`;
        i++;
      }
      h += '</li>';
      num++;
    }
    el.lista.innerHTML = h;
    el.vacio.hidden = n > 0;
    listaPintada = n;
  }
  let actual = null;
  for (const b of el.lista.querySelectorAll('.jug[data-ply]')) {
    const on = Number(b.dataset.ply) === S.ply;
    b.classList.toggle('actual', on);
    if (on) { actual = b; b.setAttribute('aria-current', 'step'); } else b.removeAttribute('aria-current');
  }
  // desplaza la lista sin mover la página
  const cont = el.jugadas;
  if (actual) {
    const cr = cont.getBoundingClientRect();
    const br = actual.getBoundingClientRect();
    if (cont.scrollWidth > cont.clientWidth + 2) {
      cont.scrollLeft += br.left - cr.left - (cr.width - br.width) / 2;
    } else if (br.top < cr.top) {
      cont.scrollTop -= cr.top - br.top + 6;
    } else if (br.bottom > cr.bottom) {
      cont.scrollTop += br.bottom - cr.bottom + 6;
    }
  } else if (S.ply === n) {
    cont.scrollTop = cont.scrollHeight;
    cont.scrollLeft = cont.scrollWidth;
  }
}

function pintarEstado() {
  const turnoMotor = !S.terminado && S.juego.turn() !== S.jugador;
  let rival = '';
  if (!motorListo && !motorError) rival = '<span class="pensando">Preparando</span>';
  else if (turnoMotor && S.pensando) rival = '<span class="pensando">Pensando</span>';
  el.estadoRival.innerHTML = rival;
  let yo = '';
  if (S.terminado) yo = '';
  else if (!enVivo()) yo = '<span class="revisando">Revisando</span>';
  else if (S.juego.turn() === S.jugador && motorListo) yo = '<span class="turno">Te toca</span>';
  el.estadoYo.innerHTML = yo;
  el.app.classList.toggle('revisando', !enVivo());
  el.app.classList.toggle('terminada', !!S.terminado);

  if (S.terminado) {
    const t = { victoria: 'Ganaste', tablas: 'Tablas', derrota: 'Perdiste' }[S.terminado.resultado];
    el.resultadoLinea.innerHTML = `<strong>${t}</strong> ${S.terminado.motivo}`;
    el.resultadoLinea.dataset.resultado = S.terminado.resultado;
    el.resultadoLinea.hidden = false;
  } else el.resultadoLinea.hidden = true;
  el.abandonar.disabled = !!S.terminado || !S.movs.length;
  el.app.querySelector('[data-nav="atras"]').disabled = S.ply === 0;
  el.app.querySelector('[data-nav="inicio"]').disabled = S.ply === 0;
  el.app.querySelector('[data-nav="adelante"]').disabled = enVivo();
  el.app.querySelector('[data-nav="fin"]').disabled = enVivo();
}

function pintarPuntos() {
  const P = window.CubePuntos;
  if (!P) return;
  el.misPuntos.textContent = `${fmt(P.total())} pts`;
  const tope = P.REGLAS.ajedrez.topeDiario;
  el.panelHoy.textContent = S.prueba ? 'Modo prueba: sin puntos' : `Hoy ${fmt(P.hoy('ajedrez'))} / ${fmt(tope)} pts`;
}

function pintarReglas() {
  const P = window.CubePuntos;
  if (!P) return;
  const t = P.REGLAS.ajedrez.tipos;
  $('#reglas').innerHTML =
    `<div><dt>Ganar</dt><dd>${fmt(t.victoria.puntos)}</dd></div>` +
    `<div><dt>Tablas</dt><dd>${fmt(t.tablas.puntos)}</dd></div>` +
    `<div><dt>Perder tras ${MIN_JUGADAS_DERROTA} jugadas</dt><dd>${fmt(t.derrota.puntos)}</dd></div>`;
}

// ---------------------------------------------------------------- selección y jugadas
function seleccionar(sq) {
  S.sel = sq;
  S.legales = S.juego.moves({ square: sq, verbose: true });
  pintarMarcas(S.juego);
}
function deseleccionar() {
  if (!S.sel && !S.legales.length) return;
  S.sel = null;
  S.legales = [];
  pintarMarcas(chessEnPly(S.ply));
}
const esDestino = (sq) => S.legales.some((m) => m.to === sq);

function intentarMover(desde, hasta, animar) {
  if (!puedeJugar()) return false;
  const cands = S.legales.filter((m) => m.to === hasta);
  if (!cands.length) return false;
  if (cands.some((m) => m.promotion)) {
    abrirPromo(desde, hasta, animar);
    return true;
  }
  jugar({ from: desde, to: hasta }, { animar });
  return true;
}

function jugar(m, { animar = true, motor = false } = {}) {
  let mv;
  try { mv = S.juego.move(m); } catch (e) { mv = null; }
  if (!mv) { sonido.play('ilegal'); return null; }
  S.movs = S.juego.history({ verbose: true });
  S.ply = S.movs.length;
  S.sel = null;
  S.legales = [];
  pintar({ animar, mv, instantaneas: animar ? [] : [mv.to] });
  sonarJugada(mv, motor);
  if (motor) anunciar(`Stockfish: ${sanHablado(mv)}`);
  guardar();
  if (!comprobarFin() && S.juego.turn() !== S.jugador) pedirMotor();
  return mv;
}

function sonarJugada(mv, motor) {
  if (S.juego.isGameOver()) { if (S.juego.isCheckmate()) sonido.play('jaque'); else sonido.play(motor ? 'rival' : 'mover'); return; }
  if (S.juego.inCheck()) sonido.play('jaque');
  else if (mv.promotion) sonido.play('coronar');
  else if (mv.flags.includes('k') || mv.flags.includes('q')) sonido.play('enroque');
  else if (mv.captured) sonido.play('capturar');
  else sonido.play(motor ? 'rival' : 'mover');
}

function anunciar(t) {
  el.anuncio.textContent = '';
  requestAnimationFrame(() => { el.anuncio.textContent = t; });
}

// ---------------------------------------------------------------- coronación
function abrirPromo(desde, hasta, animar) {
  S.promo = { desde, hasta };
  const p = piezas.get(desde);
  if (p) moverElemento(p, hasta, animar);
  const [c, f] = colFila(hasta);
  const haciaAbajo = f === 0;
  const color = S.jugador;
  const opciones = ['q', 'n', 'r', 'b'];
  el.promo.innerHTML =
    `<div class="promo-col" style="left:${c * 12.5}%;${haciaAbajo ? 'top:0' : 'bottom:0'};flex-direction:${haciaAbajo ? 'column' : 'column-reverse'}">` +
    opciones.map((t) => `<button type="button" class="promo-op" data-t="${t}" aria-label="Coronar ${NOMBRE[t]}"><i class="pz-${color}${t}"></i></button>`).join('') +
    `<button type="button" class="promo-x" data-t="x" aria-label="Cancelar coronación"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>` +
    `</div>`;
  el.promo.hidden = false;
  el.promo.querySelector('.promo-op').focus({ preventScroll: true });
}
function cerrarPromo(tipo) {
  const pr = S.promo;
  if (!pr) return;
  S.promo = null;
  el.promo.hidden = true;
  el.promo.innerHTML = '';
  if (tipo && tipo !== 'x') {
    jugar({ from: pr.desde, to: pr.hasta, promotion: tipo }, { animar: false });
  } else {
    const p = piezas.get(pr.desde);
    if (p) moverElemento(p, pr.desde, true);
    deseleccionar();
  }
  casilla[S.foco].focus({ preventScroll: true });
}
el.promo.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  const b = e.target.closest('button');
  cerrarPromo(b ? b.dataset.t : 'x');
});
el.promo.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); cerrarPromo('x'); }
  else if (e.key === 'Enter' || e.key === ' ') {
    const b = e.target.closest('button');
    if (b) { e.preventDefault(); cerrarPromo(b.dataset.t); }
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const bs = [...el.promo.querySelectorAll('button')];
    const i = bs.indexOf(document.activeElement);
    bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus();
  }
});

// ---------------------------------------------------------------- ratón y táctil
let drag = null;

function volverAlVivo() {
  if (enVivo()) return false;
  S.ply = S.movs.length;
  pintar({ animar: true });
  return true;
}

el.tablero.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || S.promo) return;
  sonido.desbloquear();
  if (volverAlVivo()) return;
  const sq = sqEnPunto(e.clientX, e.clientY);
  if (!sq) return;
  enfocar(sq, false);
  if (S.sel && sq !== S.sel && esDestino(sq)) {
    e.preventDefault();
    intentarMover(S.sel, sq, true);
    return;
  }
  const pieza = S.juego.get(sq);
  if (pieza && pieza.color === S.jugador && puedeJugar()) {
    e.preventDefault();
    const yaSel = S.sel === sq;
    if (!yaSel) seleccionar(sq);
    const p = piezas.get(sq);
    const r = el.tablero.getBoundingClientRect();
    drag = { sq, p, x0: e.clientX, y0: e.clientY, activo: false, yaSel, id: e.pointerId, r, encima: null };
    try { el.tablero.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
  } else {
    deseleccionar();
  }
});

el.tablero.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x0;
  const dy = e.clientY - drag.y0;
  if (!drag.activo) {
    if (dx * dx + dy * dy < 16) return;
    drag.activo = true;
    drag.r = el.tablero.getBoundingClientRect();
    if (drag.p) {
      drag.p.classList.add('arrastrando');
      drag.p.style.transition = 'none';
    }
  }
  if (!drag.p) return;
  const tam = drag.r.width / 8;
  const x = e.clientX - drag.r.left - tam / 2;
  const y = e.clientY - drag.r.top - tam / 2;
  drag.p.style.transform = `translate(${x}px, ${y}px)`;
  const sq = sqEnPunto(e.clientX, e.clientY);
  if (sq !== drag.encima) {
    if (drag.encima) casilla[drag.encima].classList.remove('encima');
    if (sq && esDestino(sq)) casilla[sq].classList.add('encima');
    drag.encima = sq;
  }
});

function soltar(e, cancelar) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (d.encima) casilla[d.encima].classList.remove('encima');
  if (!d.activo) {
    if (d.yaSel && !cancelar) deseleccionar();
    return;
  }
  if (d.p) {
    d.p.classList.remove('arrastrando');
    d.p.style.transition = '';
  }
  const hasta = cancelar ? null : sqEnPunto(e.clientX, e.clientY);
  if (hasta && hasta !== d.sq && esDestino(hasta)) {
    if (d.p) moverElemento(d.p, hasta, false);
    intentarMover(d.sq, hasta, false);
  } else {
    if (d.p) moverElemento(d.p, d.sq, true);
    if (hasta && hasta !== d.sq) sonido.play('ilegal');
  }
}
el.tablero.addEventListener('pointerup', (e) => soltar(e, false));
el.tablero.addEventListener('pointercancel', (e) => soltar(e, true));
el.tablero.addEventListener('lostpointercapture', (e) => { if (drag && drag.activo) soltar(e, false); });
el.tablero.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------------------------------------------------------------- teclado
function enfocar(sq, mover = true) {
  if (casilla[S.foco]) casilla[S.foco].tabIndex = -1;
  S.foco = sq;
  casilla[sq].tabIndex = 0;
  if (mover) casilla[sq].focus({ preventScroll: true });
}
el.casillas.addEventListener('keydown', (e) => {
  const b = e.target.closest('.c');
  if (!b) return;
  const sq = b.dataset.sq;
  const [c, f] = colFila(sq);
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (dir) {
    e.preventDefault();
    const n = sqDe(c + dir[0], f + dir[1]);
    if (n) enfocar(n);
    return;
  }
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    sonido.desbloquear();
    if (volverAlVivo()) return;
    if (S.sel && sq !== S.sel && esDestino(sq)) { intentarMover(S.sel, sq, true); return; }
    const pieza = S.juego.get(sq);
    if (pieza && pieza.color === S.jugador && puedeJugar()) {
      if (S.sel === sq) deseleccionar(); else seleccionar(sq);
    } else deseleccionar();
  } else if (e.key === 'Escape') deseleccionar();
});
// las casillas no responden a "click" (ya lo gestiona pointerdown) para no duplicar
el.casillas.addEventListener('click', (e) => e.preventDefault());

addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || S.promo) return;
  if (e.target.closest && e.target.closest('.casillas, input, textarea')) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); navegar('atras'); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); navegar('adelante'); }
});

// ---------------------------------------------------------------- revisar jugadas
function irA(ply) {
  ply = Math.max(0, Math.min(S.movs.length, ply));
  if (ply === S.ply) return;
  const antes = S.ply;
  S.ply = ply;
  S.sel = null;
  S.legales = [];
  if (ply === antes + 1) {
    const mv = S.movs[antes];
    pintar({ mv });
    sonarRevision(mv);
  } else if (ply === antes - 1) {
    pintar({ mv: S.movs[ply], inverso: true });
    sonido.play('mover');
  } else pintar({ animar: true });
}
function sonarRevision(mv) {
  if (mv.san.includes('+') || mv.san.includes('#')) sonido.play('jaque');
  else if (mv.captured) sonido.play('capturar');
  else if (mv.flags.includes('k') || mv.flags.includes('q')) sonido.play('enroque');
  else sonido.play('mover');
}
function navegar(a) {
  if (a === 'inicio') irA(0);
  else if (a === 'atras') irA(S.ply - 1);
  else if (a === 'adelante') irA(S.ply + 1);
  else if (a === 'fin') irA(S.movs.length);
}
for (const b of document.querySelectorAll('[data-nav]')) b.addEventListener('click', () => navegar(b.dataset.nav));
el.lista.addEventListener('click', (e) => {
  const b = e.target.closest('.jug[data-ply]');
  if (b) irA(Number(b.dataset.ply));
});

// ---------------------------------------------------------------- motor
class Motor {
  constructor(url) {
    this.url = url;
    this.w = null;
    this.listo = null;
    this.espera = null;
    this.ignorar = 0;
  }
  iniciar() {
    if (this.listo) return this.listo;
    this.listo = new Promise((res, rej) => {
      let w;
      try { w = new Worker(this.url); } catch (e) { rej(e); return; }
      this.w = w;
      let fase = 'uci';
      const t = setTimeout(() => rej(new Error('El motor tarda demasiado en cargar.')), 30000);
      w.onmessage = (ev) => {
        const linea = typeof ev.data === 'string' ? ev.data : String(ev.data);
        if (fase === 'uci' && linea === 'uciok') {
          fase = 'ready';
          // fuerza máxima: sin límite de Elo, nivel 20
          w.postMessage('setoption name UCI_LimitStrength value false');
          w.postMessage('setoption name Skill Level value 20');
          w.postMessage('setoption name Hash value 32');
          w.postMessage('setoption name Ponder value false');
          w.postMessage('setoption name MultiPV value 1');
          w.postMessage('ucinewgame');
          w.postMessage('isready');
        } else if (fase === 'ready' && linea === 'readyok') {
          fase = 'ok';
          clearTimeout(t);
          res();
        } else if (linea.startsWith('bestmove')) {
          if (this.ignorar > 0) { this.ignorar--; return; }
          const r = this.espera;
          this.espera = null;
          if (r) r(linea.split(/\s+/)[1] || null);
        }
      };
      w.onerror = (e) => {
        clearTimeout(t);
        if (e && e.preventDefault) e.preventDefault();
        rej(new Error((e && e.message) || 'Este navegador no ha podido arrancar el motor.'));
      };
      w.postMessage('uci');
    });
    return this.listo;
  }
  async mejorJugada(fen, ms) {
    await this.iniciar();
    this.cancelar();
    return new Promise((res) => {
      this.espera = res;
      this.w.postMessage('position fen ' + fen);
      this.w.postMessage('go movetime ' + ms);
    });
  }
  cancelar() {
    if (!this.espera) return;
    const r = this.espera;
    this.espera = null;
    this.ignorar++;
    this.w.postMessage('stop');
    r(null);
  }
  nuevaPartida() {
    if (!this.w) return;
    this.cancelar();
    this.w.postMessage('ucinewgame');
  }
}

const motor = new Motor(MOTOR_URL);
let motorListo = false;
let motorError = null;

function tiempoPensar() {
  const n = S.movs.length;
  if (n < 6) return 900;
  if (n < 20) return 1800;
  return 2600;
}

async function pedirMotor() {
  if (S.terminado || S.juego.turn() === S.jugador || !motorListo) return;
  const token = ++S.tokenMotor;
  S.pensando = true;
  pintarEstado();
  const t0 = performance.now();
  let uci = null;
  try {
    uci = await motor.mejorJugada(S.juego.fen(), tiempoPensar());
  } catch (e) {
    mostrarErrorMotor(e);
    return;
  }
  if (token !== S.tokenMotor) return;
  const resto = 450 - (performance.now() - t0);
  if (resto > 0) await esperar(resto);
  if (token !== S.tokenMotor) return;
  S.pensando = false;
  if (!uci || uci === '(none)') { pintarEstado(); return; }
  if (S.promo) cerrarPromo('x');
  if (!enVivo()) { S.ply = S.movs.length; pintar({ animar: false }); }
  if (drag) {
    if (drag.p) { drag.p.classList.remove('arrastrando'); drag.p.style.transition = ''; }
    drag = null;
  }
  jugar({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined }, { animar: true, motor: true });
}

function mostrarErrorMotor(e) {
  motorError = e;
  S.pensando = false;
  $('#errorMotorTexto').textContent = (e && e.message ? e.message + ' ' : '') + 'Comprueba la conexión y vuelve a cargar la página.';
  $('#errorMotor').hidden = false;
  el.app.classList.add('sin-motor');
  pintarEstado();
}
$('#btnReintentar').addEventListener('click', () => location.reload());

// ---------------------------------------------------------------- fin de partida y puntos
function jugadasDelJugador() {
  return S.movs.filter((m) => m.color === S.jugador).length;
}

function comprobarFin() {
  const j = S.juego;
  if (!j.isGameOver()) return false;
  if (j.isCheckmate()) {
    terminar(j.turn() === S.jugador ? 'derrota' : 'victoria', 'por jaque mate');
  } else {
    let motivo = 'de mutuo acuerdo';
    if (j.isStalemate()) motivo = 'por rey ahogado';
    else if (j.isThreefoldRepetition()) motivo = 'por triple repetición';
    else if (j.isInsufficientMaterial()) motivo = 'por material insuficiente';
    else if (j.isDrawByFiftyMoves()) motivo = 'por la regla de los 50 movimientos';
    terminar('tablas', motivo);
  }
  return true;
}

function sumarPuntos(resultado) {
  if (S.premiada) return null;
  S.premiada = true;
  // solo puntúan partidas desde la posición inicial normal (no las de prueba con ?fen=)
  if (S.prueba || S.inicial) return { motivo: 'prueba' };
  if (resultado === 'derrota' && jugadasDelJugador() < MIN_JUGADAS_DERROTA) return { motivo: 'cortas' };
  if (!window.CubePuntos) return null;
  return window.CubePuntos.add('ajedrez', resultado);
}

function terminar(resultado, motivo, { dialogo = true } = {}) {
  if (S.terminado) return;
  S.tokenMotor++;
  motor.cancelar();
  S.pensando = false;
  S.terminado = { resultado, motivo };
  S.sel = null;
  S.legales = [];
  const r = sumarPuntos(resultado);
  guardar();
  pintar({ animar: false });
  pintarPuntos();
  if (dialogo) {
    setTimeout(() => {
      sonido.play(resultado);
      mostrarFin(resultado, motivo, r);
    }, motivo === 'por abandono' ? 120 : 700);
  }
}

function mostrarFin(resultado, motivo, r) {
  const dlg = $('#dlgFin');
  dlg.dataset.resultado = resultado;
  $('#finTitulo').textContent = { victoria: '¡Le has ganado!', tablas: 'Tablas', derrota: 'Ha ganado Stockfish' }[resultado];
  $('#finMotivo').textContent = motivo.charAt(0).toUpperCase() + motivo.slice(1);
  const icono = $('#finIcono');
  const colorRey = resultado === 'derrota' ? S.jugador : resultado === 'victoria' ? S.jugador : 'w';
  icono.className = `fin-icono pz-${colorRey}k fin-${resultado}`;
  const nota = $('#finNota');
  const puntos = $('#finPuntos');
  nota.textContent = '';
  puntos.hidden = true;
  if (r && r.motivo === 'prueba') nota.textContent = 'Partida de prueba: no suma puntos.';
  else if (r && r.motivo === 'cortas') nota.textContent = `Para sumar puntos al perder hay que llegar a ${MIN_JUGADAS_DERROTA} jugadas.`;
  else if (r && typeof r.sumados === 'number') {
    if (r.sumados > 0) {
      puntos.hidden = false;
      contar($('#finCifra'), r.sumados);
      nota.textContent = r.tope
        ? `Has llegado al tope de hoy en ajedrez. Ahora tienes ${fmt(r.total)} puntos.`
        : `Ahora tienes ${fmt(r.total)} puntos.`;
    } else if (r.tope) {
      nota.textContent = 'Hoy ya has llegado al tope de puntos del ajedrez. Mañana vuelve a sumar.';
    }
  }
  if (!dlg.open) dlg.showModal();
}

function contar(nodo, hasta) {
  const dur = reducido.matches ? 0 : 900;
  if (!dur) { nodo.textContent = fmt(hasta); return; }
  const t0 = performance.now();
  const paso = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    nodo.textContent = fmt(Math.round(hasta * e));
    if (k < 1) requestAnimationFrame(paso);
  };
  nodo.textContent = '0';
  requestAnimationFrame(paso);
}

$('#btnVerTablero').addEventListener('click', () => $('#dlgFin').close());
$('#btnRevancha').addEventListener('click', () => { $('#dlgFin').close(); abrirNueva(); });

// abandonar: hay que tocar dos veces (sin ventanas de confirmación)
let abandonoArmado = null;
el.abandonar.addEventListener('click', () => {
  if (S.terminado || !S.movs.length) return;
  if (!abandonoArmado) {
    el.abandonar.classList.add('armado');
    el.abandonar.querySelector('span').textContent = 'Toca otra vez';
    abandonoArmado = setTimeout(desarmarAbandono, 3000);
    return;
  }
  desarmarAbandono();
  terminar('derrota', 'por abandono');
});
function desarmarAbandono() {
  clearTimeout(abandonoArmado);
  abandonoArmado = null;
  el.abandonar.classList.remove('armado');
  el.abandonar.querySelector('span').textContent = 'Abandonar';
}

// ---------------------------------------------------------------- nueva partida
function enCurso() {
  return !S.terminado && !S.prueba && jugadasDelJugador() > 0;
}
function abrirNueva() {
  $('#notaAbandono').hidden = !enCurso();
  const actual = S.jugador;
  const radio = document.querySelector(`input[name="lado"][value="${actual}"]`);
  if (radio) radio.checked = true;
  $('#dlgNueva').showModal();
}
$('#btnNueva').addEventListener('click', abrirNueva);
$('#formNueva').addEventListener('submit', (e) => {
  const accion = e.submitter ? e.submitter.value : 'jugar';
  if (accion !== 'jugar') return;
  let lado = new FormData(e.target).get('lado') || 'w';
  if (lado === 'r') lado = Math.random() < 0.5 ? 'w' : 'b';
  if (enCurso()) terminar('derrota', 'por abandono', { dialogo: false });
  nuevaPartida(lado);
});

function nuevaPartida(lado, fen = null) {
  S.tokenMotor++;
  motor.nuevaPartida();
  S.juego = fen ? new Chess(fen) : new Chess();
  S.inicial = fen;
  S.jugador = lado;
  S.orientacion = lado;
  S.movs = [];
  S.ply = 0;
  S.sel = null;
  S.legales = [];
  S.terminado = null;
  S.premiada = false;
  S.pensando = false;
  listaPintada = -1;
  colocarCasillas();
  reposicionarTodo();
  pintarAvatares();
  pintar({ animar: true });
  pintarPuntos();
  sonido.play('inicio');
  guardar();
  if (S.juego.turn() !== S.jugador) pedirMotor();
}

// ---------------------------------------------------------------- guardar y recuperar
function guardar() {
  if (S.prueba) return;
  try {
    localStorage.setItem(CLAVE_PARTIDA, JSON.stringify({
      v: 1,
      inicial: S.inicial,
      jugadas: S.movs.map((m) => m.from + m.to + (m.promotion || '')),
      jugador: S.jugador,
      orientacion: S.orientacion,
      terminado: S.terminado,
      premiada: S.premiada,
      t: Date.now(),
    }));
  } catch (e) { /* sin espacio o modo privado */ }
}

function recuperar() {
  let d;
  try { d = JSON.parse(localStorage.getItem(CLAVE_PARTIDA) || 'null'); } catch (e) { d = null; }
  if (!d || d.v !== 1 || !Array.isArray(d.jugadas)) return false;
  try {
    const j = d.inicial ? new Chess(d.inicial) : new Chess();
    for (const u of d.jugadas) j.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
    S.juego = j;
  } catch (e) {
    return false;
  }
  S.inicial = d.inicial || null;
  S.jugador = d.jugador === 'b' ? 'b' : 'w';
  S.orientacion = d.orientacion === 'b' ? 'b' : 'w';
  S.movs = S.juego.history({ verbose: true });
  S.ply = S.movs.length;
  S.terminado = d.terminado || null;
  S.premiada = !!d.premiada;
  return true;
}

// ---------------------------------------------------------------- herramientas
const TEMAS = ['clasico', 'cacao'];
function ponerTema(t) {
  el.app.dataset.tema = TEMAS.includes(t) ? t : 'clasico';
}
try { ponerTema(localStorage.getItem(CLAVE_TEMA)); } catch (e) { /* nada */ }
$('#btnTema').addEventListener('click', () => {
  const t = TEMAS[(TEMAS.indexOf(el.app.dataset.tema) + 1) % TEMAS.length];
  ponerTema(t);
  try { localStorage.setItem(CLAVE_TEMA, t); } catch (e) { /* nada */ }
});

const btnSonido = $('#btnSonido');
const pintarSonido = () => {
  btnSonido.setAttribute('aria-pressed', String(sonido.activo));
  btnSonido.setAttribute('aria-label', sonido.activo ? 'Silenciar' : 'Activar sonido');
};
pintarSonido();
btnSonido.addEventListener('click', () => {
  sonido.activo = !sonido.activo;
  pintarSonido();
  if (sonido.activo) sonido.play('mover');
});

$('#btnGirar').addEventListener('click', () => {
  S.orientacion = S.orientacion === 'w' ? 'b' : 'w';
  colocarCasillas();
  reposicionarTodo();
  if (S.promo) cerrarPromo('x');
  guardar();
});

// avatares de las fichas de jugador
function pintarAvatares() {
  document.querySelector('.avatar-yo').className = `avatar avatar-yo pz-${S.jugador}k`;
  document.querySelector('.avatar-rival').className = `avatar avatar-rival pz-${S.jugador === 'w' ? 'b' : 'w'}n`;
}
for (const [v, code] of [['w', 'wk'], ['b', 'bk']]) {
  const i = document.querySelector(`.lado-${v}`);
  if (i) i.classList.add(`pz-${code}`);
}
document.documentElement.style.setProperty('--rey-w', `url("${URLS.wk}")`);
document.documentElement.style.setProperty('--rey-b', `url("${URLS.bk}")`);

if (window.CubePuntos) window.CubePuntos.onChange(pintarPuntos);

// ---------------------------------------------------------------- arranque
function arrancar() {
  pintarReglas();
  if (FEN_PRUEBA) {
    let valida = false;
    try { new Chess(FEN_PRUEBA); valida = true; } catch (e) { valida = false; }
    if (valida) {
      S.prueba = true;
      const lado = params.get('lado') === 'b' ? 'b' : 'w';
      S.juego = new Chess(FEN_PRUEBA);
      S.inicial = FEN_PRUEBA;
      S.jugador = lado;
      S.orientacion = lado;
      el.app.classList.add('prueba');
    }
  }
  const recuperada = !S.prueba && recuperar();
  colocarCasillas();
  pintarAvatares();
  pintar({ animar: false });
  pintarPuntos();
  if (!S.prueba && !recuperada) abrirNueva();

  motor.iniciar().then(() => {
    motorListo = true;
    pintar({ animar: false });
    if (!S.terminado && S.juego.turn() !== S.jugador) pedirMotor();
  }, mostrarErrorMotor);
}

// el diálogo de nueva partida cambia el lado: refresca avatares al cerrarse
$('#dlgNueva').addEventListener('close', pintarAvatares);

arrancar();
