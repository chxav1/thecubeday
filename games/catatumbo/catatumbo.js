/*
 * Catatumbo · The Cube Games
 * --------------------------
 * Quim reparte arepas por los palafitos del lago de Maracaibo mientras cae el Relámpago del Catatumbo.
 *   · Se lleva el peñero arrastrando el dedo (o con las flechas).
 *   · Pasar por el aro de luz entrega la arepa. Por el centro, "al pelo": propina doble.
 *   · Las arepas se enfrían: entregar o coger brasas las calienta. Si se enfrían, se acabó.
 *   · Tres golpes y al agua. Rozar un rayo sin que te dé carga el Catatumbo (unos segundos invencible).
 * Este archivo son las reglas; lo que se ve lo pinta escena.js.
 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const Audio = window.CatatumboAudio, DEBUG = /[?&]debug/.test(location.search);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KEY = 'catatumbo_record_v2', STEP = 1 / 120;
  // la velocidad crece sola, de forma exponencial (V_TAU segundos para multiplicarse por 2,7); la dificultad va con el tiempo
  const V0 = 6.4, VMAX = 17, V_TAU = 105, DIF_TAU = 45, LIM = 1.5, LEJOS = 40;
  const CARRIL = [-1.12, 0, 1.12], FASE_CADA = 7; // entregas por fase
  const OBST = { tronco: 0.62, boya: 0.24, bidon: 0.24, caiman: 0.26, lancha2: 0.34 };
  const FIN = {
    tronco: 'Un tronco en mitad del lago. Clásico.', boya: 'Las boyas avisan, papi. Tú ni caso.', bidon: '¿Quién tira un bidón en el lago?', caiman: 'El caimán también quería arepa.',
    lancha2: 'Te cruzaste con un pescador con prisa.', rayo: 'Te cayó el Catatumbo encima. Whaaaaat.', remolino: 'El remolino se llevó hasta la cesta.', frio: 'Las arepas se quedaron heladas. Así no, papi.',
  };
  const el = {}; ['app', 'box', 'canvas', 'hudE', 'hudP', 'hudRec', 'calor', 'calorBar', 'carga', 'vidas', 'racha', 'banner', 'bannerT', 'bannerS', 'avisos', 'pStart', 'pOver', 'pPause', 'btnStart', 'btnAgain', 'btnResume', 'btnPause', 'btnSfx', 'btnMusic', 'overReason', 'overE', 'overP', 'overL', 'overR', 'overRec', 'overNew', 'overFalta', 'reto', 'overPts', 'overNote', 'startBest', 'startBestE', 'startHoy', 'live'].forEach((i) => { el[i] = $(i); });

  let ESC = null, estado = 'carga', antes = '', record = 0; try { record = +localStorage.getItem(KEY) || 0; } catch (e) { /* nada */ }
  const pool = (n, f) => Array.from({ length: n }, () => Object.assign({ on: false }, f));
  const objs = pool(90, { k: '', x: 0, z: 0, ph: 0, vx: 0, vz: 0, lado: 0, zx: 0, hecho: false, falla: false, cerca: false, v: 0, t0: 0, dur: 1, dado: false, cx: 0, cy: 0, ce: 1 });
  const parts = pool(260, { x: 0, y: 0, vx: 0, vy: 0, g: 0, vida: 0, max: 1, s: 2, k: 0, c: [1, 1, 1] });
  const vuelos = pool(4, { x0: 0, y0: 0, x1: 0, y1: 0, k: 0, e: 1, o: null });
  const rayos = pool(8, { seg: null, vida: 0, max: 0.4, sx: 0, sy: 0, y1: 0, fuerza: 1, radio: 60, g: 1, golpe: false });
  // todo lo que la escena necesita para pintar
  const J = { t: 0, D: 0, x: 0, v: V0, incl: 0, inv: 0, turbo: 0, fa: 0, fb: 0, ft: 0, objs, parts, vuelos, rayos, ox: 0, oy: 0, golpe: 0, gris: 0, flash: 0, farolX: 0, farolY: 0 };
  let tx = 0, tiempo = 0, calor = 1, carga = 0, vidas = 3, entregas = 0, propina = 0, racha = 0, mejor = 0, monedas = 0, fase = 0, sigFila = 0, sigCasa = 0, sigBrasa = 0, sigRayo = 0, sigLejos = 1, quieto = 0, temblor = 0, tembT = 0, fin = '', finT = 0, premiado = false, dios = false, ladoAnt = 1, bannerT = 0;
  const R = Math.random, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), elige = (a) => a[Math.floor(R() * a.length)];

  function pon(k, x, z, mas) { const o = objs.find((q) => !q.on); if (!o) return null; Object.assign(o, { on: true, k, x, z, ph: R() * 8, vx: 0, vz: 0, lado: 0, zx: 0, hecho: false, falla: false, cerca: false, v: 0, t0: 0, dur: 1, dado: false, pasado: false, vaiven: 0, x0: x }, mas); return o; }
  function gota(x, y, vx, vy, g, vida, s, k, c) { const q = parts.find((p) => !p.on); if (q) Object.assign(q, { on: true, x, y, vx, vy, g, vida, max: vida, s, k, c }); }
  function salpica(x, y, n, f) { for (let i = 0; i < n; i++) gota(x + (R() - 0.5) * 40 * f, y, (R() - 0.5) * 190 * f, -(50 + R() * 170) * f, 520, 0.4 + R() * 0.4, R() < 0.4 ? 3 : 2, 0, [1, 1, 1]); }
  function chispas(x, y, n, c, f) { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = (40 + R() * 150) * f; gota(x, y, Math.cos(a) * v, Math.sin(a) * v - 40, 160, 0.35 + R() * 0.45, 2, 1, c); } }
  const vibra = (p) => { if (navigator.vibrate && !reduced) try { navigator.vibrate(p); } catch (e) { /* nada */ } };
  const tiembla = (t, m) => { if (!reduced) { tembT = t; temblor = m; } };

  // ---------------------------------------------------------------- letreros
  function letrero(a, b) { el.bannerT.textContent = a; el.bannerS.textContent = b || ''; el.banner.hidden = false; el.banner.classList.remove('show'); void el.banner.offsetWidth; el.banner.classList.add('show'); bannerT = 2.2; }
  function aviso(txt, x, y, cls) { // texto que sube desde un punto de la escena
    const d = document.createElement('b'); d.className = 'aviso ' + (cls || ''); d.textContent = txt; d.style.left = clamp(x / ESC.W * 100, 16, 84) + '%'; d.style.top = clamp(y / ESC.H * 100, 20, 90) + '%';
    el.avisos.appendChild(d); setTimeout(() => d.remove(), 950); if (el.avisos.childElementCount > 5) el.avisos.firstChild.remove();
  }

  let avisado = false;
  const retos = window.CubeRetos.crear({
    el: el.reto,
    lista: [
      { id: 'entrega', n: (k) => 3 + k, t: (n) => `Entrega ${n} arepas` },
      { id: 'moneda', n: (k) => 12 + k * 6, t: (n) => `Coge ${n} monedas` },
      { id: 'roce', n: (k) => 2 + k, t: (n) => `Pasa rozando ${n} peligros` },
      { id: 'pelo', n: (k) => 1 + Math.ceil(k / 2), t: (n) => `Haz ${n} ${n === 1 ? 'entrega' : 'entregas'} al pelo`, desde: 1 },
      { id: 'racha', n: (k) => 3 + k * 2, t: (n) => `Encadena ${n} entregas sin fallar`, max: true, desde: 1 },
      { id: 'brasa', n: (k) => 1 + Math.floor(k / 3), t: (n) => `Coge ${n} ${n === 1 ? 'brasa' : 'brasas'}`, desde: 1 },
      { id: 'rompe', n: (k) => 3 + k, t: (n) => `Rompe ${n} cosas con el Catatumbo`, desde: 2 },
    ],
    premia() { propina += 50; calor = Math.min(1, calor + 0.2); letrero('¡Reto cumplido!', '+50 de propina'); Audio.play('reto'); cargaMas(0.25); hud(true); },
  });
  const alto = (n) => ESC.BY - n * ESC.H / 519;

  // ---------------------------------------------------------------- rayos
  function rayo(o) { const r = rayos.find((q) => !q.on) || rayos[0]; Object.assign(r, { on: true, seg: null, max: 0.42, fuerza: 1, radio: 60, g: 1, golpe: false }, o); r.vida = r.max; return r; }
  function rayoLejos() {
    const x = ESC.W * (0.1 + R() * 0.8), y0 = ESC.HOR * (0.15 + R() * 0.4), y1 = ESC.HOR - 2 - R() * 5, conSeg = R() < 0.6;
    rayo({ seg: conSeg ? ESC.hazRayo(x, y0, x + (R() - 0.5) * 50, y1, 3) : null, sx: x, sy: conSeg ? (y0 + y1) / 2 : y0, fuerza: 0.55 + R() * 0.4, radio: 46 + R() * 50, g: 0.55, max: 0.3 + R() * 0.3 });
    if (estado === 'juego' && R() < 0.5) Audio.play('trueno', 0.4 + R() * 0.5);
  }
  let ultDest = -9;
  function rayoCae(x, rel) {
    const q = ESC.pro(x, Math.max(0.7, rel), J.x), x0 = q.x + (R() - 0.5) * 120;
    rayo({ seg: ESC.hazRayo(x0, -10, q.x, q.y, 5), sx: q.x, sy: ESC.HOR * 0.4, y1: q.y, fuerza: J.t - ultDest > 0.7 ? 1.2 : 0.7, radio: 130, g: clamp(1.5 / rel, 0.5, 1.7), golpe: true, max: 0.5 });
    salpica(q.x, q.y, 16, clamp(1.1 / rel, 0.3, 1)); if (!reduced && J.t - ultDest > 0.7) { J.flash = 0.13; ultDest = J.t; } tiembla(0.25, 4); // con rayos seguidos solo destella el primero Audio.play('rayo');
    return q;
  }

  // ---------------------------------------------------------------- lo que aparece por delante
  const dif = () => 1 - Math.exp(-tiempo / DIF_TAU), mez = (a, b, k) => a + (b - a) * k;
  let hueco = 1, aprieta = 0; // carril por el que se pasa la última fila y segundos que quedan de apuro
  const libre = (z, m) => !objs.some((o) => o.on && o.k === 'palafito' && Math.abs(o.z - z) < m);
  const monedas4 = (x, z, n, paso) => { for (let i = 0; i < n; i++) pon('moneda', x, z + i * paso); };
  function casa(z) {
    const d = dif(), lado = R() < 0.72 ? -ladoAnt : ladoAnt; ladoAnt = lado;
    pon('palafito', lado * 3.55, z, { lado, zx: lado * (0.98 + R() * 0.12), v: R() < 0.5 ? 1 : 0 });
    hueco = lado > 0 ? 2 : 0;
    // entregar también tiene su peligro: algo en medio o en la otra orilla
    if (tiempo > 6 && R() < 0.45 + d * 0.5) pon(elige(['boya', 'bidon', 'boya']), R() < 0.6 ? 0 : -lado * 1.1, z + (R() - 0.5) * 0.6);
    if (R() < 0.75) for (let i = 0; i < 4; i++) pon('moneda', lado * (i / 4), z - 4.2 + i * 0.95);
  }
  // una fila de peligros deja libre un carril, y ese carril se aleja como mucho uno del anterior: siempre hay por dónde pasar
  function fila(z) {
    const d = dif(), r = R(), antes = hueco;
    if (R() < 0.35 + d * 0.55) hueco = antes === 1 ? (R() < 0.5 ? 0 : 2) : 1;
    const malos = [0, 1, 2].filter((i) => i !== hueco), dos = R() < 0.3 + d * 0.65;
    if (tiempo > 10 && r < 0.10 + d * 0.05) { pon('remolino', CARRIL[malos[0]], z); if (dos && Math.abs(malos[0] - malos[1]) > 0) pon(elige(['boya', 'bidon']), CARRIL[malos[1]], z + 0.4); }
    else if (tiempo > 14 && r < 0.2 + d * 0.2) { const l = CARRIL[malos[Math.floor(R() * 2)]]; const vz = -2.4 - d * 2.6; pon('lancha2', l, z - vz * Math.max(0, z - J.D - 1) / J.v, { vz }); } // sale más lejos: se cruza justo en su fila
    else if (dos && hueco !== 1 && R() < 0.4) pon('tronco', (CARRIL[malos[0]] + CARRIL[malos[1]]) / 2 * 1.05, z); // el tronco tapa dos carriles
    else {
      if (!dos) malos.splice(antes === malos[1] ? 0 : 1, 1); // si solo hay uno, que estorbe donde se venía
      for (const i of malos) {
        const k = elige(tiempo > 7 ? ['tronco', 'boya', 'bidon', 'caiman', 'caiman'] : ['tronco', 'boya', 'bidon']);
        if (k === 'tronco' && hueco === 1) pon('boya', CARRIL[i], z); // un tronco en la orilla taparía el centro
        else if (k === 'tronco') pon('tronco', CARRIL[i] + (hueco === 0 ? 0.22 : -0.22), z);
        else if (k !== 'caiman' && d > 0.35 && !dos && R() < 0.45) pon(k, CARRIL[i], z, { vaiven: 1.6 + R() }); // boya suelta que se balancea
        else pon(k, CARRIL[i] + (R() - 0.5) * 0.2, z + (R() - 0.5) * 0.6);
      }
    }
    if (R() < 0.8) monedas4(CARRIL[hueco], z - 1.9, 3 + Math.floor(R() * 3), 0.95);
  }
  // las distancias se miden en segundos de camino: al ir más rápido, los huecos se hacen más cortos para el jugador
  function genera() {
    const hasta = J.D + LEJOS, d = dif(), v = J.v, prisa = aprieta > 0 ? 0.82 : 1;
    while (sigCasa < hasta) { casa(sigCasa); sigCasa += v * mez(3.3, 2.0, d) * (0.85 + R() * 0.3); }
    while (sigBrasa < hasta) { pon('brasa', CARRIL[hueco], sigBrasa); sigBrasa += v * mez(8, 6.5, d) * (0.8 + R() * 0.4); }
    while (sigFila < hasta) { if (libre(sigFila, Math.min(3.4, 1.4 + v * 0.13))) fila(sigFila); sigFila += v * mez(1.05, 0.52, d) * prisa * (0.88 + R() * 0.24); }
  }

  // ---------------------------------------------------------------- partida
  function empieza() {
    objs.forEach((o) => { o.on = false; }); parts.forEach((o) => { o.on = false; }); vuelos.forEach((o) => { o.on = false; });
    Object.assign(J, { x: 0, v: V0, incl: 0, inv: 0, turbo: 0, fa: 0, fb: 0, ft: 0, golpe: 0, gris: 0, flash: 0 });
    tx = 0; tiempo = 0; calor = 1; carga = 0; vidas = 3; entregas = propina = racha = mejor = monedas = fase = 0; premiado = false; fin = ''; puntero = null;
    sigCasa = J.D + 17; sigFila = J.D + 13; sigBrasa = J.D + 46; sigRayo = 5;
    estado = 'juego'; el.app.classList.add('is-playing'); esconde(el.pStart); esconde(el.pOver); el.btnPause.hidden = false;
    if (window.CubePuntos) window.CubePuntos.empieza('catatumbo');
    hueco = 1; aprieta = 0; avisado = false; retos.empieza();
    hud(true); Audio.play('start'); Audio.estrella(false); Audio.ritmo(1); Audio.music(true); letrero('¡A repartir!', 'Pasa por los aros de luz');
  }
  function golpea(k) {
    if (J.inv > 0 || J.turbo > 0 || dios) return;
    vidas--; racha = 0; J.inv = 1.6; J.v = Math.max(V0, J.v * 0.82); J.golpe = 1; tiembla(0.4, 8); vibra(80); Audio.play('golpe');
    salpica(ESC.W / 2 + (J.x - J.x * 0.72) * ESC.F, ESC.BY, 26, 1); hud(true);
    if (vidas <= 0) acaba(k);
  }
  function acaba(k) {
    if (estado !== 'juego') return;
    estado = 'hundido'; fin = k; finT = 0; Audio.estrella(false); Audio.music(false); Audio.play('fin'); if (!reduced) J.flash = 0.35;
  }
  function final() {
    estado = 'fin'; el.app.classList.remove('is-playing'); el.btnPause.hidden = true; el.banner.hidden = true; retos.para();
    const nuevo = entregas > record; if (nuevo) { record = entregas; try { localStorage.setItem(KEY, String(record)); } catch (e) { /* nada */ } }
    let res = null; if (!premiado) { premiado = true; if (window.CubePuntos) res = window.CubePuntos.add('catatumbo', 'partida', entregas); }
    el.overReason.textContent = FIN[fin] || ''; el.overE.textContent = entregas; el.overP.textContent = propina; el.overL.textContent = Math.round((J.D - D0) * 3) + ' m'; el.overR.textContent = mejor;
    el.overRec.textContent = record; el.overNew.hidden = !nuevo; el.overFalta.textContent = !nuevo && record > entregas ? `Te ${record - entregas === 1 ? 'faltó 1' : `faltaron ${record - entregas}`}.` : '';
    const pl = (n) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;
    el.overPts.textContent = res && res.sumados > 0 ? '+' + pl(res.sumados) : '';
    el.overNote.textContent = !res ? '' : res.aviso ? res.aviso : res.tope && res.sumados === 0 ? 'Hoy ya tienes el máximo de este juego. Mañana más.' : res.tope ? `Con esto llegas al máximo de hoy. Total: ${pl(res.total)}.` : res.sumados > 0 ? `Total en The Cube Games: ${pl(res.total)}.` : 'Entrega al menos una arepa para sumar puntos.';
    muestra(el.pOver); el.live.textContent = `Fin del reparto. ${entregas} entregas.`; setTimeout(() => { if (estado === 'fin') el.btnAgain.focus({ preventScroll: true }); }, 60);
  }
  let D0 = 0;
  function entrega(o, centro) {
    o.hecho = true; entregas++; racha++; mejor = Math.max(mejor, racha);
    const mult = 1 + Math.min(4, Math.floor(racha / 3)), pr = (centro ? 20 : 10) * mult; propina += pr; calor = Math.min(1, calor + (centro ? 0.42 : 0.32));
    const q = ESC.pro(J.x, 1, J.x), v = vuelos.find((g) => !g.on);
    if (v) Object.assign(v, { on: true, x0: q.x, y0: ESC.BY - 46, x1: o.cx, y1: o.cy, k: 0, e: o.ce, o });
    Audio.play('tira'); Audio.play(centro ? 'pelo' : 'entrega', racha); vibra(12);
    aviso(centro ? '¡Al pelo!' : '¡Entregada!', q.x, alto(150), centro ? 'oro' : ''); aviso('+' + pr, q.x + o.lado * 44, alto(118), 'num');
    retos.suma('entrega'); if (centro) retos.suma('pelo'); retos.llega('racha', racha);
    if (!avisado && record > 4 && entregas > record) { avisado = true; letrero('¡Nuevo récord!', 'A partir de aquí, todo es tuyo'); }
    if (entregas % FASE_CADA === 0) { fase++; aprieta = 7; sigRayo = 0.9; if (vidas < 3 && fase % 2 === 0) { vidas++; aviso('+1 ♥', q.x - o.lado * 44, alto(118), 'mal'); } J.fa = J.fb; J.fb = fase % ESC.FASES.length; J.ft = 0; letrero(ESC.FASES[J.fb].nombre, '¡Ojo, que aprieta!'); }
    hud(true);
  }
  function cargaMas(n) {
    if (J.turbo > 0) return; carga = Math.min(1, carga + n);
    if (carga >= 1) { carga = 0; J.turbo = 5.5; J.flash = reduced ? 0 : 0.3; tiembla(0.5, 6); vibra([30, 30, 60]); Audio.play('turbo'); letrero('¡CATATUMBO!', 'Cinco segundos invencible'); }
    hud(true);
  }

  // ---------------------------------------------------------------- un paso de física
  let puntero = null; const tecla = { i: false, d: false };
  function paso(dt) {
    J.t += dt; const jugando = estado === 'juego';
    if (jugando) {
      tiempo += dt; J.v = Math.min(VMAX, J.v * (1 + dt / V_TAU)); Audio.ritmo(1 + 0.4 * dif()); if (aprieta > 0) aprieta -= dt; if (J.turbo > 0) { J.turbo -= dt; if (J.turbo <= 0) { J.turbo = 0; J.inv = 1; Audio.play('finEstrella'); } } Audio.estrella(J.turbo > 0);
      if (tecla.i !== tecla.d) tx = clamp(J.x + (tecla.i ? -1 : 1) * 0.62, -LIM, LIM);
      calor -= dt / (21 - dif() * 9) * (J.turbo > 0 ? 0 : 1); if (calor <= 0 && !dios) { calor = 0; acaba('frio'); }
      if ((sigRayo -= dt) <= 0) {
        const d = dif(), av = 1.3 - d * 0.45, r = R(), cae = (x, mas) => pon('marca', clamp(x, -1.35, 1.35), J.D + 1 + vel() * (av + mas), { dur: av + mas });
        if (d > 0.3 && r < 0.12 + d * 0.16) { const l = R() < 0.5 ? 1 : -1; for (let i = 0; i < 4; i++) cae(l * (-1.2 + i * 0.8), i * 0.2); } // cortina que barre el lago
        else if (d > 0.25 && r < 0.3 + d * 0.35) { cae(J.x, 0); cae(J.x > 0 ? J.x - 1.15 : J.x + 1.15, 0.12); }
        else cae(J.x + (R() - 0.5) * 0.9, 0);
        Audio.play('aviso'); sigRayo = mez(3.6, 1.55, d) * (aprieta > 0 ? 0.7 : 1) * (0.75 + R() * 0.5);
      }
    } else if (estado === 'inicio' || estado === 'fin') { J.v = 4; tx = Math.sin(J.t * 0.5) * 0.8; J.turbo = 0; }
    else if (estado === 'hundido') { J.v = Math.max(0, J.v - dt * 9); finT += dt; if (finT > 1.1) final(); }

    // el barco persigue al dedo con un poco de inercia
    const vx = clamp((tx - J.x) * 8.5, -4.6, 4.6); quieto += (vx - quieto) * Math.min(1, dt * 14); J.x = clamp(J.x + quieto * dt, -LIM, LIM);
    J.incl += (clamp(quieto / 2.6, -1, 1) - J.incl) * Math.min(1, dt * 12);
    const antesD = J.D; J.D += vel() * dt;
    if (J.inv > 0) J.inv -= dt;
    if (jugando) genera();

    for (const o of objs) {
      if (!o.on) continue;
      const r0 = o.z - antesD; o.z += o.vz * dt; o.x += o.vx * dt; const rel = o.z - J.D;
      if (rel < 0.3) { o.on = false; continue; }
      const dx = Math.abs(o.x - J.x);
      if (o.k === 'palafito') {
        o.cerca = Math.abs(o.zx - J.x) < 0.52;
        if (jugando && !o.hecho && !o.falla && rel < 1.7) { const m = Math.abs(o.zx - J.x); if (J.turbo > 0 || (rel < 1.25 && m < 0.52)) entrega(o, J.turbo > 0 || m < 0.17); else if (rel < 0.82) { o.falla = true; racha = 0; calor -= 0.07; Audio.play('falla'); aviso('¡Se te pasó!', ESC.W / 2 + o.lado * 60, alto(130), 'mal'); hud(true); } }
        continue;
      }
      if (o.k === 'caiman' && jugando && rel < 15 && rel > 2.2) o.x += clamp(J.x - o.x, -1, 1) * dt * (0.22 + dif() * 0.24);
      if (o.vaiven) o.x = o.x0 + Math.sin(J.t * o.vaiven + o.ph) * 0.42;
      if (o.k === 'marca') {
        o.t0 += dt / o.dur;
        if (o.t0 >= 1) {
          o.on = false; if (!jugando) continue; rayoCae(o.x, rel);
          if (dx < 0.4 && Math.abs(rel - 1) < 0.8) golpea('rayo'); else if (dx < 1.05 && Math.abs(rel - 1) < 1.1) { Audio.play('roce', carga); aviso('¡Uy, cerquita!', ESC.W / 2, alto(165), 'luz'); chispas(J.farolX, J.farolY, 18, [0.75, 0.65, 1], 1); propina += 5; retos.suma('roce'); cargaMas(0.3); }
        }
        continue;
      }
      if (!jugando) continue;
      if (o.k === 'remolino') { if (rel < 2.1 && rel > 0.4 && dx < 1.25 && !J.turbo) { J.x += Math.sign(o.x - J.x) * Math.min(dx, dt * 1.5 * (1.3 - dx)); if (dx < 0.24 && Math.abs(rel - 1) < 0.35) golpea('remolino'); } continue; }
      const cruza = rel < 1.38 && r0 > 0.68;
      if (o.k === 'moneda') { if (J.turbo > 0 && rel < 4) o.x += (J.x - o.x) * dt * 8; if (cruza && dx < 0.52) { o.on = false; monedas++; propina++; cargaMas(0.012); retos.suma('moneda'); const q = ESC.pro(o.x, rel, J.x); chispas(q.x, q.y - 16, 6, [1, 0.8, 0.3], 0.7); Audio.play('coin', monedas % 12); hud(); } continue; }
      if (o.k === 'brasa') { if (cruza && dx < 0.58) { o.on = false; retos.suma('brasa'); calor = Math.min(1, calor + 0.38); Audio.play('brasa'); const q = ESC.pro(o.x, 1, J.x); chispas(q.x, q.y - 26, 26, [1, 0.5, 0.15], 1); aviso('¡Calentitas!', q.x, alto(140), 'fuego'); hud(true); } continue; }
      if (J.turbo > 0 && rel < 3.4 && dx < 1.3) { o.on = false; const q = rayoCae(o.x, rel); chispas(q.x, q.y - 14, 14, [0.8, 0.7, 1], 0.8); Audio.play('rompe'); propina += 3; retos.suma('rompe'); continue; }
      // pasar rozando también carga el Catatumbo
      if (jugando && !o.dado && !o.pasado && rel < 0.68) { o.pasado = true; if (dx < OBST[o.k] + 0.52 && J.inv <= 0) { retos.suma('roce'); cargaMas(0.09); propina += 2; Audio.play('roce', carga * 0.5); const q = ESC.pro(J.x, 1, J.x); aviso('¡Por poco!', q.x + Math.sign(J.x - o.x) * 40, alto(120), 'luz'); chispas(q.x + Math.sign(o.x - J.x) * 34, q.y - 14, 8, [0.8, 0.75, 1], 0.7); } }
      if (cruza && !o.dado && dx < OBST[o.k] + 0.27) { o.dado = true; golpea(o.k); if (o.k !== 'lancha2') o.on = false; }
    }

    for (const q of parts) if (q.on) { q.vida -= dt; if (q.vida <= 0) { q.on = false; continue; } q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
    for (const g of vuelos) if (g.on) { g.k += dt / 0.42; if (g.o && g.o.on) { g.x1 = g.o.cx; g.y1 = g.o.cy; } if (g.k >= 1) { g.on = false; chispas(clamp(g.x1, 0, ESC.W), g.y1, 14, [1, 0.8, 0.4], 0.8); } }
    for (const r of rayos) if (r.on && (r.vida -= dt) <= 0) r.on = false;
    if ((sigLejos -= dt) <= 0) { rayoLejos(); const f = [2.6, 1.7, 0.75, 1.0, 3.2][J.fb]; sigLejos = f * (0.5 + R()); }
    if (J.fa !== J.fb && J.ft < 1) { J.ft = Math.min(1, J.ft + dt / 3); if (J.ft >= 1) { J.fa = J.fb; J.ft = 0; } }
    // salpicaduras de proa
    if (R() < dt * vel() * 3.2) { const l = R() < 0.5 ? -1 : 1, k = ESC.F / 84; gota(ESC.W / 2 + J.x * 0.28 * ESC.F + l * 34 * k, ESC.BY - 12 * k, l * (30 + R() * 60), -30 - R() * 60, 380, 0.3 + R() * 0.25, 2, 0, [1, 1, 1]); }
    if (J.golpe > 0) J.golpe = Math.max(0, J.golpe - dt * 2.2); if (J.flash > 0) J.flash = Math.max(0, J.flash - dt * 1.6);
    J.gris += ((estado === 'fin' || estado === 'hundido' ? 0.4 : 0) - J.gris) * Math.min(1, dt * 4);
    if (tembT > 0) { tembT -= dt; const m = temblor * Math.min(1, tembT * 5); J.ox = (R() - 0.5) * m; J.oy = (R() - 0.5) * m; } else J.ox = J.oy = 0;
    if (bannerT > 0 && (bannerT -= dt) <= 0) el.banner.hidden = true;
  }
  const vel = () => J.v * (J.turbo > 0 ? 1.55 : 1);

  // ---------------------------------------------------------------- marcador
  const vis = { e: -1, p: -1, v: -1, r: -1, c: -1, k: -1 };
  function hud(f) {
    if (f || vis.e !== entregas) { el.hudE.textContent = vis.e = entregas; el.hudRec.textContent = Math.max(record, entregas); }
    if (f || vis.p !== propina) el.hudP.textContent = vis.p = propina;
    if (f || vis.v !== vidas) { vis.v = vidas; [...el.vidas.children].forEach((c, i) => c.classList.toggle('no', i >= vidas)); }
    if (f || vis.r !== racha) { vis.r = racha; const m = 1 + Math.min(4, Math.floor(racha / 3)); el.racha.hidden = racha < 2; el.racha.innerHTML = `<b>x${m}</b> racha ${racha}`; }
    const c = Math.round(calor * 100); if (c !== vis.c) { vis.c = c; el.calorBar.style.transform = `scaleX(${c / 100})`; el.calor.classList.toggle('frio', c < 28); }
    const k = Math.round((J.turbo > 0 ? J.turbo / 5.5 : carga) * 100); if (k !== vis.k) { vis.k = k; el.carga.style.setProperty('--k', k / 100); el.carga.classList.toggle('on', J.turbo > 0); }
  }
  function esconde(p) { if (p.hidden) return; if (reduced) { p.hidden = true; return; } p.classList.add('leaving'); setTimeout(() => { p.hidden = true; p.classList.remove('leaving'); }, 220); }
  function muestra(p) { p.classList.remove('leaving'); p.hidden = false; }
  function pausa() { if (estado !== 'juego' && estado !== 'hundido') return; antes = estado; estado = 'pausa'; puntero = null; Audio.music(false); Audio.play('pause'); muestra(el.pPause); el.btnResume.focus({ preventScroll: true }); }
  function sigue() { if (estado !== 'pausa') return; estado = antes; esconde(el.pPause); if (estado === 'juego') Audio.music(true); ult = 0; }

  // ---------------------------------------------------------------- bucle
  let ult = 0, sucio = true, fps = 0, fpsT = 0, fpsN = 0;
  function cuadro(ahora) {
    requestAnimationFrame(cuadro); if (!ESC || document.hidden || (estado === 'pausa' && !sucio)) { ult = 0; if (ESC) ESC.motor.descansa(); return; } // en pausa la imagen no cambia
    if (!ESC.motor.toca(ahora)) return;
    const dt = ult ? Math.min(0.05, (ahora - ult) / 1000) : 0; ult = ahora;
    // el tiempo del fotograma se reparte en pasos iguales: así el barco avanza lo justo en pantallas de 60, 90, 120 o 144 Hz
    if (estado !== 'pausa' && dt > 0) { const n = Math.max(1, Math.ceil(dt / STEP - 0.05)); for (let i = 0; i < n; i++) paso(dt / n); if (estado === 'juego') hud(); }
    sucio = estado !== 'pausa'; ESC.pinta(J);
    if (DEBUG) { fpsN++; fpsT += dt; if (fpsT > 0.5) { fps = Math.round(fpsN / fpsT); fpsN = fpsT = 0; dbg.textContent = `${fps} fps · ${ESC.motor.ritmo} · v ${J.v.toFixed(1)}`; } }
  }
  let dbg = null; if (DEBUG) { dbg = document.createElement('div'); dbg.style.cssText = 'position:fixed;left:6px;bottom:6px;font:11px monospace;color:#0f0;background:#0008;padding:3px 5px;pointer-events:none'; document.body.appendChild(dbg); }
  function coloca() { if (!ESC) return; const w = el.box.clientWidth, h = el.box.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (w && h) { ESC.tam(w, h, Math.round(w * d), Math.round(h * d)); sucio = true; } }

  // ---------------------------------------------------------------- controles
  function arranca() { Audio.unlock(); if (estado === 'inicio' || estado === 'fin') { D0 = J.D; empieza(); } }
  el.box.addEventListener('pointerdown', (e) => {
    Audio.unlock(); if (e.target.closest('a,button,.panel')) return;
    if (estado === 'juego') { puntero = { id: e.pointerId, x: e.clientX, tx }; try { el.box.setPointerCapture(e.pointerId); } catch (x) { /* nada */ } }
  });
  el.box.addEventListener('pointermove', (e) => {
    if (!puntero || e.pointerId !== puntero.id || estado !== 'juego') return;
    const u = (e.clientX - puntero.x) / el.box.clientWidth * ESC.W / ESC.F * (ESC.F > 80 ? 1.35 : 0.8); tx = clamp(puntero.tx + u, -LIM, LIM);
    if (Math.abs(puntero.tx + u) > LIM) { puntero.x = e.clientX; puntero.tx = tx; } // al llegar a la orilla, volver responde al instante
  });
  const suelta = (e) => { if (puntero && e.pointerId === puntero.id) puntero = null; }; el.box.addEventListener('pointerup', suelta); el.box.addEventListener('pointercancel', suelta);
  addEventListener('keydown', (e) => {
    const k = e.key; if (k === 'ArrowLeft' || k === 'a' || k === 'A') { tecla.i = true; e.preventDefault(); } else if (k === 'ArrowRight' || k === 'd' || k === 'D') { tecla.d = true; e.preventDefault(); }
    else if (k === 'Escape' || k === 'p' || k === 'P') { if (estado === 'pausa') sigue(); else pausa(); }
    else if ((k === ' ' || k === 'Enter') && !e.repeat) { if (e.target.closest && e.target.closest('a,button') && k === 'Enter') return; e.preventDefault(); if (estado === 'pausa') sigue(); else arranca(); }
  });
  addEventListener('keyup', (e) => { const k = e.key; if (k === 'ArrowLeft' || k === 'a' || k === 'A') { tecla.i = false; tx = J.x; } if (k === 'ArrowRight' || k === 'd' || k === 'D') { tecla.d = false; tx = J.x; } });
  el.btnStart.addEventListener('click', arranca); el.btnAgain.addEventListener('click', arranca); el.btnResume.addEventListener('click', sigue); el.btnPause.addEventListener('click', pausa);
  const boton = (b, get, set) => { const p = () => b.setAttribute('aria-pressed', String(get())); p(); b.addEventListener('click', () => { Audio.unlock(); set(!get()); p(); b.blur(); }); };
  boton(el.btnSfx, () => Audio.sfxOn, Audio.setSfx); boton(el.btnMusic, () => Audio.musicOn, Audio.setMusic);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pausa(); Audio.suspend(); } else Audio.resume(); });
  addEventListener('resize', coloca); addEventListener('orientationchange', () => setTimeout(coloca, 120));

  if (record) { el.startBest.hidden = false; el.startBestE.textContent = record; }
  if (window.CubePuntos) { const h = window.CubePuntos.hoy('catatumbo'); if (h) el.startHoy.textContent = `Hoy llevas ${h}.`; }
  window.CatatumboEscena.crear(el.canvas, { quieto: () => reduced, captura: /captura/.test(location.search) }).then((e) => {
    ESC = e; coloca(); const M = { moneda: 'moneda_gira', arepa: 'arepa_gira', brasa: 'brasa_arde', turbo: 'turbo_gira', tronco: 'tronco_flota', caiman: 'caiman_nada' };
    document.querySelectorAll('canvas[data-icon]').forEach((c) => ESC.icono(M[c.dataset.icon], c));
    estado = 'inicio'; el.app.classList.add('lista'); requestAnimationFrame(cuadro);
  }).catch((e) => { console.error(e); el.btnStart.disabled = true; el.btnStart.textContent = 'Este navegador no puede con el juego'; el.app.classList.add('lista'); });
  if (DEBUG) window.__cata = { J, get estado() { return estado; }, get datos() { return { entregas, propina, vidas, calor, carga, tiempo, v: J.v }; }, set dios(v) { dios = v; }, set tx(v) { tx = v; }, fase(i) { J.fa = J.fb = i; J.ft = 0; }, turbo() { carga = 0.9; cargaMas(0.2); }, vel(v) { J.v = v; }, calor(v) { calor = v; }, objs, paso, STEP, empieza, get fin() { return fin; }, get sigRayo() { return sigRayo; }, get dif() { return dif(); }, vel, OBST, LIM, get reto() { return retos.actual; }, get tx() { return tx; } };
})();
