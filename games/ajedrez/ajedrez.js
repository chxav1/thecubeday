/*
 * The Cube Games · Ajedrez contra Quim
 * ------------------------------------
 * - Reglas: chess.js (lib/chess.js)
 * - Motor: Stockfish 19 lite (WebAssembly) en un Web Worker, a máxima fuerza. En la interfaz el rival
 *   es siempre "Quim"; el crédito del motor (GPLv3) está en el pie de página.
 * - Tablero propio: clic o arrastre (pointer events, vale para táctil), piezas SVG vectoriales en línea,
 *   animaciones con transform, premovidas en cola, flechas y marcas con el botón derecho, coronación con
 *   selector, revisión de jugadas, partida guardada en localStorage (al recargar se sigue).
 * - Quim comenta la partida (quim.js) y su evaluación del motor clasifica tus jugadas.
 * - Puntos con window.CubePuntos (games/comun/puntos.js): ganar suma, perder o abandonar resta 5,
 *   tablas no cambian nada. No se puede empezar otra partida con una en marcha: solo abandonando.
 *
 * Para pruebas: ?fen=<FEN> empieza desde esa posición (no da ni quita puntos y no se guarda).
 *               &lado=b para jugar con negras en esa posición.
 */
import { Chess } from './lib/chess.js';
import { urlsPiezas, spritePiezas, svgUso, mascarasFigurinas } from './piezas.js';
import { sonido } from './sonido.js';
import { avatarQuim, avatarJugador, banderaVenezuela, Bolsa } from './quim.js';

const $ = (s) => document.querySelector(s);
const CLAVE_PARTIDA = 'cube_ajedrez_partida_v1';
const CLAVE_TEMA = 'cube_ajedrez_tema_v2';
const MOTOR_URL = '/games/ajedrez/engine/stockfish-19-lite-single.js';
const COLUMNAS = 'abcdefgh';
const NOMBRE = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const INICIALES = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const reducido = matchMedia('(prefers-reduced-motion: reduce)');
const escritorio = matchMedia('(min-width: 900px)');
const durAnim = () => (reducido.matches ? 0 : 160);
// separador de miles siempre (es-ES no lo pone en números de 4 cifras)
const fmt = (n) => String(Math.round(Math.abs(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const conSigno = (n) => (n < 0 ? '\u2212' : '+') + fmt(n);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const params = new URLSearchParams(location.search);
const FEN_PRUEBA = params.get('fen');

// ---------------------------------------------------------------- piezas: sprite vectorial + iconos
document.body.insertAdjacentHTML('afterbegin', spritePiezas());
const URLS = urlsPiezas();
{
  const figs = mascarasFigurinas();
  const css =
    Object.entries(URLS).map(([k, u]) => `.pz-${k}{background-image:url("${u}")}`).join('\n') +
    '\n' +
    Object.entries(figs).map(([k, u]) => `.fig-${k}{--m:url("${u}")}`).join('\n');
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
  legales: [], // destinos de la pieza elegida ({ to, flags? })
  estado: 'espera', // 'espera' (sin partida) | 'jugando' | 'fin'
  terminado: null, // { resultado, motivo }
  premiada: false,
  prueba: false,
  pensando: false,
  tokenMotor: 0,
  promo: null,
  foco: 'e2',
  premoves: [], // cola de { from, to, promotion }
  evalPrevio: null, // evaluación de Quim (cp, su punto de vista) tras su última jugada
  mateDicho: false,
  finalDicho: false,
};

const el = {
  app: $('#app'),
  tablero: $('#tablero'),
  casillas: $('#casillas'),
  piezas: $('#piezas'),
  flechas: $('#flechas'),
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
  nueva: $('#btnNueva'),
  globoZona: $('#globoZona'),
  globo: $('#globo'),
  globoTexto: $('#globoTexto'),
};

const enVivo = () => S.ply === S.movs.length;
const rivalDe = (c) => (c === 'w' ? 'b' : 'w');

// ---------------------------------------------------------------- tamaño del tablero (píxeles enteros)
function medir() {
  const w = document.documentElement.clientWidth;
  const h = window.innerHeight;
  let t;
  let panel = 400;
  if (w >= 900) {
    panel = w >= 1300 ? 420 : w >= 1100 ? 380 : 330;
    const libreW = w - panel - 16 - 48;
    const libreH = h - 48 - 104 - 8 - 36; // barra, dos jugadores, márgenes, pie
    t = Math.floor(Math.min(libreW, libreH, 1000) / 8) * 8; // casillas de píxeles enteros
  } else {
    const libreH = h - 48 - 104 - 62 - 36 - 64; // barra, jugadores, globo, jugadas, mandos
    t = Math.min(w, Math.max(libreH, Math.min(w, 300)));
    t = t >= w ? w : Math.floor(t / 8) * 8;
  }
  t = Math.max(200, t);
  const r = document.documentElement.style;
  r.setProperty('--tam', t + 'px');
  r.setProperty('--panel-ancho', panel + 'px');
}
medir();
addEventListener('resize', medir);

// ---------------------------------------------------------------- geometría
function colFila(sq) {
  const f = COLUMNAS.indexOf(sq[0]);
  const r = Number(sq[1]) - 1;
  return S.orientacion === 'w' ? [f, 7 - r] : [7 - f, r];
}
function sqDe(col, fila) {
  if (col < 0 || col > 7 || fila < 0 || fila > 7) return null;
  return S.orientacion === 'w' ? COLUMNAS[col] + (8 - fila) : COLUMNAS[7 - col] + (fila + 1);
}
function sqEnPunto(x, y, r = el.tablero.getBoundingClientRect()) {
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
const marcoHover = document.createElement('div');
marcoHover.className = 'marco-hover';
marcoHover.hidden = true;
el.tablero.append(marcoHover);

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

// ---------------------------------------------------------------- capa de piezas
let piezas = new Map(); // sq -> elemento

function crearPieza(code, sq) {
  const p = document.createElement('div');
  p.className = 'pz';
  p.dataset.code = code;
  p.innerHTML = svgUso(code);
  p.style.transform = transformDe(sq);
  el.piezas.append(p);
  return p;
}
function cambiarCodigo(p, code) {
  p.dataset.code = code;
  p.querySelector('use').setAttribute('href', '#pz-' + code);
}

function moverElemento(p, sq, animar) {
  clearTimeout(p._t);
  if (!animar || !durAnim()) {
    p.style.transition = 'none';
    p.style.transform = transformDe(sq);
    p.classList.remove('moviendo');
    p.offsetWidth; // aplica la posición antes de devolver la transición (solo en este elemento)
    p.style.transition = '';
    return;
  }
  p.classList.add('moviendo');
  p.style.transform = transformDe(sq);
  p._t = setTimeout(() => p.classList.remove('moviendo'), durAnim() + 40);
}

function quitarPieza(p, animar) {
  if (!animar || !durAnim()) { p.remove(); return; }
  p.classList.add('saliendo');
  setTimeout(() => p.remove(), durAnim() + 160);
}

function posicionComo(chess) {
  const m = new Map();
  for (const fila of chess.board()) for (const c of fila) if (c) m.set(c.square, c.color + c.type);
  return m;
}

/**
 * Pone la capa de piezas igual que `objetivo` (Map sq -> code).
 * `pistas` son pares [desde, hasta] que se emparejan primero (la jugada, la torre del enroque...),
 * así una coronación no "roba" otra dama del tablero. `instantaneas` no se animan (pieza soltada).
 * La pieza que se está arrastrando no se toca.
 */
function sincronizar(objetivo, { animar = true, pistas = [], instantaneas = [] } = {}) {
  const libres = new Map(piezas);
  const pendientes = new Map(objetivo);
  const nuevas = new Map();
  const arrastrada = drag && drag.activo ? drag.p : null;
  const asignar = (p, desde, hasta, code) => {
    libres.delete(desde);
    pendientes.delete(hasta);
    if (p.dataset.code !== code) cambiarCodigo(p, code);
    if (p !== arrastrada && (desde !== hasta || instantaneas.includes(hasta))) {
      moverElemento(p, hasta, animar && !instantaneas.includes(hasta));
    }
    nuevas.set(hasta, p);
  };
  for (const [d, h] of pistas) {
    const p = libres.get(d);
    if (p && pendientes.has(h)) asignar(p, d, h, pendientes.get(h));
  }
  for (const [sq, code] of [...pendientes]) {
    const p = libres.get(sq);
    if (p && p.dataset.code === code) asignar(p, sq, sq, code);
  }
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
  for (const [, p] of libres) quitarPieza(p, animar);
  piezas = nuevas;
}

function reposicionarTodo() {
  for (const [sq, p] of piezas) moverElemento(p, sq, false);
}

// ---------------------------------------------------------------- premovidas
/** Mueve piezas en un mapa sin comprobar reglas (para ver cómo quedará tras las premovidas). */
function aplicarEnMapa(m, pm) {
  let code = m.get(pm.from);
  if (!code) return;
  m.delete(pm.from);
  const df = COLUMNAS.indexOf(pm.to[0]) - COLUMNAS.indexOf(pm.from[0]);
  if (code[1] === 'k' && Math.abs(df) === 2) {
    const fila = pm.from[1];
    const [rd, rh] = df > 0 ? ['h' + fila, 'f' + fila] : ['a' + fila, 'd' + fila];
    const torre = m.get(rd);
    if (torre) { m.delete(rd); m.set(rh, torre); }
  }
  if (code[1] === 'p' && (pm.to[1] === '8' || pm.to[1] === '1')) code = code[0] + (pm.promotion || 'q');
  m.set(pm.to, code);
}

function posicionVisible(ch) {
  const m = posicionComo(ch);
  if (enVivo() && S.premoves.length) for (const pm of S.premoves) aplicarEnMapa(m, pm);
  return m;
}

/** Casillas a las que se puede premover una pieza (geometría; la legalidad se mira al ejecutarla). */
function destinosPremove(sq, m) {
  const code = m.get(sq);
  if (!code) return [];
  const color = code[0];
  const tipo = code[1];
  const f0 = COLUMNAS.indexOf(sq[0]);
  const r0 = Number(sq[1]) - 1;
  const out = new Set();
  const casillaEn = (f, r) => (f >= 0 && f < 8 && r >= 0 && r < 8 ? COLUMNAS[f] + (r + 1) : null);
  const propia = (s) => { const c = m.get(s); return c && c[0] === color; };
  const saltos = (lista) => { for (const [df, dr] of lista) { const s = casillaEn(f0 + df, r0 + dr); if (s && !propia(s)) out.add(s); } };
  const rayos = (dirs) => {
    for (const [df, dr] of dirs) {
      for (let k = 1; k < 8; k++) {
        const s = casillaEn(f0 + df * k, r0 + dr * k);
        if (!s || propia(s)) break;
        out.add(s);
      }
    }
  };
  const RECTAS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  if (tipo === 'n') saltos([[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]);
  else if (tipo === 'b') rayos(DIAG);
  else if (tipo === 'r') rayos(RECTAS);
  else if (tipo === 'q') rayos(RECTAS.concat(DIAG));
  else if (tipo === 'k') {
    saltos(RECTAS.concat(DIAG));
    const fila = color === 'w' ? '1' : '8';
    if (sq === 'e' + fila) {
      let der = { k: true, q: true };
      try { der = S.juego.getCastlingRights(color); } catch (e) { /* versión sin esa función */ }
      if (der.k && m.get('h' + fila) === color + 'r') out.add('g' + fila);
      if (der.q && m.get('a' + fila) === color + 'r') out.add('c' + fila);
    }
  } else if (tipo === 'p') {
    const dir = color === 'w' ? 1 : -1;
    const s1 = casillaEn(f0, r0 + dir);
    if (s1 && !propia(s1)) {
      out.add(s1);
      const inicio = color === 'w' ? 1 : 6;
      const s2 = casillaEn(f0, r0 + 2 * dir);
      if (r0 === inicio && s2 && !propia(s2) && !propia(s1)) out.add(s2);
    }
    for (const df of [-1, 1]) { const s = casillaEn(f0 + df, r0 + dir); if (s && !propia(s)) out.add(s); }
  }
  return [...out].map((to) => ({ to, flags: '' }));
}

function agregarPremove(desde, hasta, animar) {
  const m = posicionVisible(S.juego);
  const code = m.get(desde);
  const pm = { from: desde, to: hasta };
  if (code && code[1] === 'p' && (hasta[1] === '8' || hasta[1] === '1')) pm.promotion = 'q';
  S.premoves.push(pm);
  S.sel = null;
  S.legales = [];
  pintar({ animar, instantaneas: animar ? [] : [hasta], pistas: [[desde, hasta]] });
  sonido.play('premove');
  anunciar(`Premovida: ${desde} a ${hasta}`);
}

function cancelarPremoves() {
  if (!S.premoves.length) return false;
  S.premoves = [];
  S.sel = null;
  S.legales = [];
  pintar({ animar: true });
  anunciar('Premovidas canceladas');
  return true;
}

function ejecutarPremove() {
  if (!S.premoves.length || S.estado !== 'jugando' || S.juego.turn() !== S.jugador || S.promo) return;
  const pm = S.premoves.shift();
  const ok = S.juego.moves({ square: pm.from, verbose: true }).find((x) => x.to === pm.to);
  if (!ok) {
    // si una premovida ya no es legal, se descarta toda la cola
    S.premoves = [];
    pintar({ animar: true });
    anunciar('Premovida no válida: se cancela');
    return;
  }
  if (!enVivo()) S.ply = S.movs.length;
  jugar({ from: pm.from, to: pm.to, promotion: ok.promotion ? pm.promotion || 'q' : undefined }, { animar: true });
}

// ---------------------------------------------------------------- pintar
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

function pintar({ animar = true, mv = null, inverso = false, instantaneas = [], pistas = [] } = {}) {
  const ch = chessEnPly(S.ply);
  const vis = posicionVisible(ch);
  sincronizar(vis, { animar, pistas: (mv ? pistasDe(mv, inverso) : []).concat(pistas), instantaneas });
  if (drag && drag.activo && ![...piezas.values()].includes(drag.p)) terminarArrastre();
  pintarMarcas(ch, vis);
  pintarCapturas(ch);
  pintarLista();
  pintarEstado();
}

function modo() {
  if (S.estado !== 'jugando' || S.promo || motorError) return null;
  return S.juego.turn() === S.jugador ? 'mover' : 'premover';
}

function pintarMarcas(ch, vis) {
  const ultimo = S.ply > 0 ? S.movs[S.ply - 1] : null;
  const destinos = new Map(S.legales.map((m) => [m.to, m]));
  const jaqueSq = ch.inCheck() ? reyDe(ch, ch.turn()) : null;
  const vivo = enVivo();
  const pre = new Set();
  if (vivo) for (const pm of S.premoves) { pre.add(pm.from); pre.add(pm.to); }
  const md = vivo ? modo() : null;
  for (const sq in casilla) {
    const b = casilla[sq];
    const code = vis.get(sq);
    const destino = vivo && destinos.get(sq);
    const ep = destino && (destino.flags || '').includes('e');
    const marca = marcas.casillas.get(sq);
    b.classList.toggle('ultimo', !!ultimo && (ultimo.from === sq || ultimo.to === sq));
    b.classList.toggle('sel', vivo && S.sel === sq);
    b.classList.toggle('premove', pre.has(sq));
    b.classList.toggle('jaque', jaqueSq === sq);
    b.classList.toggle('marcada', !!marca);
    if (marca) b.dataset.marca = marca; else delete b.dataset.marca;
    b.classList.toggle('destino', !!destino && !code && !ep);
    b.classList.toggle('captura', !!destino && (!!code || ep));
    b.classList.toggle('propia', !!md && !!code && code[0] === S.jugador);
    let txt = `${sq}, ${code ? nombrePieza(code) : 'vacía'}`;
    if (vivo && S.sel === sq) txt += ', seleccionada';
    if (destino) txt += md === 'premover' ? ', puedes premover aquí' : ', puedes mover aquí';
    if (jaqueSq === sq) txt += ', en jaque';
    b.setAttribute('aria-label', txt);
  }
}

function nombrePieza(code) {
  const fem = code[1] === 'r' || code[1] === 'q';
  return `${NOMBRE[code[1]]} ${code[0] === 'w' ? (fem ? 'blanca' : 'blanco') : fem ? 'negra' : 'negro'}`;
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
  const html = (color) => {
    let h = '';
    for (const t of ['p', 'b', 'n', 'r', 'q']) {
      const n = Math.max(0, INICIALES[t] - cuenta[color][t]);
      if (n) h += `<span class="cap-grupo">${`<i class="cap pz-${color}${t}"></i>`.repeat(n)}</span>`;
    }
    return h;
  };
  const yo = S.jugador;
  const ventajaYo = yo === 'w' ? material : -material;
  el.capYo.innerHTML = html(rivalDe(yo)) + (ventajaYo > 0 ? `<span class="cap-dif">+${ventajaYo}</span>` : '');
  el.capRival.innerHTML = html(yo) + (ventajaYo < 0 ? `<span class="cap-dif">+${-ventajaYo}</span>` : '');
}

// SAN con figuritas (huecas para blancas, macizas para negras)
function sanHtml(mv) {
  const fig = (t) => `<i class="fig fig-${mv.color}${t.toLowerCase()}" aria-hidden="true"></i>`;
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
    if (cont.scrollWidth > cont.clientWidth + 2) cont.scrollLeft += br.left - cr.left - (cr.width - br.width) / 2;
    else if (br.top < cr.top) cont.scrollTop -= cr.top - br.top + 6;
    else if (br.bottom > cr.bottom) cont.scrollTop += br.bottom - cr.bottom + 6;
  } else if (S.ply === n) {
    cont.scrollTop = cont.scrollHeight;
    cont.scrollLeft = cont.scrollWidth;
  }
}

function pintarEstado() {
  const jugando = S.estado === 'jugando';
  const turnoQuim = jugando && S.juego.turn() !== S.jugador;
  let rival = '';
  if (!motorListo && !motorError && S.estado !== 'fin') rival = '<span class="chip">Preparando</span>';
  else if (turnoQuim) rival = '<span class="chip chip-pensando">Pensando</span>';
  el.estadoRival.innerHTML = rival;
  let yo = '';
  if (jugando) {
    if (!enVivo()) yo = '<span class="chip">Revisando</span>';
    else if (!turnoQuim) yo = '<span class="chip chip-activo">Te toca</span>';
    else if (S.premoves.length) yo = `<span class="chip">${S.premoves.length} premovida${S.premoves.length > 1 ? 's' : ''}</span>`;
  }
  el.estadoYo.innerHTML = yo;
  el.app.dataset.estado = S.estado;
  el.app.classList.toggle('revisando', !enVivo());
  el.app.classList.toggle('terminada', S.estado === 'fin');

  if (S.terminado) {
    const t = { victoria: 'Has ganado', tablas: 'Tablas', derrota: 'Ha ganado Quim' }[S.terminado.resultado];
    el.resultadoLinea.innerHTML = `<strong>${t}</strong> ${S.terminado.motivo}`;
    el.resultadoLinea.dataset.resultado = S.terminado.resultado;
    el.resultadoLinea.hidden = false;
  } else el.resultadoLinea.hidden = true;
  // con una partida en marcha no se puede empezar otra: solo abandonar
  el.nueva.hidden = jugando;
  el.abandonar.hidden = !jugando;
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
  el.panelHoy.textContent = S.prueba ? 'Modo prueba: esta partida no suma ni resta puntos' : `Hoy has ganado ${fmt(P.hoy('ajedrez'))} de ${fmt(tope)} pts posibles`;
}

function pintarReglas() {
  const P = window.CubePuntos;
  if (!P) return;
  const t = P.REGLAS.ajedrez.tipos;
  const fila = (txt, n) => `<div><dt>${txt}</dt><dd class="${n < 0 ? 'negativo' : ''}">${conSigno(n)}</dd></div>`;
  $('#reglas').innerHTML =
    fila('Ganar', t.victoria.puntos) +
    fila('Perder o abandonar', t.derrota.puntos) +
    `<div><dt>Tablas</dt><dd>0</dd></div>`;
  $('#notaReglas').textContent =
    `Ganar: ${conSigno(t.victoria.puntos)} puntos. Perder o abandonar: ${conSigno(t.derrota.puntos)}. Tablas: 0. ` +
    'Una vez empezada, la partida solo se puede dejar abandonando.';
}

// ---------------------------------------------------------------- selección y jugadas
function destinosDe(sq, md) {
  if (md === 'mover') return S.juego.moves({ square: sq, verbose: true });
  if (md === 'premover') return destinosPremove(sq, posicionVisible(S.juego));
  return [];
}
function piezaPara(sq, md) {
  if (md === 'mover') { const p = S.juego.get(sq); return p ? p.color + p.type : null; }
  if (md === 'premover') return posicionVisible(S.juego).get(sq) || null;
  return null;
}
function seleccionar(sq, md) {
  S.sel = sq;
  S.legales = destinosDe(sq, md);
  const ch = chessEnPly(S.ply);
  pintarMarcas(ch, posicionVisible(ch));
}
function deseleccionar() {
  if (!S.sel && !S.legales.length) return;
  S.sel = null;
  S.legales = [];
  const ch = chessEnPly(S.ply);
  pintarMarcas(ch, posicionVisible(ch));
}
const esDestino = (sq) => S.legales.some((m) => m.to === sq);

function intentarMover(desde, hasta, animar) {
  if (modo() !== 'mover') return false;
  const cands = S.juego.moves({ square: desde, verbose: true }).filter((m) => m.to === hasta);
  if (!cands.length) return false;
  if (cands.some((m) => m.promotion)) { abrirPromo(desde, hasta, animar); return true; }
  jugar({ from: desde, to: hasta }, { animar });
  return true;
}

/** Acción de clic/Intro en una casilla. Devuelve true si deja una pieza propia elegida (para arrastrar). */
function accionCasilla(sq) {
  if (volverAlVivo()) return false;
  const md = modo();
  if (!md) { deseleccionar(); return false; }
  if (S.sel && sq !== S.sel && esDestino(sq)) {
    if (md === 'mover') intentarMover(S.sel, sq, true);
    else agregarPremove(S.sel, sq, true);
    return false;
  }
  const code = piezaPara(sq, md);
  if (code && code[0] === S.jugador) {
    if (S.sel !== sq) seleccionar(sq, md);
    return true;
  }
  deseleccionar();
  // clic en una casilla vacía (o del rival) cancela las premovidas
  cancelarPremoves();
  return false;
}

function jugar(m, { animar = true, motor = false } = {}) {
  let mv;
  try { mv = S.juego.move(m); } catch (e) { mv = null; }
  if (!mv) { if (!motor) sonido.play('ilegal'); return null; }
  S.movs = S.juego.history({ verbose: true });
  S.ply = S.movs.length;
  // si eligió pieza mientras Quim pensaba, al llegar su turno se le recalculan las jugadas legales
  const seguir = motor && S.sel && !S.premoves.length && S.juego.get(S.sel) && S.juego.get(S.sel).color === S.jugador;
  if (seguir) S.legales = S.juego.moves({ square: S.sel, verbose: true });
  else { S.sel = null; S.legales = []; }
  pintar({ animar, mv, instantaneas: animar ? [] : [mv.to] });
  sonarJugada(mv);
  anunciar(motor ? `Quim: ${sanHablado(mv)}` : `Tú: ${sanHablado(mv)}`);
  guardar();
  if (comprobarFin()) return mv;
  if (motor) {
    if (S.premoves.length) setTimeout(ejecutarPremove, 50);
    else esperarJugador();
  } else {
    alJugarTu(mv);
    pedirMotor();
  }
  return mv;
}

function sonarJugada(mv) {
  if (S.juego.inCheck()) sonido.play('jaque');
  else if (mv.promotion) sonido.play('coronar');
  else if (mv.captured) sonido.play('capturar');
  else if (mv.flags.includes('k') || mv.flags.includes('q')) sonido.play('enroque');
  else sonido.play(mv.color === S.jugador ? 'mover' : 'rival');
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
  el.promo.innerHTML =
    `<div class="promo-col" style="left:${c * 12.5}%;${haciaAbajo ? 'top:0' : 'bottom:0'};flex-direction:${haciaAbajo ? 'column' : 'column-reverse'}">` +
    ['q', 'n', 'r', 'b'].map((t) => `<button type="button" class="promo-op" data-t="${t}" aria-label="Coronar ${NOMBRE[t]}">${svgUso(color + t)}</button>`).join('') +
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
  if (e.button !== 0) return;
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

// ---------------------------------------------------------------- flechas y marcas (botón derecho)
const marcas = { flechas: new Map(), casillas: new Map() };
const COLOR_MARCA = { naranja: 'rgb(255,170,0)', verde: 'rgb(159,207,63)', rojo: 'rgb(248,85,63)', azul: 'rgb(72,193,249)' };
let trazo = null; // flecha que se está dibujando

function colorDe(e, base) {
  if (e.shiftKey) return 'verde';
  if (e.altKey) return 'azul';
  if (e.ctrlKey || e.metaKey) return 'rojo';
  return base;
}
const centro = (sq) => { const [c, f] = colFila(sq); return [c + 0.5, f + 0.5]; };

function svgFlecha(desde, hasta, color, extra = '') {
  const [x1, y1] = centro(desde);
  const [x2, y2] = centro(hasta);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const caballo = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1);
  const ANCHO = 0.2;
  const CAB_ANCHO = 0.5;
  const CAB_LARGO = 0.42;
  // los caballos: flecha en L (primero el tramo largo)
  const esquina = caballo ? (Math.abs(dx) === 2 ? [x2, y1] : [x1, y2]) : null;
  const [ax, ay] = esquina || [x1, y1];
  const largo = Math.hypot(x2 - ax, y2 - ay);
  const ux = (x2 - ax) / largo;
  const uy = (y2 - ay) / largo;
  const bx = x2 - ux * CAB_LARGO;
  const by = y2 - uy * CAB_LARGO;
  const nx = -uy * (CAB_ANCHO / 2);
  const ny = ux * (CAB_ANCHO / 2);
  const r = (n) => +n.toFixed(3);
  const tramo = esquina ? `M${r(x1)} ${r(y1)}L${r(ax)} ${r(ay)}L${r(bx)} ${r(by)}` : `M${r(x1)} ${r(y1)}L${r(bx)} ${r(by)}`;
  return (
    `<g opacity=".8" ${extra}>` +
    `<path d="${tramo}" fill="none" stroke="${COLOR_MARCA[color]}" stroke-width="${ANCHO}" stroke-linejoin="miter" stroke-linecap="butt"/>` +
    `<polygon points="${r(bx + nx)},${r(by + ny)} ${r(x2)},${r(y2)} ${r(bx - nx)},${r(by - ny)}" fill="${COLOR_MARCA[color]}"/>` +
    `</g>`
  );
}

function pintarFlechas() {
  let h = '';
  for (const f of marcas.flechas.values()) h += svgFlecha(f.desde, f.hasta, f.color);
  if (trazo && trazo.hasta && trazo.hasta !== trazo.desde) h += svgFlecha(trazo.desde, trazo.hasta, trazo.color);
  el.flechas.innerHTML = h;
}

function limpiarMarcas() {
  if (!marcas.flechas.size && !marcas.casillas.size) return;
  marcas.flechas.clear();
  marcas.casillas.clear();
  pintarFlechas();
  const ch = chessEnPly(S.ply);
  pintarMarcas(ch, posicionVisible(ch));
}

function acabarTrazo(sq) {
  const t = trazo;
  trazo = null;
  if (!t) return;
  if (sq && sq === t.desde) {
    const color = t.colorCasilla;
    if (marcas.casillas.get(sq) === color) marcas.casillas.delete(sq);
    else marcas.casillas.set(sq, color);
    const ch = chessEnPly(S.ply);
    pintarMarcas(ch, posicionVisible(ch));
  } else if (sq) {
    const k = t.desde + sq;
    const ya = marcas.flechas.get(k);
    if (ya && ya.color === t.color) marcas.flechas.delete(k);
    else marcas.flechas.set(k, { desde: t.desde, hasta: sq, color: t.color });
  }
  pintarFlechas();
}

// ---------------------------------------------------------------- ratón y táctil
let drag = null;

function volverAlVivo() {
  if (enVivo()) return false;
  S.ply = S.movs.length;
  pintar({ animar: true });
  return true;
}

function ponerMarco(sq) {
  if (!sq) { marcoHover.hidden = true; return; }
  marcoHover.hidden = false;
  marcoHover.style.transform = transformDe(sq);
}

function empezarArrastre() {
  drag.activo = true;
  drag.r = el.tablero.getBoundingClientRect();
  if (!drag.p) return;
  drag.fantasma = crearPieza(drag.p.dataset.code, drag.sq);
  drag.fantasma.classList.add('fantasma');
  drag.p.classList.remove('moviendo');
  drag.p.classList.add('arrastrando');
}

function moverArrastre(x, y) {
  if (!drag.p) return;
  const tam = drag.r.width / 8;
  drag.p.style.transform = `translate(${x - drag.r.left - tam / 2}px, ${y - drag.r.top - tam / 2}px)`;
  const sq = sqEnPunto(x, y, drag.r);
  if (sq !== drag.encima) { drag.encima = sq; ponerMarco(sq); }
}

function terminarArrastre() {
  if (!drag) return null;
  const d = drag;
  drag = null;
  ponerMarco(null);
  if (d.fantasma) d.fantasma.remove();
  if (d.p) d.p.classList.remove('arrastrando');
  return d;
}

el.tablero.addEventListener('pointerdown', (e) => {
  if (S.promo) return;
  sonido.desbloquear();
  const sq = sqEnPunto(e.clientX, e.clientY);
  if (e.button === 2) {
    e.preventDefault();
    // botón derecho: suelta lo que se arrastra, cancela premovidas o empieza una flecha/marca
    if (drag) {
      const d = terminarArrastre();
      if (d && d.activo && d.p) moverElemento(d.p, d.sq, true);
      return;
    }
    if (cancelarPremoves()) return;
    deseleccionar();
    if (!sq) return;
    trazo = { desde: sq, hasta: sq, color: colorDe(e, 'naranja'), colorCasilla: colorDe(e, 'rojo'), id: e.pointerId };
    try { el.tablero.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
    return;
  }
  if (e.button !== 0) return;
  limpiarMarcas();
  if (!sq) return;
  enfocar(sq, false);
  const habiaSel = S.sel;
  const elegida = accionCasilla(sq);
  if (!elegida) { e.preventDefault(); return; }
  e.preventDefault();
  drag = { sq, p: piezas.get(sq), x0: e.clientX, y0: e.clientY, activo: false, yaSel: habiaSel === sq, id: e.pointerId, r: null, encima: null, fantasma: null };
  try { el.tablero.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
});

el.tablero.addEventListener('pointermove', (e) => {
  if (trazo && e.pointerId === trazo.id) {
    const sq = sqEnPunto(e.clientX, e.clientY);
    if (sq && sq !== trazo.hasta) { trazo.hasta = sq; pintarFlechas(); }
    return;
  }
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.activo) {
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (dx * dx + dy * dy < 9) return;
    empezarArrastre();
  }
  moverArrastre(e.clientX, e.clientY);
});

function soltar(e, cancelar) {
  if (trazo && e.pointerId === trazo.id) {
    acabarTrazo(cancelar ? null : sqEnPunto(e.clientX, e.clientY));
    return;
  }
  if (!drag || e.pointerId !== drag.id) return;
  const d = terminarArrastre();
  if (!d.activo) {
    // clic sin arrastrar sobre la pieza ya elegida: se suelta
    if (d.yaSel && !cancelar) deseleccionar();
    return;
  }
  const hasta = cancelar ? null : sqEnPunto(e.clientX, e.clientY);
  const md = modo();
  if (hasta && hasta !== d.sq && md) {
    // el turno puede haber cambiado mientras se arrastraba: se recalculan los destinos
    S.legales = destinosDe(d.sq, md);
    if (esDestino(hasta)) {
      if (d.p) moverElemento(d.p, hasta, false);
      if (md === 'mover') intentarMover(d.sq, hasta, false);
      else agregarPremove(d.sq, hasta, false);
      return;
    }
  }
  // vuelta a su casilla (animada)
  if (d.p) moverElemento(d.p, d.sq, true);
  if (hasta && hasta !== d.sq) sonido.play('ilegal');
  const ch = chessEnPly(S.ply);
  pintarMarcas(ch, posicionVisible(ch));
}
el.tablero.addEventListener('pointerup', (e) => soltar(e, false));
el.tablero.addEventListener('pointercancel', (e) => soltar(e, true));
el.tablero.addEventListener('lostpointercapture', (e) => {
  if ((drag && drag.activo && e.pointerId === drag.id) || (trazo && e.pointerId === trazo.id)) soltar(e, true);
});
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
    const habia = S.sel;
    const elegida = accionCasilla(sq);
    if (elegida && habia === sq) deseleccionar();
  } else if (e.key === 'Escape') {
    deseleccionar();
    cancelarPremoves();
  }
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
  else if (mv.promotion) sonido.play('coronar');
  else if (mv.captured) sonido.play('capturar');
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

// ---------------------------------------------------------------- motor (Web Worker)
class Motor {
  constructor(url) {
    this.url = url;
    this.w = null;
    this.listo = null;
    this.espera = null;
    this.ignorar = 0;
    this.score = null;
  }
  iniciar() {
    if (this.listo) return this.listo;
    this.listo = new Promise((res, rej) => {
      let w;
      try { w = new Worker(this.url); } catch (e) { rej(e); return; }
      this.w = w;
      let fase = 'uci';
      const t = setTimeout(() => rej(new Error('Tarda demasiado en cargar.')), 30000);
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
        } else if (linea.startsWith('info') && this.ignorar === 0 && this.espera) {
          // evaluación desde el punto de vista del que mueve (Quim): "score cp 35" o "score mate 3"
          const m = / score (cp|mate) (-?\d+)/.exec(linea);
          if (m && !/ (lower|upper)bound/.test(linea)) {
            const v = Number(m[2]);
            this.score = m[1] === 'mate' ? (v > 0 ? 10000 - v : -10000 - v) : v;
          }
        } else if (linea.startsWith('bestmove')) {
          if (this.ignorar > 0) { this.ignorar--; return; }
          const r = this.espera;
          this.espera = null;
          if (r) r({ uci: linea.split(/\s+/)[1] || null, score: this.score });
        }
      };
      w.onerror = (e) => {
        clearTimeout(t);
        if (e && e.preventDefault) e.preventDefault();
        rej(new Error((e && e.message) || 'Este navegador no ha podido arrancarlo.'));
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
      this.score = null;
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
  if (S.estado !== 'jugando' || S.juego.turn() === S.jugador || !motorListo) return;
  const token = ++S.tokenMotor;
  S.pensando = true;
  pararEspera();
  if (!Q.tCara) ponerCara('pensando');
  pintarEstado();
  const t0 = performance.now();
  let res = null;
  try {
    res = await motor.mejorJugada(S.juego.fen(), tiempoPensar());
  } catch (e) {
    mostrarErrorMotor(e);
    return;
  }
  if (token !== S.tokenMotor) return;
  const resto = 450 - (performance.now() - t0);
  if (resto > 0) await esperar(resto);
  if (token !== S.tokenMotor) return;
  S.pensando = false;
  const uci = res && res.uci;
  if (!uci || uci === '(none)') { pintarEstado(); return; }
  const clasif = clasificar(res.score);
  if (S.promo) cerrarPromo('x');
  if (!enVivo()) { S.ply = S.movs.length; pintar({ animar: false }); }
  const mvTu = S.movs[S.movs.length - 1] || null;
  const mv = jugar({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined }, { animar: true, motor: true });
  if (mv && S.estado === 'jugando') comentarJugada(mvTu && mvTu.color === S.jugador ? mvTu : null, mv, clasif);
  else if (Q.cara === 'pensando') ponerCara('neutral');
}

/** Compara la evaluación de Quim antes y después de tu jugada (lo que tú ganas, él lo pierde). */
function clasificar(score) {
  const out = { tipo: null, mate: false };
  if (score == null) return out;
  const lim = (x) => Math.max(-1500, Math.min(1500, x));
  if (S.evalPrevio != null) {
    const delta = lim(score) - lim(S.evalPrevio);
    if (delta >= 250) out.tipo = 'error';
    else if (delta >= 120) out.tipo = 'imprecision';
    else if (delta <= -150) out.tipo = 'buena';
  }
  if (score >= 9000 && !S.mateDicho) { out.mate = true; S.mateDicho = true; }
  S.evalPrevio = score;
  return out;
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

// ---------------------------------------------------------------- Quim comenta
const bolsa = new Bolsa();
const Q = { ultimoPly: -99, cara: 'neutral', tCara: null, tEspera: null };
const avataresQuim = () => document.querySelectorAll('.quim[data-cara]:not(#avatarNueva):not(#avatarFin)');

function ponerCara(cara, ms = 0) {
  clearTimeout(Q.tCara);
  Q.tCara = null;
  if (cara !== Q.cara) {
    Q.cara = cara;
    for (const a of avataresQuim()) {
      a.dataset.cara = cara;
      if (!reducido.matches) {
        const s = a.querySelector('svg');
        if (s && s.animate) s.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
      }
    }
  }
  if (ms) Q.tCara = setTimeout(() => { Q.tCara = null; ponerCara(S.pensando ? 'pensando' : 'neutral'); }, ms);
}

function mostrarComentario(texto, cara, ms = 7000) {
  el.globoTexto.textContent = texto;
  if (!reducido.matches && el.globo.animate) {
    el.globo.animate(
      [{ opacity: 0, transform: 'translateY(6px) scale(0.97)' }, { opacity: 1, transform: 'none' }],
      { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
    );
  }
  ponerCara(cara, ms);
}

/** prioridad 3: siempre · 2: se salta la pausa entre comentarios · 1: respeta la pausa (4 medias jugadas) */
function decir(clave, { prioridad = 1, ms = 7000 } = {}) {
  if (prioridad < 2 && S.movs.length - Q.ultimoPly < 4) return false;
  const f = bolsa.sacar(clave);
  if (!f) return false;
  Q.ultimoPly = S.movs.length;
  mostrarComentario(f.texto, f.cara, ms);
  return true;
}

function esFinal(ch) {
  let piezasMayores = 0;
  let damas = 0;
  for (const fila of ch.board()) for (const c of fila) {
    if (!c || c.type === 'k' || c.type === 'p') continue;
    piezasMayores++;
    if (c.type === 'q') damas++;
  }
  return piezasMayores <= 4 || (damas === 0 && piezasMayores <= 6);
}

function alJugarTu(mv) {
  pararEspera();
  const mias = S.movs.filter((m) => m.color === S.jugador).length;
  if (mias === 1) {
    let clave = 'apertura';
    if (S.jugador === 'w' && !S.inicial) {
      if (mv.san === 'e4') clave = 'aperturaE4';
      else if (mv.san === 'd4') clave = 'aperturaD4';
      else if (mv.san === 'c4') clave = 'aperturaC4';
      else if (mv.piece === 'n') clave = 'aperturaCaballo';
    }
    decir(clave, { prioridad: 3 });
  }
}

function comentarJugada(mvTu, mvQuim, clasif) {
  const valor = (mv) => (mv && mv.captured ? VALOR[mv.captured] : 0);
  const enroque = (mv) => mv && (mv.flags.includes('k') || mv.flags.includes('q'));
  const cands = [];
  if (clasif.mate) cands.push(['mate', 3, 1]);
  if (clasif.tipo === 'error') cands.push(['error', 2, 1]);
  if (clasif.tipo === 'buena') cands.push(['buena', 2, 1]);
  if (mvQuim.promotion) cands.push(['coronaQuim', 2, 1]);
  if (mvTu && mvTu.promotion) cands.push(['coronaTu', 2, 1]);
  if (mvQuim.san.includes('+')) cands.push(['jaqueQuim', 1, 0.6]);
  if (clasif.tipo === 'imprecision') cands.push(['imprecision', 1, 0.8]);
  if (mvQuim.captured) cands.push(['capturaQuim', 1, valor(mvQuim) >= 3 ? 0.85 : 0.35]);
  if (mvTu && mvTu.captured) cands.push(['capturaTu', 1, valor(mvTu) >= 3 ? 0.85 : 0.35]);
  if (mvTu && mvTu.san.includes('+')) cands.push(['jaqueTu', 1, 0.6]);
  if (enroque(mvTu)) cands.push(['enroqueTu', 1, 0.7]);
  if (enroque(mvQuim)) cands.push(['enroqueQuim', 1, 0.6]);
  if (!S.finalDicho && esFinal(S.juego)) { S.finalDicho = true; cands.push(['final', 2, 1]); }
  for (const [clave, prioridad, p] of cands) {
    if (Math.random() < p && decir(clave, { prioridad })) return;
  }
  if (Q.cara === 'pensando' && !Q.tCara) ponerCara('neutral');
}

// si tardas mucho en mover, Quim se come una arepa
function esperarJugador() {
  pararEspera();
  if (S.estado !== 'jugando') return;
  const ply = S.movs.length;
  Q.tEspera = setTimeout(() => {
    if (S.estado === 'jugando' && S.movs.length === ply && S.juego.turn() === S.jugador) decir('espera_larga', { prioridad: 2, ms: 0 });
  }, 25000);
}
function pararEspera() {
  clearTimeout(Q.tEspera);
  Q.tEspera = null;
}

// el globo va en el panel (escritorio) o bajo la barra de Quim (móvil)
function colocarGlobo() {
  const destino = escritorio.matches ? $('#huecoPanel') : $('#huecoMovil');
  if (el.globoZona.parentNode !== destino) destino.append(el.globoZona);
}
colocarGlobo();
escritorio.addEventListener('change', colocarGlobo);

// ---------------------------------------------------------------- fin de partida y puntos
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

/** Ganar suma (con tope diario), perder o abandonar resta 5, tablas no cambian nada. */
function sumarPuntos(resultado) {
  if (S.premiada) return null;
  S.premiada = true;
  // solo puntúan partidas desde la posición inicial normal (no las de prueba con ?fen=)
  if (S.prueba || S.inicial) return { motivo: 'prueba' };
  if (resultado === 'tablas') return { motivo: 'tablas' };
  if (!window.CubePuntos) return null;
  return window.CubePuntos.add('ajedrez', resultado);
}

function terminar(resultado, motivo) {
  if (S.terminado) return;
  S.tokenMotor++;
  motor.cancelar();
  pararEspera();
  S.pensando = false;
  S.premoves = [];
  S.terminado = { resultado, motivo };
  S.estado = 'fin';
  S.sel = null;
  S.legales = [];
  if (drag) { const d = terminarArrastre(); if (d && d.p) moverElemento(d.p, d.sq, true); }
  const r = sumarPuntos(resultado);
  guardar();
  pintar({ animar: true });
  pintarPuntos();
  const clave = motivo === 'por abandono' ? 'abandono' : resultado === 'victoria' ? 'pierdeQuim' : resultado === 'derrota' ? 'ganaQuim' : 'tablas';
  decir(clave, { prioridad: 3, ms: 0 });
  setTimeout(() => {
    sonido.play(resultado);
    mostrarFin(resultado, motivo, r);
  }, motivo === 'por abandono' ? 150 : 800);
}

function mostrarFin(resultado, motivo, r) {
  const dlg = $('#dlgFin');
  dlg.dataset.resultado = resultado;
  $('#finTitulo').textContent = { victoria: '¡Has ganado!', tablas: 'Tablas', derrota: 'Ha ganado Quim' }[resultado];
  $('#finMotivo').textContent = motivo.charAt(0).toUpperCase() + motivo.slice(1);
  $('#finMarcador').textContent = { victoria: '1 – 0', derrota: '0 – 1', tablas: '½ – ½' }[resultado];
  const caraFin = { victoria: 'sorprendido', derrota: motivo === 'por abandono' ? 'guino' : 'riendo', tablas: 'neutral' }[resultado];
  $('#avatarFin').dataset.cara = caraFin;
  $('#avatarFin').closest('.fin-cara').classList.toggle('gana', resultado === 'derrota');
  $('#avatarFinYo').closest('.fin-cara').classList.toggle('gana', resultado === 'victoria');
  $('#finDice').textContent = el.globoTexto.textContent ? `Quim: «${el.globoTexto.textContent}»` : '';
  const nota = $('#finNota');
  const puntos = $('#finPuntos');
  const cifra = $('#finCifra');
  nota.textContent = '';
  puntos.hidden = true;
  puntos.classList.remove('negativo');
  if (r && r.motivo === 'prueba') nota.textContent = 'Partida de prueba: no suma ni resta puntos.';
  else if (r && r.motivo === 'tablas') nota.textContent = 'Las tablas no suman ni restan puntos.';
  else if (r && typeof r.sumados === 'number') {
    if (r.sumados > 0) {
      puntos.hidden = false;
      contar(cifra, r.sumados);
      nota.textContent = r.tope
        ? `Has llegado al tope de hoy en ajedrez. Ahora tienes ${fmt(r.total)} puntos.`
        : `Ahora tienes ${fmt(r.total)} puntos.`;
    } else if (r.sumados < 0) {
      puntos.hidden = false;
      puntos.classList.add('negativo');
      cifra.textContent = conSigno(r.sumados);
      nota.textContent = `Ahora tienes ${fmt(r.total)} puntos.`;
    } else if (resultado === 'victoria' && r.tope) {
      nota.textContent = 'Hoy ya has llegado al tope de puntos del ajedrez. Mañana vuelve a sumar.';
    } else if (resultado === 'derrota') {
      nota.textContent = 'No tenías puntos que perder.';
    }
  }
  if (!dlg.open) dlg.showModal();
}

function contar(nodo, hasta) {
  const dur = reducido.matches ? 0 : 900;
  if (!dur) { nodo.textContent = conSigno(hasta); return; }
  const t0 = performance.now();
  const paso = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    nodo.textContent = conSigno(Math.round(hasta * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(paso);
  };
  nodo.textContent = '+0';
  requestAnimationFrame(paso);
}

$('#btnVerTablero').addEventListener('click', () => $('#dlgFin').close());
$('#btnRevancha').addEventListener('click', () => { $('#dlgFin').close(); abrirNueva(); });

// abandonar: hay que tocar dos veces (sin ventanas de confirmación); cuenta como derrota
let abandonoArmado = null;
el.abandonar.addEventListener('click', () => {
  if (S.estado !== 'jugando') return;
  if (!abandonoArmado) {
    el.abandonar.classList.add('armado');
    el.abandonar.querySelector('span').textContent = '¿Seguro?';
    el.abandonar.setAttribute('aria-label', 'Toca otra vez para abandonar (cuenta como derrota)');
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
  el.abandonar.removeAttribute('aria-label');
}

// ---------------------------------------------------------------- nueva partida (solo sin partida en marcha)
function abrirNueva() {
  if (S.estado === 'jugando') return;
  const radio = document.querySelector(`input[name="lado"][value="${S.jugador}"]`);
  if (radio) radio.checked = true;
  $('#dlgNueva').showModal();
}
el.nueva.addEventListener('click', abrirNueva);
$('#formNueva').addEventListener('submit', (e) => {
  const accion = e.submitter ? e.submitter.value : 'jugar';
  if (accion !== 'jugar' || S.estado === 'jugando') return;
  let lado = new FormData(e.target).get('lado') || 'w';
  if (lado === 'r') lado = Math.random() < 0.5 ? 'w' : 'b';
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
  S.estado = 'jugando';
  S.terminado = null;
  S.premiada = false;
  S.pensando = false;
  S.premoves = [];
  S.evalPrevio = null;
  S.mateDicho = false;
  S.finalDicho = false;
  Q.ultimoPly = -99;
  listaPintada = -1;
  marcas.flechas.clear();
  marcas.casillas.clear();
  pintarFlechas();
  colocarCasillas();
  reposicionarTodo();
  pintar({ animar: true });
  pintarPuntos();
  sonido.play('inicio');
  guardar();
  decir('saludo', { prioridad: 3 });
  if (S.juego.turn() !== S.jugador) pedirMotor();
  else esperarJugador();
}

// ---------------------------------------------------------------- guardar y recuperar
function guardar() {
  if (S.prueba || S.estado === 'espera') return;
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
  S.estado = S.terminado ? 'fin' : 'jugando';
  S.premiada = !!d.premiada;
  S.finalDicho = esFinal(S.juego);
  return true;
}

// ---------------------------------------------------------------- herramientas
const TEMAS = ['marron', 'verde'];
function ponerTema(t) { el.app.dataset.tema = TEMAS.includes(t) ? t : 'marron'; }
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
  if (sonido.activo) { sonido.desbloquear(); sonido.play('mover'); }
});

$('#btnGirar').addEventListener('click', () => {
  S.orientacion = S.orientacion === 'w' ? 'b' : 'w';
  if (S.promo) cerrarPromo('x');
  colocarCasillas();
  reposicionarTodo();
  pintarFlechas();
  guardar();
});

// avatares, bandera e iconos
$('#avatarRival').innerHTML = avatarQuim('barra');
$('#avatarGlobo').innerHTML = avatarQuim('globo');
$('#avatarNueva').innerHTML = avatarQuim('nueva');
$('#avatarFin').innerHTML = avatarQuim('fin');
$('#avatarYo').innerHTML = avatarJugador;
$('#avatarFinYo').innerHTML = avatarJugador;
$('#bandera').innerHTML = banderaVenezuela;
for (const i of document.querySelectorAll('[data-pz]')) i.innerHTML = i.dataset.pz.split(' ').map(svgUso).join('');
{
  const ico = $('.panel-ico');
  if (ico) ico.outerHTML = svgUso('wn', 'panel-ico');
}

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
      S.estado = S.juego.isGameOver() ? 'fin' : 'jugando';
      el.app.classList.add('prueba');
    }
  }
  const recuperada = !S.prueba && recuperar();
  colocarCasillas();
  pintar({ animar: false });
  pintarPuntos();
  if (S.prueba) decir('saludo', { prioridad: 3 });
  else if (recuperada && S.estado === 'jugando') decir('reanudar', { prioridad: 3 });
  else if (S.estado === 'fin') {
    const r = S.terminado.resultado;
    decir(S.terminado.motivo === 'por abandono' ? 'abandono' : r === 'victoria' ? 'pierdeQuim' : r === 'derrota' ? 'ganaQuim' : 'tablas', { prioridad: 3, ms: 0 });
  } else {
    decir('espera', { prioridad: 3, ms: 0 });
    abrirNueva();
  }

  motor.iniciar().then(() => {
    motorListo = true;
    pintarEstado();
    if (S.estado === 'jugando' && S.juego.turn() !== S.jugador) pedirMotor();
    else if (S.estado === 'jugando') esperarJugador();
  }, mostrarErrorMotor);
}

arrancar();

// ganchos de solo lectura para las pruebas automáticas
Object.defineProperty(window, '__ajedrez', {
  value: Object.freeze({
    get estado() { return S.estado; },
    get pensando() { return S.pensando; },
    get premoves() { return S.premoves.map((p) => p.from + p.to); },
    get movs() { return S.movs.map((m) => m.san); },
    get turno() { return S.juego.turn(); },
    get jugador() { return S.jugador; },
    get motorListo() { return motorListo; },
    get cara() { return Q.cara; },
    get flechas() { return [...marcas.flechas.keys()]; },
    get marcas() { return [...marcas.casillas.keys()]; },
    get sonidos() { return sonido.cargados; },
    get evalQuim() { return S.evalPrevio; },
  }),
});
