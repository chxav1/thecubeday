/*
 * Carrera de arepas · The Cube Games (beta)
 * -----------------------------------------
 * Reglas y física del juego, a paso fijo (120 Hz). Lo que se ve lo pinta escena.js con el motor de luz (comun/motor.js).
 * Obstáculos, premios y partículas salen de listas fijas para no crear basura en cada fotograma.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------- ajustes
  const STEP = 1 / 120;
  const PHYS = {
    GRAVITY: 2000,
    JUMP_V: 465,
    HOLD_GRAVITY: 1000, // mientras se mantiene el salto, al subir
    HOLD_MAX: 0.17,
    FAST_FALL: 4800, // agacharse en el aire
    COYOTE: 0.07,
    BUFFER: 0.12,
    STOMP_V: 380, // rebote al pisar un bicho
    DOBLE_V: 400, // segundo salto, en el aire
  };
  // la velocidad crece de forma exponencial hasta que un obstáculo tarda VIEW_T segundos en cruzar la pantalla
  const SPEED = { START: 205, MAX: 640, TAU: 150, INTRO: 60, VIEW_T: 0.45, DIE_DECAY: 7, TURBO: 1.3 };
  const DIF_TAU = 48; // segundos: marca lo rápido que aparecen los enemigos difíciles y se juntan los huecos
  const PX_PER_M = 14;
  // metros extra. Las monedas no dan metros: cuentan aparte, multiplicadas por la racha, y llenan la fiebre
  const BONUS = { arepa: 5, dorada: 25, stomp: 3, smash: 1, roce: 1, reto: 25 };
  const RACHAS = [8, 20, 40, 70]; // premios seguidos para x2, x3, x4 y x5
  const FIEBRE = { moneda: 0.03, arepa: 0.08, dorada: 0.2, pisa: 0.05, roce: 0.03, reto: 0.3, dura: 5.5 }; // lo que llena la barra de fiebre
  const COMBO_T = 1.8; // segundos para encadenar la racha
  const POWER_T = { iman: 9, doble: 10, turbo: 5.5 };
  const CYCLE_S = 52;
  const CYCLE_START = 0.1;
  const GROUND_H = 30;
  const MILESTONE = 1000;
  const DIE_DELAY = 0.95;
  const RESTART_LOCK = 0.45;
  const ALTO = 174; // alto del mundo que se ve en apaisado
  const ANCHO_V = 208; // ancho del mundo que se ve en vertical
  const GROUND_VIS = 26; // franja mínima de tierra bajo la hierba
  const TRAMO = 500; // metros que dura cada paisaje
  const TAP_DECIDE = 0.05; // s que se espera para distinguir un toque de un deslizamiento hacia abajo
  const RECORD_KEY = 'carrera_record_v2';


  const OBST = {
    empanadas2: { box: [2, 2, 14, 8] },
    empanadas4: { box: [2, 2, 14, 16] },
    tequenos: { box: [1, 4, 15, 11] },
    tequenos2: { box: [1, 4, 28, 11] },
    budare: { box: [1, 2, 22, 8], anim: 7 },
    sacos2: { box: [2, 2, 12, 18] },
    sacos3: { box: [2, 2, 13, 26] },
    zamuro: { box: [2, 4, 16, 6], anim: 9, fly: true, vx: 30, stomp: true },
    picada: { sprite: 'zamuro', box: [2, 4, 16, 6], anim: 14, fly: true, vx: 45, swoop: true, stomp: true },
    bombardero: { sprite: 'zamuro', box: [2, 4, 16, 6], anim: 11, fly: true, vx: 12, stomp: true, suelta: true },
    guacamaya: { box: [2, 4, 18, 6], anim: 11, fly: true, vx: 78, stomp: true },
    coco: { box: [1, 1, 9, 9], anim: 12, vx: 105, roll: true },
    cocoAlto: { sprite: 'coco', box: [1, 1, 9, 9], anim: 14, vx: 60, bote: 46 },
    iguana: { box: [2, 1, 20, 5], anim: 8, vx: 34, stomp: true },
    iguanaSalta: { sprite: 'iguana', box: [2, 1, 20, 5], anim: 12, vx: 48, stomp: true, brinca: true },
    estampida: { sprite: 'iguana', box: [2, 1, 20, 5], anim: 14, vx: 70, stomp: true },
  };
  const REASONS = {
    empanadas2: 'Tropezaste con las empanadas.',
    empanadas4: 'Esa torre de empanadas era muy alta.',
    tequenos: 'La caja de tequeños ganó esta vez.',
    tequenos2: 'Dos cajas de tequeños, nada menos.',
    budare: '¡Uy, el budare quema!',
    sacos2: 'Los sacos de maíz no se apartan.',
    sacos3: 'Los sacos de maíz no se apartan.',
    zamuro: 'El zamuro te pilló.',
    picada: 'Ese zamuro bajó en picada.',
    bombardero: 'El zamuro te pilló.',
    cocoAlto: 'Ese coco botaba demasiado.',
    iguanaSalta: 'Una iguana saltarina. Lo que faltaba.',
    estampida: 'Te arrolló la estampida.',
    guacamaya: 'La guacamaya iba con prisa.',
    coco: 'Un coco rodando, quién lo iba a decir.',
    iguana: 'La iguana se deja pisar... pero por arriba, papi.',
  };
  // minD: dificultad (0 a 1) a la que empieza a salir. 0,2 son unos 11 s de carrera; 0,45, medio minuto
  const PATTERNS = [
    { id: 'suelo', minD: 0, w: 3 },
    { id: 'iguana', minD: 0, w: 2.4 },
    { id: 'pajaro', minD: 0.04, w: 2 },
    { id: 'coco', minD: 0.08, w: 1.5 },
    { id: 'combo', minD: 0.12, w: 1.6 },
    { id: 'iguanas', minD: 0.14, w: 1.6 },
    { id: 'doble', minD: 0.2, w: 1.9 },
    { id: 'picada', minD: 0.2, w: 1.4 },
    { id: 'tunel', minD: 0.25, w: 1.3 },
    { id: 'iguanaSalta', minD: 0.28, w: 1.2 },
    { id: 'bandada', minD: 0.32, w: 1.4 },
    { id: 'guacamaya', minD: 0.35, w: 1.1 },
    { id: 'cocoAlto', minD: 0.38, w: 1.2 },
    { id: 'pinza', minD: 0.4, w: 1.5 },
    { id: 'bombardero', minD: 0.45, w: 1.3 },
    { id: 'muralla', minD: 0.48, w: 1.2 },
    { id: 'triple', minD: 0.5, w: 1.6 },
    { id: 'cadena', minD: 0.65, w: 2.2 },
  ];
  const BIRD_Y = { bajo: -12, medio: -21, alto: -44, cielo: -64 };
  const BIRD_BOX_BOTTOM = 10;
  const FW_COLS = [[1, 0.81, 0.1], [0.25, 0.5, 1], [1, 0.25, 0.2], [1, 0.97, 0.9], [1, 0.6, 0.1]];

  // ---------------------------------------------------------------- estado
  const el = {
    app: $('app'), box: $('box'), canvas: $('game'), hud: $('hud'),
    hudM: $('hudM'), hudA: $('hudA'), hudC: $('hudC'), hudRec: $('hudRec'), hudDist: $('hudDist'),
    combo: $('combo'), comboX: $('comboX'), comboN: $('comboN'), comboBar: $('comboBar'),
    banner: $('banner'), bannerT: $('bannerT'), bannerS: $('bannerS'),
    pStart: $('pStart'), pOver: $('pOver'), pPause: $('pPause'),
    btnStart: $('btnStart'), btnAgain: $('btnAgain'), btnResume: $('btnResume'),
    btnSfx: $('btnSfx'), btnMusic: $('btnMusic'), btnPause: $('btnPause'),
    startHoy: $('startHoy'), startBest: $('startBest'), startBestM: $('startBestM'),
    overReason: $('overReason'), overM: $('overM'), overA: $('overA'), overC: $('overC'), overR: $('overR'),
    overRec: $('overRec'), overFalta: $('overFalta'), fiebre: $('fiebre'), fiebreBar: $('fiebreBar'), reto: $('reto'), overNew: $('overNew'), overPts: $('overPts'), overNote: $('overNote'), live: $('live'),
  };
  const chips = {};
  document.querySelectorAll('.chip[data-power]').forEach((c) => { chips[c.dataset.power] = { el: c, bar: c.querySelector('i'), shown: -1 }; });
  const Audio = window.CarreraAudio;
  const DEBUG = /[?&]debug\b/.test(location.search);

  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mqCoarse = matchMedia('(pointer: coarse)');
  let reduced = mqReduce.matches;

  let W = 320, H = 200, GROUND = 170, PLAYER_X = 26;
  let SPR = null, ESC = null;
  // viaje por Venezuela: paisaje actual, el anterior mientras cambia y por dónde entra el suelo nuevo
  const viaje = { i: 0, ant: -1, cambio: 1, costura: -1e9, n: 0 };

  let state = 'loading'; // loading | intro | playing | dying | over | paused
  let pausedFrom = 'playing';
  let cam = 0, prevCam = 0, speed = SPEED.INTRO, runT = 0, dist = 0, bonus = 0, metres = 0, lastMilestone = 0;
  let arepas = 0, coins = 0, stomps = 0, bestCombo = 0;
  let combo = 0, comboT = 0, comboMult = 1;
  let cycle = CYCLE_START, time = 0, dieT = 0, overT = 0, deathBy = 'empanadas2';
  let record = 0, awarded = false;
  let nextObstX = 0, lastPattern = '', samePatternCount = 0, lastPowerT = -99, quietUntil = 0;
  let fiebre = 0, fiebres = 0, enFiebre = false, avisado = false; // barra que llenan los premios; llena, cinco segundos arrasando
  let shakeT = 0, shakeMag = 0, flashA = 0, invulnT = 0, bannerT = 0, golpeA = 0, grisA = 0;
  const power = { iman: 0, escudo: 0, doble: 0, turbo: 0 };

  const player = {
    py: 0, prevPy: 0, vy: 0, onGround: true, ducking: false, coyote: 0, buffer: 0, holdT: 0,
    anim: 0, blinkT: 2.5, dustT: 0, hit: false, doble: true, pisas: 0,
  };
  const input = { jumpHeld: false, duckHeld: false, duckSources: 0, ptrId: -1, ptrY: 0, pending: false, pendingT: 0, swipeDuck: false };

  // ---------------------------------------------------------------- pools
  function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
  const obstacles = pool(40, () => ({ on: false, type: '', x: 0, prevX: 0, y: 0, baseY: 0, toY: 0, vx: 0, vy: 0, ph: 0, dead: 0, dive: -1, roce: 99, paso: false }));
  // goods: 0 moneda, 1 arepa, 2 arepa dorada, 3 potenciador (kind)
  const goods = pool(200, () => ({ on: false, type: 0, kind: '', x: 0, y: 0, ph: 0 }));
  const parts = pool(220, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 0, max: 1, kind: 0, col: 0 }));
  const pops = pool(24, () => ({ on: false, x: 0, y: 0, life: 0, str: '', c: null, g: 1 }));
  const MIX = { a: 0, b: 0, t: 0, night: 0, dusk: 0 };

  const retos = window.CubeRetos.crear({
    el: el.reto,
    lista: [
      { id: 'moneda', n: (k) => 12 + k * 6, t: (n) => `Coge ${n} monedas` },
      { id: 'pisa', n: (k) => 2 + k, t: (n) => `Pisa ${n} bichos` },
      { id: 'doble', n: (k) => 3 + k * 2, t: (n) => `Haz ${n} saltos dobles` },
      { id: 'agacha', n: (k) => 1 + k, t: (n) => `Agáchate bajo ${n} pájaros`, desde: 1 },
      { id: 'roce', n: (k) => 2 + k, t: (n) => `Esquiva ${n} por los pelos`, desde: 1 },
      { id: 'arepa', n: (k) => 1 + k, t: (n) => `Coge ${n} arepas`, desde: 1 },
      { id: 'racha', n: (k) => 15 + k * 10, t: (n) => `Llega a racha ${n}`, max: true },
      { id: 'cadena', n: (k) => Math.min(5, 1 + Math.ceil(k / 2)), t: (n) => `Pisa ${n} sin tocar el suelo`, max: true, desde: 2 },
    ],
    premia() { bonus += BONUS.reto; addPop(PLAYER_X + 10, GROUND + player.py - 48, '+' + BONUS.reto, '#ffcf00'); showBanner('¡Reto cumplido!', `+${BONUS.reto} m`); Audio.play('reto'); llena(FIEBRE.reto); },
  });
  function take(list) { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; }

  let seed = (Date.now() ^ 0x5bd1e995) >>> 0;
  function rnd() { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------- hora del día
  function updateMix() {
    const p = ((cycle % 1) + 1) % 1;
    let a, b, t;
    if (p < 0.08) { a = 1; b = 0; t = p / 0.08; }
    else if (p < 0.42) { a = 0; b = 0; t = 0; }
    else if (p < 0.5) { a = 0; b = 1; t = (p - 0.42) / 0.08; }
    else if (p < 0.58) { a = 1; b = 2; t = (p - 0.5) / 0.08; }
    else if (p < 0.92) { a = 2; b = 2; t = 0; }
    else { a = 2; b = 1; t = (p - 0.92) / 0.08; }
    t = t * t * (3 - 2 * t);
    MIX.a = a; MIX.b = b; MIX.t = t;
    MIX.night = (a === 2 ? 1 - t : 0) + (b === 2 ? t : 0);
    MIX.dusk = (a === 1 ? 1 - t : 0) + (b === 1 ? t : 0);
  }

  // ---------------------------------------------------------------- tamaño (pantalla completa)
  function layout() {
    const portrait = innerHeight > innerWidth;
    const touch = mqCoarse.matches || 'ontouchstart' in window;
    el.app.classList.toggle('is-portrait', portrait);
    document.documentElement.classList.toggle('is-touch', touch);
    const r = el.box.getBoundingClientRect();
    const bw = Math.max(200, r.width), bh = Math.max(150, r.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (portrait) { W = ANCHO_V; H = Math.round((W * bh) / bw); } else { H = ALTO; W = Math.round((H * bw) / bh); if (W < 250) { W = 250; H = Math.round((W * bh) / bw); } }
    // la hierba un poco por encima del borde y debajo solo tierra
    GROUND = H - Math.max(GROUND_VIS, Math.min(64, Math.round(H * 0.18)));
    PLAYER_X = W < 300 ? 14 : 30;
    el.app.style.setProperty('--suelo', Math.round((H - GROUND) * bh / H) + 'px'); // el marcador ocupa justo la tierra
    if (ESC) ESC.tam(W, H, Math.round(bw * dpr), Math.round(bh * dpr), GROUND);
    if (state !== 'loading') render(1);
  }

  // ---------------------------------------------------------------- partida
  // depende del tiempo y no de la velocidad: en vertical se ve menos camino y la velocidad máxima es menor
  function difficulty() { return 1 - Math.exp(-runT / DIF_TAU); }
  function maxSpeed() { return Math.min(SPEED.MAX, (W - PLAYER_X) / SPEED.VIEW_T); }

  function clearWorld() {
    obstacles.forEach((o) => { o.on = false; });
    goods.forEach((g) => { g.on = false; });
    pops.forEach((p) => { p.on = false; });
  }

  function startRun() {
    if (state === 'playing') return;
    Audio.unlock();
    clearWorld();
    state = 'playing';
    runT = 0; dist = 0; bonus = 0; metres = 0; lastMilestone = 0;
    arepas = 0; coins = 0; stomps = 0; bestCombo = 0; combo = 0; comboT = 0; comboMult = 1;
    power.iman = 0; power.escudo = 0; power.doble = 0; power.turbo = 0;
    fiebre = 0; fiebres = 0; enFiebre = false; avisado = false; player.doble = true; player.pisas = 0;
    invulnT = 0; lastPowerT = -99; quietUntil = 0;
    speed = SPEED.START; cycle = CYCLE_START; awarded = false; grisA = 0;
    if (window.CubePuntos) window.CubePuntos.empieza('carrera');
    if (viaje.i !== 0) ponPaisaje(0, true);
    viaje.n = 0; ESC.cargaBioma(1).catch(() => {});
    player.py = 0; player.prevPy = 0; player.vy = 0; player.onGround = true; player.hit = false; player.ducking = false;
    input.jumpHeld = false; input.pending = false;
    nextObstX = cam + W + 110;
    lastPattern = ''; samePatternCount = 0;
    hidePanel(el.pStart); hidePanel(el.pOver); el.pPause.hidden = true;
    el.app.classList.add('is-playing');
    el.btnPause.hidden = false;
    el.hudRec.textContent = record;
    shownM = -1; shownA = -1; shownC = -1;
    syncHud(true);
    Audio.play('start');
    Audio.estrella(false); Audio.ritmo(1); Audio.music(true);
    retos.empieza();
  }

  function die(type) {
    if (state !== 'playing' || (DEBUG && dbg.god)) return;
    state = 'dying';
    deathBy = type;
    dieT = 0;
    player.hit = true;
    player.vy = -260;
    player.onGround = false;
    player.ducking = false;
    input.pending = false;
    shake(0.3, 6);
    if (!reduced) { flashA = 0.6; golpeA = 1; }
    Audio.estrella(false); Audio.play('hit');
    for (let i = 0; i < 12; i++) spawnPart(PLAYER_X + 20, GROUND + player.py - 12, (rnd() - 0.3) * 160, -60 - rnd() * 130, 500, 0.5 + rnd() * 0.3, 2, 0);
  }

  function gameOver() {
    state = 'over';
    overT = 0;
    el.btnPause.hidden = true; retos.para();
    el.app.classList.remove('is-playing');
    Audio.music(false);
    const final = metres;
    let isNew = false;
    if (final > record) { record = final; isNew = true; try { localStorage.setItem(RECORD_KEY, String(record)); } catch (e) { /* nada */ } }
    let res = null;
    if (!awarded) {
      awarded = true;
      if (window.CubePuntos) res = window.CubePuntos.add('carrera', 'partida', final);
    }
    el.overReason.textContent = REASONS[deathBy] || '';
    el.overM.textContent = final;
    el.overA.textContent = arepas;
    el.overC.textContent = coins;
    el.overR.textContent = bestCombo;
    el.overRec.textContent = record;
    el.overNew.hidden = !isNew || final === 0;
    el.overFalta.textContent = !isNew && record > final ? `Te quedaste a ${record - final} m.` : '';
    if (res) {
      el.overPts.textContent = res.sumados > 0 ? `+${res.sumados} ${res.sumados === 1 ? 'punto' : 'puntos'}` : '';
      if (res.aviso) el.overNote.textContent = res.aviso;
      else if (res.tope) el.overNote.textContent = res.sumados > 0
        ? `Con esto llegas al máximo de hoy (300). Total: ${res.total} ${res.total === 1 ? 'punto' : 'puntos'}.`
        : 'Hoy ya tienes los 300 puntos de este juego. Mañana más.';
      else if (res.sumados > 0) el.overNote.textContent = `Total en The Cube Games: ${res.total} ${res.total === 1 ? 'punto' : 'puntos'}.`;
      else el.overNote.textContent = 'Corre al menos 100 m para sumar puntos.';
    } else {
      el.overPts.textContent = '';
      el.overNote.textContent = '';
    }
    el.pOver.hidden = false;
    el.pOver.classList.remove('leaving');
    el.live.textContent = `Fin de la carrera. ${final} metros. ${el.overPts.textContent}`;
    setTimeout(() => { if (state === 'over') el.btnAgain.focus({ preventScroll: true }); }, 60);
  }

  function hidePanel(p) {
    if (p.hidden) return;
    if (reduced) { p.hidden = true; return; }
    p.classList.add('leaving');
    setTimeout(() => { p.hidden = true; p.classList.remove('leaving'); }, 220);
  }

  function pause() {
    if (state !== 'playing' && state !== 'dying') return;
    pausedFrom = state;
    state = 'paused';
    input.jumpHeld = false; input.pending = false;
    el.pPause.hidden = false;
    Audio.music(false);
    Audio.play('pause');
    el.btnResume.focus({ preventScroll: true });
  }
  function resume() {
    if (state !== 'paused') return;
    state = pausedFrom;
    el.pPause.hidden = true;
    last = performance.now();
    acc = 0;
    if (state === 'playing') Audio.music(true);
    kick();
  }

  function shake(t, mag) { if (reduced) return; shakeT = Math.max(shakeT, t); shakeMag = Math.max(shakeMag, mag); }

  // ---------------------------------------------------------------- aparición
  function setOf(type) { return SPR[OBST[type].sprite || type]; }
  function addObstacle(type, x, yTop, suelto) {
    const o = take(obstacles);
    if (!o) return null;
    const set = setOf(type), vx = OBST[type].vx || 0;
    // los que se mueven salen más lejos, para cruzarse con Chigüi justo en el punto pensado: así los huecos son siempre justos
    if (!suelto) x += (vx * Math.max(0, x - cam - PLAYER_X)) / speed;
    o.on = true; o.type = type; o.x = x; o.prevX = x; o.ph = rnd() * 10; o.dead = 0; o.dive = -1;
    o.y = yTop === undefined ? -(set.h - (set.pad || 0)) : yTop;
    o.baseY = o.y; o.toY = o.y;
    o.vx = vx; o.vy = 0; o.roce = 99; o.paso = false;
    return o;
  }
  function addGood(x, y, type, kind) {
    const g = take(goods);
    if (!g) return;
    g.on = true; g.type = type; g.kind = kind || ''; g.x = x; g.y = y; g.ph = rnd() * 6;
  }
  // los grupos sencillos van dejando sitio a los difíciles
  const peso = (p, d) => (p.minD < 0.15 ? p.w * (1 - 0.65 * d) : p.w);
  function pickPattern(d) {
    let total = 0;
    for (let i = 0; i < PATTERNS.length; i++) {
      const p = PATTERNS[i];
      if (d >= p.minD && !(p.id === lastPattern && samePatternCount >= 2)) total += peso(p, d);
    }
    let k = rnd() * total;
    for (let i = 0; i < PATTERNS.length; i++) {
      const p = PATTERNS[i];
      if (d < p.minD || (p.id === lastPattern && samePatternCount >= 2)) continue;
      k -= peso(p, d);
      if (k <= 0) return p.id;
    }
    return 'suelo';
  }
  const GROUND_SETS = [['empanadas2', 'tequenos', 'budare'], ['empanadas4', 'tequenos2'], ['sacos2'], ['sacos3']];
  function groundType(d) {
    const tiers = d < 0.1 ? 1 : d < 0.2 ? 2 : d < 0.4 ? 3 : 4;
    const tier = Math.floor(rnd() * tiers);
    const list = GROUND_SETS[tier];
    return list[Math.floor(rnd() * list.length)];
  }
  function birdHeight(d) {
    const r = rnd();
    if (r < 0.38) return BIRD_Y.bajo;
    if (r < 0.38 + 0.22 + 0.2 * d) return BIRD_Y.medio;
    return BIRD_Y.alto;
  }

  // monedas en arco siguiendo un salto, centradas en cx; h = altura del obstáculo
  function arcOf(cx, h, type) {
    const n = 3, span = 24;
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) / ((n - 1) / 2);
      addGood(cx + (i - (n - 1) / 2) * span - 5, -(h + 16 + 20 * (1 - u * u)) - 4, i === 1 && type ? type : 0);
    }
  }
  function lineOf(x, n, y, wave) {
    for (let i = 0; i < n; i++) addGood(x + i * 20, y + (wave ? Math.round(Math.sin(i * 0.9) * 10) : 0), 0);
  }

  function spawnGroup(x) {
    const d = difficulty();
    const id = pickPattern(d);
    if (id === lastPattern) samePatternCount++; else { lastPattern = id; samePatternCount = 1; }
    let width = 0;
    const special = rnd() < 0.18 ? 1 : rnd() < 0.06 ? 2 : 0; // arepa o arepa dorada en lugar de moneda
    const landing = speed * lerp(0.7, 0.55, d) + 24;
    if (id === 'suelo') {
      const t = groundType(d);
      addObstacle(t, x);
      width = SPR[t].w;
      if (rnd() < 0.5) arcOf(x + width / 2, SPR[t].h, special);
    } else if (id === 'iguana') {
      addObstacle('iguana', x);
      width = SPR.iguana.w;
      if (rnd() < 0.5) arcOf(x + width / 2 - 8, 14, special);
    } else if (id === 'iguanas') {
      const gap = 22 + speed * 0.32, n = d > 0.5 && rnd() < 0.5 ? 3 : 2, paso = SPR.iguana.w + gap;
      for (let i = 0; i < n; i++) { addObstacle('iguana', x + i * paso); if (i) arcOf(x + i * paso - gap / 2, 20, 0); }
      width = SPR.iguana.w + (n - 1) * paso;
    } else if (id === 'pajaro' || id === 'guacamaya') {
      const type = id === 'pajaro' ? 'zamuro' : 'guacamaya';
      const y = birdHeight(d);
      addObstacle(type, x, y);
      width = SPR[type].w;
      if (y === BIRD_Y.alto) lineOf(x - 8, 3, -12, false);
      else if (y === BIRD_Y.bajo && rnd() < 0.6) arcOf(x + width / 2, 10, special);
      else if (y === BIRD_Y.medio && rnd() < 0.5) lineOf(x - 6, 3, -7, false);
    } else if (id === 'picada') {
      const o = addObstacle('picada', x, BIRD_Y.cielo);
      if (o) { o.toY = rnd() < 0.5 ? BIRD_Y.medio : BIRD_Y.bajo; }
      width = SPR.zamuro.w;
    } else if (id === 'coco') {
      addObstacle('coco', x);
      width = SPR.coco.w;
      if (rnd() < 0.5) arcOf(x + 5, 12, special);
    } else if (id === 'combo') {
      const base = groundType(Math.min(d, 0.3));
      addObstacle(base, x);
      addObstacle('zamuro', x + SPR[base].w + landing + 20, BIRD_Y.medio);
      width = SPR[base].w + landing + 20 + SPR.zamuro.w;
      arcOf(x + SPR[base].w / 2, SPR[base].h, special);
    } else if (id === 'doble') {
      const a = groundType(Math.min(d, 0.25)), b = groundType(d);
      addObstacle(a, x);
      addObstacle(b, x + SPR[a].w + landing);
      width = SPR[a].w + landing + SPR[b].w;
      if (rnd() < 0.5) arcOf(x + SPR[a].w + landing / 2, 0, special);
    } else if (id === 'pinza') {
      // pájaro bajo (salta) y, justo después, uno medio (agáchate)
      addObstacle('zamuro', x, BIRD_Y.bajo);
      addObstacle('zamuro', x + SPR.zamuro.w + landing + 34, BIRD_Y.medio);
      width = SPR.zamuro.w * 2 + landing + 34;
    } else if (id === 'triple') {
      let xx = x;
      for (let i = 0; i < 3; i++) {
        const t = i === 1 ? 'iguana' : groundType(0.05);
        addObstacle(t, xx);
        xx += SPR[t].w + (i < 2 ? landing : 0);
      }
      width = xx - x;
    } else if (id === 'iguanaSalta' || id === 'cocoAlto') {
      addObstacle(id, x);
      width = setOf(id).w;
    } else if (id === 'tunel') {
      // pájaros medianos en fila: hay que aguantar agachado, con monedas por debajo
      const n = 2 + (rnd() < d ? 1 : 0), paso = SPR.zamuro.w + 30;
      for (let i = 0; i < n; i++) addObstacle('zamuro', x + i * paso, BIRD_Y.medio);
      width = SPR.zamuro.w + (n - 1) * paso;
      lineOf(x - 4, Math.floor(width / 15), -12, false);
    } else if (id === 'bandada') {
      // pájaros bajos separados justo lo que dura un rebote: se pueden pisar uno tras otro
      const n = 2 + (rnd() < d ? 1 : 0), paso = SPR.zamuro.w + speed * 0.42;
      for (let i = 0; i < n; i++) { addObstacle('zamuro', x + i * paso, BIRD_Y.bajo); arcOf(x + i * paso + paso / 2, 26, i === n - 1 ? special : 0); }
      width = SPR.zamuro.w + (n - 1) * paso;
    } else if (id === 'bombardero') {
      addObstacle('bombardero', x, BIRD_Y.alto - 10);
      width = SPR.zamuro.w;
    } else if (id === 'muralla') {
      const a = groundType(0.3), b = groundType(1);
      addObstacle(a, x); addObstacle(b, x + SPR[a].w + 6);
      width = SPR[a].w + SPR[b].w + 6;
      arcOf(x + width / 2, 44, special || 1);
    } else if (id === 'cadena') {
      // tres o cuatro seguidos, mezclando saltar y agacharse
      let xx = x; const n = 3 + (rnd() < d - 0.4 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const r = rnd(), t = r < 0.42 ? groundType(0.35) : r < 0.7 ? 'iguana' : 'zamuro';
        addObstacle(t, xx, t === 'zamuro' ? (rnd() < 0.6 ? BIRD_Y.medio : BIRD_Y.bajo) : undefined);
        if (t !== 'zamuro' && rnd() < 0.7) arcOf(xx + SPR[t].w / 2, SPR[t].h, 0);
        xx += SPR[t].w + (i < n - 1 ? landing + 8 : 0);
      }
      width = xx - x;
    }
    // hueco hasta el siguiente grupo
    const gapT = lerp(0.62, 0.36, d) + rnd() * lerp(0.36, 0.16, d);
    const gap = Math.max(70, speed * gapT);
    if (gap > 60) {
      const n = clamp(Math.floor((gap * 0.5) / 20), 3, 5), r = rnd(), gx = x + width + gap * 0.16;
      if (r < 0.4) lineOf(gx, n, -17, false);
      else if (r < 0.62) lineOf(gx, n, -46, false);
      else lineOf(gx, n, -30, true);
      if (rnd() < 0.14) addGood(gx + (n * 20) / 2, -92, 2); // arepa dorada: pide salto doble
    }
    // potenciador de vez en cuando
    if (runT > 9 && runT - lastPowerT > 13 && rnd() < 0.25 && gap > 90) {
      lastPowerT = runT;
      const kinds = ['iman', 'escudo', 'doble', 'turbo'];
      addGood(x + width + gap * 0.6, -40 - Math.floor(rnd() * 16), 3, kinds[Math.floor(rnd() * kinds.length)]);
    }
    nextObstX = x + width + gap;
  }

  // cambio de paisaje: las capas nuevas suben desde el suelo y la tierra nueva entra por la derecha
  function ponPaisaje(i, ya) {
    viaje.ant = ya ? -1 : viaje.i; viaje.i = i; viaje.cambio = ya ? 1 : 0; viaje.costura = ya ? -1e9 : cam + W + 20;
  }
  function miraPaisaje() {
    const n = Math.floor(metres / TRAMO);
    if (n <= viaje.n || viaje.cambio < 1) return;
    const i = n % ESC.BIOMAS.length;
    if (!ESC.lista(i)) { ESC.cargaBioma(i).catch(() => {}); return; }
    viaje.n = n; ponPaisaje(i, false);
    ESC.cargaBioma((i + 1) % ESC.BIOMAS.length).catch(() => {});
    if (n % 2) { showBanner(ESC.BIOMAS[i].nombre, ESC.BIOMAS[i].sub); Audio.play('meta'); }
  }

  // evento de cada 1000 m: lluvia de monedas, fuegos artificiales y un respiro
  function milestone(n) {
    Audio.play('meta');
    const x0 = Math.max(nextObstX, cam + W + 20);
    if (n % 2 === 0) {
      // miles pares: estampida de iguanas, para pisarlas en cadena
      showBanner('¡Estampida!', 'Písalas sin tocar el suelo');
      const cuantas = Math.min(9, 5 + n / 2), paso = SPR.iguana.w + speed * 0.52;
      for (let k = 0; k < cuantas; k++) { addObstacle('estampida', x0 + speed * 0.8 + k * paso); if (k) arcOf(x0 + speed * 0.8 + k * paso - paso / 2 + 11, 24, k % 3 === 0 ? 1 : 0); }
      nextObstX = Math.max(nextObstX, x0 + speed * 1.5 + cuantas * paso);
      return;
    }
    showBanner(`¡${n * MILESTONE} m!`, 'Llegas a ' + ESC.BIOMAS[(n * 2) % ESC.BIOMAS.length].nombre);
    quietUntil = cam + W + speed * 1.7;
    for (let k = 0; k < 4; k++) {
      const gx = x0 + k * 70;
      for (let i = 0; i < 4; i++) addGood(gx + i * 17, -17 - Math.round(Math.abs(Math.sin((i / 3) * Math.PI)) * 40), i === 2 && k === 2 ? 2 : 0);
    }
    nextObstX = Math.max(nextObstX, quietUntil);
    for (let k = 0; k < (reduced ? 1 : 3); k++) firework(W * (0.25 + 0.25 * k) + rnd() * 30, 30 + rnd() * Math.max(20, GROUND - 140));
    if (!reduced) { el.hudDist.classList.remove('pulse'); void el.hudDist.offsetWidth; el.hudDist.classList.add('pulse'); }
  }
  function showBanner(t, sub) {
    el.bannerT.textContent = t;
    el.bannerS.textContent = sub;
    el.banner.hidden = false;
    el.banner.classList.remove('show'); void el.banner.offsetWidth; el.banner.classList.add('show');
    bannerT = 2.2;
  }

  // ---------------------------------------------------------------- partículas
  // kind: 0 polvo, 1 chispa, 2 estrella dorada / golpe, 3 fuego artificial (col), 4 trozo (col)
  function spawnPart(x, y, vx, vy, g, life, kind, col) {
    const p = take(parts);
    if (!p) return;
    p.on = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.g = g; p.life = life; p.max = life; p.kind = kind; p.col = col || 0;
  }
  function dust(n, x, y, spread) {
    for (let i = 0; i < n; i++) spawnPart(x + rnd() * 4, y - rnd() * 2, -30 - rnd() * spread, -10 - rnd() * 25, 60, 0.3 + rnd() * 0.2, 0, 0);
  }
  function firework(x, y) {
    Audio.play('boom');
    const col = Math.floor(rnd() * FW_COLS.length);
    const n = reduced ? 14 : 26;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, v = 50 + rnd() * 25;
      spawnPart(x, y, Math.cos(a) * v, Math.sin(a) * v, 40, 0.9 + rnd() * 0.4, 3, (col + (i % 3 === 0 ? 1 : 0)) % FW_COLS.length);
    }
  }
  function debris(x, y, col) {
    for (let i = 0; i < 10; i++) spawnPart(x + rnd() * 10, y + rnd() * 8, (rnd() - 0.2) * 160 + speed * 0.2, -80 - rnd() * 120, 600, 0.5 + rnd() * 0.3, 4, col);
  }
  const hexas = {};
  function hexa(c) { return hexas[c] || (hexas[c] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)); }
  function addPop(x, y, str, color) {
    const p = take(pops);
    if (!p) return;
    p.on = true; p.x = x; p.y = y; p.life = 0.8; p.str = str; p.c = hexa(color); p.g = str[0] === 'x' ? 2 : 1;
  }

  // ---------------------------------------------------------------- racha y premios
  let popT = -9;
  function addScore(base, x, y, color, moneda) {
    combo++;
    comboT = COMBO_T;
    if (combo > bestCombo) bestCombo = combo;
    let mult = 1; while (mult <= RACHAS.length && combo >= RACHAS[mult - 1]) mult++;
    retos.llega('racha', combo);
    if (mult > comboMult) { Audio.play('racha', mult); addPop(PLAYER_X + 4, GROUND + player.py - 40, 'x' + mult, '#ff9500'); }
    comboMult = mult;
    const v = base * (power.doble > 0 ? 2 : 1) * (moneda ? mult : 1);
    if (moneda) coins += v; else bonus += v;
    if (!moneda || time - popT > 0.16) { if (moneda) popT = time; addPop(x, y, '+' + v, color); }
    return v;
  }

  // ---------------------------------------------------------------- actualización
  function doJump() {
    player.vy = -PHYS.JUMP_V;
    player.onGround = false;
    player.coyote = 0;
    player.buffer = 0;
    player.holdT = 0;
    player.ducking = false;
    Audio.play('jump');
    dust(4, PLAYER_X + 8, GROUND, 30);
  }

  function saltoDoble() {
    const p = player;
    p.vy = -PHYS.DOBLE_V; p.buffer = 0; p.holdT = PHYS.HOLD_MAX; p.doble = false; p.ducking = false;
    Audio.play('doble'); retos.suma('doble');
    for (let i = 0; i < 9; i++) spawnPart(PLAYER_X + 8 + rnd() * 18, GROUND + p.py, (rnd() - 0.5) * 130 - 20, 30 + rnd() * 50, 0, 0.28, 1, 0);
  }

  function updatePlayer(dt) {
    const p = player;
    p.prevPy = p.py;
    if (state === 'playing') {
      if (p.buffer > 0) p.buffer -= dt;
      if (p.onGround) p.coyote = PHYS.COYOTE; else if (p.coyote > 0) p.coyote -= dt;
      if (p.buffer > 0 && p.coyote > 0) doJump();
      // en el aire, otro toque salta otra vez; si ya se está cayendo casi en el suelo, se guarda para el salto normal
      else if (p.buffer > 0 && p.doble && !p.onGround && !(p.vy > 0 && p.py > -13)) saltoDoble();
    }
    let g = PHYS.GRAVITY;
    if (state === 'playing' && p.vy < 0 && input.jumpHeld && p.holdT < PHYS.HOLD_MAX) { g = PHYS.HOLD_GRAVITY; p.holdT += dt; }
    if (state === 'playing' && input.duckHeld && !p.onGround) g = PHYS.FAST_FALL;
    if (!p.onGround) {
      p.vy += g * dt;
      p.py += p.vy * dt;
      if (p.py >= 0) {
        p.py = 0; p.vy = 0; p.onGround = true; p.doble = true; p.pisas = 0;
        if (state === 'playing') { dust(5, PLAYER_X + 8, GROUND, 50); Audio.play('land'); }
      }
    }
    const wasDucking = p.ducking;
    p.ducking = state === 'playing' && input.duckHeld && p.onGround;
    if (p.ducking && !wasDucking) Audio.play('duck');
    p.anim += dt * (state === 'intro' ? 8 : 7 + speed / 30);
    if (p.blinkT > 0) p.blinkT -= dt; else p.blinkT = 2 + rnd() * 3;
    if (state === 'playing' && p.onGround && !p.ducking) {
      p.dustT -= dt;
      if (p.dustT <= 0) { p.dustT = 0.15 - difficulty() * 0.06; spawnPart(PLAYER_X + 8, GROUND - 1, -20 - speed * 0.15, -8 - rnd() * 12, 40, 0.28, 0, 0); }
    }
    if (power.turbo > 0 && state === 'playing' && rnd() < 0.5) spawnPart(PLAYER_X + 4, GROUND + p.py - 6 - rnd() * 14, -120 - rnd() * 60, (rnd() - 0.5) * 20, 0, 0.3, 2, 0);
  }

  function playerBox(out) {
    const set = player.ducking ? SPR.chiguireDuck : SPR.chiguireRun;
    const top = GROUND + player.py - (set.h - set.pad);
    out[0] = PLAYER_X + set.box[0]; out[1] = top + set.box[1]; out[2] = set.box[2]; out[3] = set.box[3];
    return out;
  }
  const pb = [0, 0, 0, 0];
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

  function smash(o, sx) {
    o.on = false;
    stompsOrSmash(sx, GROUND + o.y, BONUS.smash);
    Audio.play('smash');
    debris(sx, GROUND + o.y, 4);
    shake(0.12, 3);
  }
  function stompsOrSmash(x, y, base) { addScore(base, x, y - 6, '#fff6e8'); }

  // la barra de fiebre: se llena con premios y, llena, arrasa con todo durante unos segundos
  function llena(v) {
    if (enFiebre || state !== 'playing') return;
    fiebre += v / (1 + fiebres * 0.18);
    if (fiebre < 1) return;
    fiebre = 1; fiebres++; enFiebre = true;
    power.turbo = FIEBRE.dura; power.iman = Math.max(power.iman, FIEBRE.dura);
    showBanner('¡Fiebre de arepas!', 'Llévatelo todo por delante');
    Audio.play('fiebre'); shake(0.3, 4); if (!reduced) flashA = 0.35;
    const x0 = cam + W + 10;
    for (let k = 0; k < 20; k++) addGood(x0 + k * 36, -20 - Math.round((Math.sin(k * 0.6) + 1) * 14), k % 7 === 6 ? 1 : 0); // un caminito, no un muro
  }
  // esquivar por muy poco también da premio
  function mideRoce(o, sx, oy, b) {
    if (o.paso || o.dead > 0) return;
    if (sx + b[0] < pb[0] + pb[2] && sx + b[0] + b[2] > pb[0]) o.roce = Math.min(o.roce, Math.max(oy - (pb[1] + pb[3]), pb[1] - (oy + b[3])));
    else if (sx + b[0] + b[2] <= pb[0]) {
      o.paso = true;
      if (OBST[o.type].fly && player.ducking) retos.suma('agacha');
      if (o.roce < 7 && power.turbo <= 0) { retos.suma('roce'); llena(FIEBRE.roce); addScore(BONUS.roce, PLAYER_X + 6, GROUND + player.py - 38, '#fff6e8'); Audio.play('roce'); for (let i = 0; i < 5; i++) spawnPart(PLAYER_X + 10, pb[1] + pb[3] / 2, -60 - rnd() * 80, (rnd() - 0.5) * 70, 0, 0.3, 1, 0); }
    }
  }

  function hitObstacle(o, sx, oy) {
    const def = OBST[o.type];
    if (def.stomp && player.vy > 40 && pb[1] + pb[3] - oy < 11) {
      // ¡pisada!
      o.dead = 0.45;
      o.vx = 0;
      player.vy = -PHYS.STOMP_V;
      player.holdT = 0;
      player.onGround = false;
      player.doble = true; player.pisas++; o.paso = true;
      stomps++; retos.suma('pisa'); retos.llega('cadena', player.pisas); llena(FIEBRE.pisa);
      addScore(BONUS.stomp * Math.min(5, player.pisas), sx, oy - 8, '#ffcf00');
      Audio.play('stomp', player.pisas);
      for (let i = 0; i < 8; i++) spawnPart(sx + 10 + rnd() * 16, oy, (rnd() - 0.5) * 120, -40 - rnd() * 80, 400, 0.4, 1, 0);
      shake(0.1, 2);
      return;
    }
    if (power.turbo > 0) { smash(o, sx); return; }
    if (invulnT > 0) return;
    if (power.escudo > 0) {
      power.escudo = 0;
      invulnT = 1.1;
      Audio.play('shield');
      smash(o, sx);
      if (!reduced) flashA = 0.3;
      return;
    }
    die(o.type);
  }

  function update(dt) {
    time += dt;
    prevCam = cam;
    if (state === 'intro') {
      speed = SPEED.INTRO;
      cam += speed * dt;
      updatePlayer(dt);
    } else if (state === 'playing') {
      runT += dt;
      if (input.pending) {
        input.pendingT += dt;
        if (input.pendingT >= TAP_DECIDE) { input.pending = false; input.jumpHeld = true; player.buffer = PHYS.BUFFER; }
      }
      speed = Math.min(SPEED.START * Math.exp(runT / SPEED.TAU), maxSpeed());
      Audio.ritmo(1 + 0.45 * difficulty());
      const v = speed * (power.turbo > 0 ? SPEED.TURBO : 1);
      cam += v * dt;
      dist += v * dt;
      cycle += dt / CYCLE_S;
      for (const k in power) if (k !== 'escudo' && power[k] > 0) { power[k] = Math.max(0, power[k] - dt); if (k === 'turbo' && power[k] === 0) { Audio.play('finEstrella'); invulnT = Math.max(invulnT, 0.9); if (enFiebre) { enFiebre = false; fiebre = 0; } } }
      if (enFiebre) fiebre = power.turbo / FIEBRE.dura;
      Audio.estrella(power.turbo > 0); // la música cambia mientras dura
      if (invulnT > 0) invulnT -= dt;
      if (comboT > 0) { comboT -= dt; if (comboT <= 0) { combo = 0; comboMult = 1; } }
      updatePlayer(dt);
      if (cam + W + 40 > nextObstX) spawnGroup(Math.max(nextObstX, cam + W + 10));
      playerBox(pb);
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        if (!o.on) continue;
        o.prevX = o.x;
        o.x -= o.vx * dt;
        const sx = o.x - cam;
        if (sx < -70) { o.on = false; continue; }
        if (o.dead > 0) { o.dead -= dt; if (o.dead <= 0) o.on = false; continue; }
        const def = OBST[o.type];
        if (def.swoop) {
          if (o.dive < 0 && sx < PLAYER_X + (speed + o.vx) * 0.75) { o.dive = 0; Audio.play('swoop'); }
          if (o.dive >= 0 && o.dive < 1) { o.dive = Math.min(1, o.dive + dt / 0.42); const u = o.dive * o.dive * (3 - 2 * o.dive); o.y = lerp(o.baseY, o.toY, u); }
        }
        if (def.bote) o.y = o.baseY - Math.abs(Math.sin(time * 5 + o.ph)) * def.bote;
        if (def.brinca) { // salta cuando te acercas y cae antes de llegar
          if (o.dive < 0 && sx < PLAYER_X + (speed + o.vx) * 0.75) { o.dive = 0; o.vy = -330; Audio.play('swoop'); }
          if (o.dive === 0) { o.vy += 1300 * dt; o.y += o.vy * dt; if (o.y >= o.baseY) { o.y = o.baseY; o.dive = 1; } }
        }
        if (def.suelta && o.dive < 0 && sx < W - 34) { // el zamuro deja caer un coco, que luego rueda
          o.dive = 1; Audio.play('swoop'); const c = addObstacle('coco', o.x + 4, o.y + 10, true); if (c) { c.baseY = -(setOf('coco').h - (setOf('coco').pad || 0)); c.dive = 0; c.vx = 0; }
        }
        if (def.roll && o.dive === 0) { o.vy += 1300 * dt; o.y += o.vy * dt; if (o.y >= o.baseY) { o.dive = 1; o.vx = 60; dust(3, sx + 5, GROUND, 20); } }
        else if (def.roll) o.y = o.baseY - Math.round(Math.abs(Math.sin(time * 9 + o.ph)) * 3);
        const set = setOf(o.type);
        const b = set.box || def.box;
        const oy = GROUND + o.y + b[1];
        mideRoce(o, sx, oy, b);
        if (overlap(pb[0], pb[1], pb[2], pb[3], sx + b[0], oy, b[2], b[3])) {
          hitObstacle(o, sx, oy);
          if (state !== 'playing') break;
          playerBox(pb);
        }
      }
      if (state === 'playing') {
        const pcx = pb[0] + pb[2] / 2, pcy = pb[1] + pb[3] / 2;
        for (let i = 0; i < goods.length; i++) {
          const g = goods[i];
          if (!g.on) continue;
          let sx = g.x - cam;
          if (sx < -20) { g.on = false; continue; }
          if (power.iman > 0 && g.type !== 3 && sx < W - 10) {
            const dx = pcx - (sx + 5), dy = pcy - (GROUND + g.y + 5), d = Math.hypot(dx, dy);
            if (d < 110 && d > 1) { const k = Math.min(1, (320 * dt) / d); g.x += dx * k; g.y += dy * k; sx = g.x - cam; }
          }
          const gs = g.type === 3 ? 15 : g.type === 0 ? 13 : 10;
          if (overlap(pb[0] - 2, pb[1] - 3, pb[2] + 4, pb[3] + 5, sx + 1, GROUND + g.y + 1, gs, gs - 1)) collect(g, sx);
        }
      }
      const m = Math.floor(dist / PX_PER_M) + bonus;
      if (Math.floor(m / MILESTONE) > lastMilestone) { lastMilestone = Math.floor(m / MILESTONE); milestone(lastMilestone); }
      metres = m;
      if (!avisado && record > 300 && metres > record) { avisado = true; showBanner('¡Nuevo récord!', 'A partir de aquí, todo es tuyo'); Audio.play('meta'); firework(W * 0.5, Math.max(40, GROUND - 150)); }
      miraPaisaje();
    } else if (state === 'dying') {
      dieT += dt;
      speed *= Math.exp(-dt * SPEED.DIE_DECAY);
      cam += speed * dt;
      updatePlayer(dt);
      for (let i = 0; i < obstacles.length; i++) { const o = obstacles[i]; if (o.on) { o.prevX = o.x; o.x -= o.vx * dt * 0.3; } }
      if (dieT >= DIE_DELAY) gameOver();
    } else if (state === 'over') {
      overT += dt;
      for (let i = 0; i < obstacles.length; i++) obstacles[i].prevX = obstacles[i].x;
    }
    if (viaje.cambio < 1) { viaje.cambio = Math.min(1, viaje.cambio + dt / 2.6); if (viaje.cambio >= 1 && viaje.costura < cam) viaje.ant = -1; }
    else if (viaje.ant >= 0 && viaje.costura < cam) viaje.ant = -1;
    if (golpeA > 0) golpeA = Math.max(0, golpeA - dt * 2.4);
    grisA += ((state === 'over' ? 0.45 : 0) - grisA) * Math.min(1, dt * 4);
    if (shakeT > 0) { shakeT -= dt; if (shakeT <= 0) shakeMag = 0; }
    if (flashA > 0) flashA = Math.max(0, flashA - dt * 3.5);
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) el.banner.hidden = true; }
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; continue; }
      p.vy += p.g * dt;
      p.x += (p.vx - (p.kind === 0 || p.kind === 3 ? 0 : speed * 0.15)) * dt;
      p.y += p.vy * dt;
      if (p.kind === 3) { p.vx *= 0.985; p.vy *= 0.985; }
    }
    for (let i = 0; i < pops.length; i++) {
      const p = pops[i];
      if (!p.on) continue;
      p.life -= dt;
      p.y -= 24 * dt;
      if (p.life <= 0) p.on = false;
    }
  }

  function collect(g, sx) {
    g.on = false;
    const cx = sx + 6, cy = GROUND + g.y + 5;
    if (g.type === 3) {
      Audio.play('power');
      if (g.kind === 'escudo') power.escudo = 1; else power[g.kind] = POWER_T[g.kind];
      const names = { iman: 'Imán', escudo: 'Escudo', doble: 'Puntos x2', turbo: 'Turbo' };
      showBanner(names[g.kind], g.kind === 'iman' ? 'Las monedas vienen solas' : g.kind === 'escudo' ? 'Aguanta un golpe' : g.kind === 'doble' ? 'Todo cuenta doble' : 'Arrasa con todo');
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; spawnPart(cx, cy, Math.cos(a) * 90, Math.sin(a) * 90, 0, 0.45, 2, 0); }
      return;
    }
    let base;
    llena(g.type === 0 ? FIEBRE.moneda : g.type === 1 ? FIEBRE.arepa : FIEBRE.dorada);
    retos.suma(g.type === 0 ? 'moneda' : 'arepa');
    if (g.type === 0) { base = 1; Audio.play('coin', combo); }
    else { arepas++; base = g.type === 2 ? BONUS.dorada : BONUS.arepa; Audio.play(g.type === 2 ? 'dorada' : 'arepa'); }
    addScore(base, sx, cy - 10, g.type === 0 ? '#ffcf00' : '#fff6e8', g.type === 0);
    const n = g.type === 2 ? 10 : g.type === 1 ? 5 : (reduced ? 2 : 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.4, v = 40 + rnd() * (g.type === 2 ? 80 : 50);
      spawnPart(cx, cy, Math.cos(a) * v + speed * 0.3, Math.sin(a) * v, 60, 0.3 + rnd() * 0.25, g.type === 1 ? 1 : 2, 0);
    }
  }

  // ---------------------------------------------------------------- dibujo
  const pj = { n: 'chiguire_run', f: 0, y: 0, parpadea: false };
  const foto = {
    obstaculos: obstacles, premios: goods, parts, pops, pj, power, OBST, setOf, MIX, FW: FW_COLS,
    alpha: 0, camX: 0, time: 0, hora: 0, bioma: 0, biomaAnt: -1, cambio: 1, costura: 0, PLAYER_X: 0, rapido: 0, corre: false, ox: 0, oy: 0, flash: 0, golpe: 0, gris: 0,
  };
  function render(alpha) {
    if (!ESC) return;
    updateMix();
    const F = foto;
    F.ox = 0; F.oy = 0;
    if (shakeT > 0 && !reduced) { const m = shakeMag * Math.min(1, shakeT * 6); F.ox = (rnd() - 0.5) * m; F.oy = (rnd() - 0.5) * m; }
    F.alpha = alpha; F.camX = prevCam + (cam - prevCam) * alpha; F.time = time; F.hora = ((cycle % 1) + 1) % 1;
    F.bioma = viaje.i; F.biomaAnt = viaje.ant; F.cambio = viaje.cambio; F.costura = viaje.costura;
    F.PLAYER_X = PLAYER_X; F.rapido = difficulty(); F.corre = state === 'playing'; F.flash = flashA; F.golpe = reduced ? 0 : golpeA; F.gris = grisA;
    if (player.hit || state === 'over') { pj.n = 'chiguire_hit'; pj.f = player.onGround ? 1 : 0; }
    else if (player.ducking) { pj.n = 'chiguire_duck'; pj.f = Math.floor(player.anim * 1.4); }
    else if (!player.onGround) { pj.n = 'chiguire_jump'; pj.f = player.vy < 40 ? 0 : 1; }
    else { pj.n = 'chiguire_run'; pj.f = Math.floor(player.anim); }
    pj.y = player.prevPy + (player.py - player.prevPy) * alpha;
    pj.parpadea = invulnT > 0 && Math.floor(time * 16) % 2 === 0;
    ESC.pinta(F);
    syncHud(false);
    if (DEBUG) fpsTick();
  }

  let shownF = -1, shownM = -1, shownA = -1, shownC = -1, shownCombo = -1, shownMult = -1;
  function syncHud(force) {
    if (state !== 'playing' && state !== 'dying' && !force) return;
    if (metres !== shownM) { shownM = metres; el.hudM.textContent = metres; }
    if (arepas !== shownA) { shownA = arepas; el.hudA.textContent = arepas; }
    if (coins !== shownC) { shownC = coins; el.hudC.textContent = coins; }
    const showCombo = combo >= 2 && state === 'playing';
    if (showCombo !== !el.combo.hidden) el.combo.hidden = !showCombo;
    if (showCombo) {
      if (combo !== shownCombo) { shownCombo = combo; el.comboN.textContent = combo; }
      if (comboMult !== shownMult) { shownMult = comboMult; el.comboX.textContent = 'x' + comboMult; el.combo.dataset.mult = comboMult; }
      el.comboBar.style.transform = 'scaleX(' + (comboT / COMBO_T).toFixed(2) + ')';
    }
    const q = Math.round(fiebre * 50) / 50;
    if (q !== shownF) { shownF = q; el.fiebreBar.style.transform = `scaleX(${q})`; el.fiebre.classList.toggle('on', enFiebre); }
    for (const k in chips) {
      const c = chips[k];
      const v = k === 'escudo' ? (power.escudo > 0 ? 1 : 0) : power[k] / POWER_T[k];
      const on = v > 0 && state === 'playing' && !(enFiebre && (k === 'turbo' || k === 'iman'));
      if (on !== !c.el.hidden) c.el.hidden = !on;
      if (on && Math.abs(v - c.shown) > 0.01) { c.shown = v; c.bar.style.transform = 'scaleX(' + v.toFixed(2) + ')'; }
    }
  }

  // ---------------------------------------------------------------- bucle
  let raf = 0, last = 0, acc = 0, running = false;
  function frame(now) {
    raf = 0;
    if (!running) return;
    if (ESC && !ESC.motor.toca(now)) { raf = requestAnimationFrame(frame); return; }
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 14) { update(STEP); acc -= STEP; steps++; }
    if (steps === 14) acc = 0;
    render(acc / STEP);
    if (state !== 'paused') raf = requestAnimationFrame(frame);
    else running = false;
  }
  function kick() {
    if (document.hidden) return;
    running = true;
    if (ESC) ESC.motor.descansa();
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  // ---------------------------------------------------------------- controles
  // Tocar = saltar (mantener = más alto). Deslizar hacia abajo = agacharse. Se esperan 50 ms para saber cuál es.
  function setDuck(on, src) {
    input.duckSources = on ? input.duckSources | src : input.duckSources & ~src;
    input.duckHeld = input.duckSources !== 0;
  }
  const DUCK_KEY = 1, DUCK_SWIPE = 4;
  function keyJump() {
    Audio.unlock();
    if (state === 'intro') { startRun(); return; }
    if (state === 'over') { if (overT >= RESTART_LOCK) startRun(); return; }
    if (state === 'paused') { resume(); return; }
    if (state !== 'playing') return;
    input.jumpHeld = true;
    player.buffer = PHYS.BUFFER;
  }

  addEventListener('keydown', (e) => {
    const k = e.code;
    const onControl = e.target && e.target.closest && e.target.closest('a, button');
    if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW') {
      e.preventDefault();
      if (e.repeat) return;
      keyJump();
    } else if (k === 'ArrowDown' || k === 'KeyS') {
      e.preventDefault();
      setDuck(true, DUCK_KEY);
    } else if (k === 'Enter' && !onControl) {
      if (state === 'intro' || (state === 'over' && overT >= RESTART_LOCK)) startRun();
    } else if (k === 'KeyP' || k === 'Escape') {
      if (state === 'paused') resume(); else pause();
    } else if (k === 'KeyM' && !e.repeat) {
      toggleSfx();
    }
  });
  addEventListener('keyup', (e) => {
    const k = e.code;
    if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW') input.jumpHeld = false;
    else if (k === 'ArrowDown' || k === 'KeyS') setDuck(false, DUCK_KEY);
  });

  el.box.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, .card, .hud-tools')) return;
    if (e.button > 0) return;
    Audio.unlock();
    if (state === 'intro') { e.preventDefault(); startRun(); return; }
    if (state === 'over' || state === 'loading') return;
    if (state === 'paused') { resume(); return; }
    e.preventDefault();
    input.ptrId = e.pointerId;
    input.ptrY = e.clientY;
    input.swipeDuck = false;
    if (state === 'playing') { input.pending = true; input.pendingT = 0; }
    try { el.box.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
  });
  el.box.addEventListener('pointermove', (e) => {
    if (e.pointerId !== input.ptrId) return;
    const dy = e.clientY - input.ptrY;
    if (input.pending) {
      if (dy > 9) { input.pending = false; input.swipeDuck = true; setDuck(true, DUCK_SWIPE); }
      else if (dy < -9) { input.pending = false; input.jumpHeld = true; player.buffer = PHYS.BUFFER; }
    } else if (!input.swipeDuck && dy > 22) {
      input.swipeDuck = true; input.jumpHeld = false; setDuck(true, DUCK_SWIPE);
    }
  });
  const endPointer = (e) => {
    if (e.pointerId !== input.ptrId) return;
    input.ptrId = -1;
    if (input.pending && state === 'playing') { input.pending = false; player.buffer = PHYS.BUFFER; }
    input.jumpHeld = false;
    if (input.swipeDuck) { input.swipeDuck = false; setDuck(false, DUCK_SWIPE); }
  };
  el.box.addEventListener('pointerup', endPointer);
  el.box.addEventListener('pointercancel', endPointer);
  el.box.addEventListener('contextmenu', (e) => e.preventDefault());

  el.btnStart.addEventListener('click', () => { Audio.unlock(); startRun(); });
  el.btnAgain.addEventListener('click', () => { if (overT >= RESTART_LOCK * 0.5) startRun(); });
  el.btnResume.addEventListener('click', resume);
  el.btnPause.addEventListener('click', () => { if (state === 'paused') resume(); else pause(); });
  el.pPause.addEventListener('pointerdown', (e) => { if (!e.target.closest('.card')) { e.stopPropagation(); resume(); } });

  function syncToggles() {
    el.btnSfx.setAttribute('aria-pressed', String(Audio.sfxOn));
    el.btnMusic.setAttribute('aria-pressed', String(Audio.musicOn));
  }
  function toggleSfx() { Audio.unlock(); Audio.setSfx(!Audio.sfxOn); syncToggles(); }
  el.btnSfx.addEventListener('click', toggleSfx);
  el.btnMusic.addEventListener('click', () => { Audio.unlock(); Audio.setMusic(!Audio.musicOn); syncToggles(); });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (state === 'playing' || state === 'dying') pause();
      Audio.suspend();
      running = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    } else {
      Audio.resume();
      if (state !== 'paused') kick(); else render(1);
    }
  });
  addEventListener('blur', () => { input.jumpHeld = false; input.duckSources = 0; input.duckHeld = false; });
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', (e) => { reduced = e.matches; });

  let resizeQueued = false;
  const onResize = () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; layout(); });
  };
  addEventListener('resize', onResize);
  if (window.ResizeObserver) new ResizeObserver(onResize).observe(el.box);

  // ---------------------------------------------------------------- depuración (?debug)
  const dbg = { god: false, fpsEl: null, frames: 0, t0: 0 };
  function fpsTick() {
    if (!dbg.fpsEl) {
      dbg.fpsEl = document.createElement('div');
      dbg.fpsEl.style.cssText = 'position:fixed;left:6px;top:50%;font:12px monospace;color:#0f0;background:#000a;padding:2px 5px;z-index:9;pointer-events:none';
      document.body.appendChild(dbg.fpsEl);
      dbg.t0 = performance.now();
    }
    dbg.frames++;
    const now = performance.now();
    if (now - dbg.t0 > 500) {
      dbg.fpsEl.textContent = `${Math.round((dbg.frames * 1000) / (now - dbg.t0))} fps · ${ESC.motor.ritmo}`;
      dbg.frames = 0; dbg.t0 = now;
    }
  }
  if (DEBUG) {
    window.__carrera = {
      get state() { return state; }, get metres() { return metres; }, get arepas() { return arepas; }, get coins() { return coins; },
      get combo() { return combo; }, get cycle() { return cycle; }, get speed() { return speed; }, get size() { return { W, H, GROUND }; },
      get birds() { return Object.assign({}, BIRD_Y); },       get power() { return Object.assign({}, power); },
      set god(v) { dbg.god = !!v; }, setCycle(v) { cycle = v; }, paisaje(i, ya) { return ESC.cargaBioma(i).then(() => ponPaisaje(i, ya)); }, pintar() { render(1); }, addDist(px) { dist += px; },
      probar(dt) { update(dt); }, tecla(a, on) { if (a === 'salta') { if (on) keyJump(); else input.jumpHeld = false; } else setDuck(on, DUCK_KEY); }, obstaculos: obstacles, premios: goods, player, caja: () => playerBox(pb).slice(), PHYS, OBST, setOf: (t) => setOf(t), empieza: startRun, semilla(v) { seed = v >>> 0; },
      get tiempo() { return time; },
      get datos() { return { t: runT, d: difficulty(), speed, cam, PLAYER_X, W, GROUND, nextObstX, turbo: power.turbo, invul: invulnT, fiebres, stomps, bestCombo, deathBy, bonus, dist, combo, escudo: power.escudo, reto: retos.actual }; },
      givePower(k) { if (k === 'escudo') power.escudo = 1; else power[k] = POWER_T[k]; },
    };
  }

  // ---------------------------------------------------------------- arranque
  function ajustaAlturas() {
    const run = SPR.chiguireRun, duck = SPR.chiguireDuck;
    const standTop = run.h - run.pad - run.box[1];
    const duckTop = duck.h - duck.pad - duck.box[1];
    BIRD_Y.medio = -(Math.round((standTop + duckTop) / 2) + BIRD_BOX_BOTTOM);
    BIRD_Y.alto = Math.min(-44, -(standTop + 6 + BIRD_BOX_BOTTOM));
  }
  function drawIcons() {
    const map = { coin: 'moneda_gira', arepa: 'arepa_gira', dorada: 'arepaoro_gira', iguana: 'iguana_walk', iman: 'iman_gira', escudo: 'escudo_gira', doble: 'doble_gira', turbo: 'turbo_gira' };
    document.querySelectorAll('canvas[data-icon]').forEach((cv) => { if (map[cv.dataset.icon]) ESC.icono(map[cv.dataset.icon], cv); });
  }
  function init() {
    try { record = parseInt(localStorage.getItem(RECORD_KEY) || '0', 10) || 0; } catch (e) { record = 0; }
    if (record > 0) { el.startBest.hidden = false; el.startBestM.textContent = record; }
    if (window.CubePuntos) {
      const hoy = window.CubePuntos.hoy('carrera');
      if (hoy > 0) el.startHoy.textContent = `Hoy llevas ${hoy} de 300.`;
    }
    syncToggles();
    layout();
    window.CarreraEscena.crear(el.canvas, { quieto: () => reduced, captura: /captura/.test(location.search) }).then((esc) => {
      ESC = esc; SPR = esc.SPR;
      ajustaAlturas();
      drawIcons();
      state = 'intro';
      Audio.music(true);
      layout();
      el.app.classList.add('lista');
      kick();
    }).catch((e) => {
      console.error(e);
      el.btnStart.disabled = true;
      el.btnStart.textContent = 'Este navegador no puede con el juego'; el.app.classList.add('lista');
    });
  }
  init();
})();
