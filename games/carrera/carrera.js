/*
 * Carrera de arepas · The Cube Games (beta)
 * -----------------------------------------
 * Pantalla completa, un canvas, física a paso fijo (120 Hz) y dibujo con requestAnimationFrame interpolando la cámara.
 * Todo se pinta en "píxeles lógicos" escalados por un entero, así el pixel art sale nítido en cualquier pantalla.
 * Sin reservas de memoria por fotograma: obstáculos, monedas, partículas y decorado salen de pools fijos.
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
    STOMP_V: 380, // rebote al pisar una iguana
  };
  const SPEED = { START: 178, MAX: 470, TAU: 68, INTRO: 60, VIEW_T: 0.6, DIE_DECAY: 7, TURBO: 1.3 };
  const PX_PER_M = 10;
  const BONUS = { coin: 2, arepa: 10, dorada: 50, stomp: 25, smash: 15 };
  const MULT_STEP = 10; // cada 10 premios seguidos sube el multiplicador (máximo x3)
  const COMBO_T = 1.7; // segundos para encadenar la racha
  const POWER_T = { iman: 9, doble: 10, turbo: 5.5 };
  const CYCLE_S = 52;
  const CYCLE_START = 0.1;
  const GROUND_H = 30;
  const MILESTONE = 1000;
  const DIE_DELAY = 0.95;
  const RESTART_LOCK = 0.45;
  const TARGET_H = 200;
  const MIN_W = 240;
  const TAP_DECIDE = 0.05; // s que se espera para distinguir un toque de un deslizamiento hacia abajo
  const RECORD_KEY = 'carrera_record_v1';
  const PAR = { far: 0.06, hills: 0.2, street: 0.33, near: 0.5, kites: 0.04 };

  const OBST = {
    empanadas2: { box: [2, 2, 14, 8] },
    empanadas4: { box: [2, 2, 14, 16] },
    tequenos: { box: [1, 4, 15, 11] },
    tequenos2: { box: [1, 4, 28, 11] },
    budare: { box: [1, 2, 22, 8], anim: 7 },
    sacos2: { box: [2, 2, 12, 18] },
    sacos3: { box: [2, 2, 13, 26] },
    zamuro: { box: [2, 4, 16, 6], anim: 9, fly: true, vx: 30 },
    picada: { sprite: 'zamuro', box: [2, 4, 16, 6], anim: 14, fly: true, vx: 45, swoop: true },
    guacamaya: { box: [2, 4, 18, 6], anim: 11, fly: true, vx: 78 },
    coco: { box: [1, 1, 9, 9], anim: 12, vx: 105, roll: true },
    iguana: { box: [2, 1, 20, 5], anim: 8, vx: 34, stomp: true },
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
    guacamaya: 'La guacamaya iba con prisa.',
    coco: 'Un coco rodando, quién lo iba a decir.',
    iguana: 'La iguana se dejó pisar... por arriba, chamo.',
  };
  const PATTERNS = [
    { id: 'suelo', minD: 0, w: 5 },
    { id: 'iguana', minD: 0, w: 2.2 },
    { id: 'pajaro', minD: 0.05, w: 2.4 },
    { id: 'coco', minD: 0.1, w: 1.7 },
    { id: 'picada', minD: 0.2, w: 1.6 },
    { id: 'combo', minD: 0.22, w: 1.5 },
    { id: 'guacamaya', minD: 0.3, w: 1.2 },
    { id: 'doble', minD: 0.32, w: 1.4 },
    { id: 'iguanas', minD: 0.38, w: 1.1 },
    { id: 'pinza', minD: 0.5, w: 1.0 },
    { id: 'triple', minD: 0.6, w: 1.0 },
  ];
  const BIRD_Y = { bajo: -12, medio: -21, alto: -44, cielo: -64 };
  const BIRD_BOX_BOTTOM = 10;
  const FW_COLS = ['#ffcf00', '#2b5bd1', '#e21b1b', '#fff6e8', '#ff9500', '#6cc27a'];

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
    overRec: $('overRec'), overNew: $('overNew'), overPts: $('overPts'), overNote: $('overNote'), live: $('live'),
  };
  const chips = {};
  document.querySelectorAll('.chip[data-power]').forEach((c) => { chips[c.dataset.power] = { el: c, bar: c.querySelector('i'), shown: -1 }; });
  const ctx = el.canvas.getContext('2d', { alpha: false });
  const Audio = window.CarreraAudio;
  const DEBUG = /[?&]debug\b/.test(location.search);

  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mqCoarse = matchMedia('(pointer: coarse)');
  let reduced = mqReduce.matches;

  let S = 3, W = 320, H = 200, GROUND = H - GROUND_H, devW = 960, devH = 600, PLAYER_X = 26;
  let SPR = null, LAYERS = null, GLOW = null, GLOW_S = null, RING = null;

  let state = 'loading'; // loading | intro | playing | dying | over | paused
  let pausedFrom = 'playing';
  let cam = 0, prevCam = 0, speed = SPEED.INTRO, runT = 0, dist = 0, bonus = 0, metres = 0, lastMilestone = 0;
  let arepas = 0, coins = 0, stomps = 0, bestCombo = 0;
  let combo = 0, comboT = 0, comboMult = 1;
  let cycle = CYCLE_START, time = 0, dieT = 0, overT = 0, deathBy = 'empanadas2';
  let record = 0, awarded = false;
  let nextObstX = 0, lastPattern = '', samePatternCount = 0, lastPowerT = -99, quietUntil = 0;
  let shakeT = 0, shakeMag = 0, flashA = 0, invulnT = 0, bannerT = 0;
  const power = { iman: 0, escudo: 0, doble: 0, turbo: 0 };

  const player = {
    py: 0, prevPy: 0, vy: 0, onGround: true, ducking: false, coyote: 0, buffer: 0, holdT: 0,
    anim: 0, blinkT: 2.5, dustT: 0, hit: false,
  };
  const input = { jumpHeld: false, duckHeld: false, duckSources: 0, ptrId: -1, ptrY: 0, pending: false, pendingT: 0, swipeDuck: false };

  // ---------------------------------------------------------------- pools
  function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
  const obstacles = pool(20, () => ({ on: false, type: '', x: 0, prevX: 0, y: 0, baseY: 0, toY: 0, vx: 0, ph: 0, dead: 0, dive: -1 }));
  // goods: 0 moneda, 1 arepa, 2 arepa dorada, 3 potenciador (kind)
  const goods = pool(90, () => ({ on: false, type: 0, kind: '', x: 0, y: 0, ph: 0 }));
  const parts = pool(220, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 0, max: 1, kind: 0, col: 0 }));
  const pops = pool(16, () => ({ on: false, x: 0, y: 0, life: 0, spr: null }));
  const traffic = pool(6, () => ({ kind: 0, col: 0, x: 0, vx: 0, lane: 0 }));
  const walkers = pool(7, () => ({ col: 0, x: 0, vx: 0, ph: 0 }));
  const clouds = pool(9, () => ({ x: 0, y: 0, big: false, v: 0, par: 0.1 }));
  const stars = pool(80, () => ({ x: 0, y: 0, big: false, ph: 0 }));
  const kites = pool(3, () => ({ x: 0, y: 0, k: 0, ph: 0 }));
  const flies = pool(28, () => ({ x: 0, y: 0, ph: 0 }));
  const flock = { on: false, x: 0, y: 0, vx: 0, n: 5 };
  const metro = { on: false, x: 0, wait: 3 }; // tren del Metro de Caracas en el túnel (pantallas altas)
  const MIX = { a: 0, b: 0, t: 0, night: 0, dusk: 0 };

  function take(list) { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; }

  let seed = (Date.now() ^ 0x5bd1e995) >>> 0;
  function rnd() { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // textos pixelados ("+25", "x3") cacheados: solo se crean la primera vez
  const textCache = new Map();
  function textSpr(str, color) {
    const k = str + color;
    let c = textCache.get(k);
    if (!c) { c = window.CarreraSprites.textSprite(str, color); textCache.set(k, c); }
    return c;
  }

  // ---------------------------------------------------------------- decorado procedural
  function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function seeded(s) { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const TAU = Math.PI * 2;
  const tint = (c, k) => window.CarreraSprites.tint(c, k[0], k[1], k[2], k[3]);
  const TINT = {
    dusk: [1.0, 0.7, 0.78, [34, 6, 30]],
    duskLow: [0.86, 0.68, 0.74, [22, 6, 28]],
    duskFar: [0.92, 0.62, 0.8, [40, 10, 40]],
    night: [0.3, 0.32, 0.52, [8, 8, 26]],
    nightFar: [0.17, 0.19, 0.32, [8, 10, 30]],
  };

  function buildFar() {
    const L = 720, HH = 104, c = mkCanvas(L, HH), x = c.getContext('2d'), r = seeded(11);
    const p1 = r() * TAU, p2 = r() * TAU, p3 = r() * TAU;
    const hs = new Float32Array(L);
    for (let i = 0; i < L; i++) {
      const u = (i / L) * TAU;
      hs[i] = 46 + 16 * Math.sin(u + p1) + 9 * Math.sin(3 * u + p2) + 4 * Math.sin(7 * u + p3) + 1.4 * Math.sin(23 * u);
    }
    const t0 = 430, tw = 120; // un tepuy
    for (let i = t0; i < t0 + tw; i++) {
      const e = Math.min(i - t0, t0 + tw - 1 - i);
      hs[i] = Math.max(hs[i], e < 7 ? 50 + e * 5 : 86 + (i % 23 === 0 ? -1 : 0));
    }
    for (let i = 0; i < L; i++) {
      const h = Math.round(hs[i]), top = HH - h, slope = hs[(i + 1) % L] - hs[i];
      x.fillStyle = slope < -0.35 ? '#7398c0' : '#86aed4';
      x.fillRect(i, top, 1, h);
      x.fillStyle = '#a9c8e3';
      x.fillRect(i, top, 1, 1);
      x.fillStyle = '#9dbfdf';
      for (let y = HH - 14; y < HH; y++) if ((y + i) % 2 === 0 || y > HH - 7) x.fillRect(i, y, 1, 1);
    }
    // salto de agua del tepuy
    x.fillStyle = '#e8f4ff';
    for (let y = HH - 82; y < HH - 16; y++) if (y % 3) x.fillRect(t0 + 80, y, 1, 1);
    return { L, h: HH, par: PAR.far, v: [c, tint(c, TINT.duskFar), tint(c, TINT.nightFar)] };
  }

  const WALLS = ['#e98a5b', '#f3c454', '#ea6f86', '#72c7c0', '#f6e6c8', '#a6d272', '#cf7b45', '#6aa6e8', '#f0a3c0', '#ffb36b'];
  function shade(hexc, k) {
    const n = parseInt(hexc.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  function buildHills() {
    const L = 640, HH = 92, c = mkCanvas(L, HH), x = c.getContext('2d'), r = seeded(23);
    const q1 = r() * TAU, q2 = r() * TAU, q3 = r() * TAU;
    for (let i = 0; i < L; i++) {
      const u = (i / L) * TAU;
      const h = Math.round(44 + 12 * Math.sin(u * 2 + q1) + 6 * Math.sin(u * 5 + q2) + 2 * Math.sin(u * 13 + q3));
      const hn = 44 + 12 * Math.sin(((i + 1) / L) * TAU * 2 + q1) + 6 * Math.sin(((i + 1) / L) * TAU * 5 + q2);
      x.fillStyle = hn < h - 0.3 ? '#4f8a58' : '#5e9c64';
      x.fillRect(i, HH - h, 1, h);
      x.fillStyle = '#78b277';
      x.fillRect(i, HH - h, 1, 1);
      if ((i * 7) % 13 === 0) { x.fillStyle = '#4a8053'; x.fillRect(i, HH - h + 3 + (i % 5), 1, 2); }
    }
    // antena en lo alto del cerro
    x.fillStyle = '#8a8f99'; x.fillRect(150, HH - 66, 1, 14); x.fillRect(148, HH - 62, 5, 1);
    const ground = (i) => 9 + 5 * Math.sin((i / L) * TAU * 2 + q2) + 3 * Math.sin((i / L) * TAU * 5 + q1);
    const windows = [];
    const house = (hx, hy, w, h, col, tank, roof) => {
      for (const off of [0, -L, L]) {
        const X = hx + off;
        if (X > L || X + w < 0) continue;
        x.fillStyle = col; x.fillRect(X, hy, w, h);
        x.fillStyle = shade(col, 0.78); x.fillRect(X + w - 1, hy, 1, h);
        x.fillStyle = roof ? '#9aa0a6' : shade(col, 0.7);
        x.fillRect(X - (roof ? 1 : 0), hy, w + (roof ? 2 : 0), 1);
        if (tank) { x.fillStyle = '#2f6fd6'; x.fillRect(X + 1, hy - 2, 3, 2); x.fillStyle = '#1d4fa8'; x.fillRect(X + 1, hy - 1, 3, 1); }
      }
    };
    for (const [a, b] of [[8, 236], [330, 600]]) {
      let hx = a;
      while (hx < b) {
        const w = 6 + Math.floor(r() * 7);
        const rows = 1 + Math.floor(r() * 3);
        let base = HH - 2 - Math.round(ground(hx + w / 2));
        for (let k = 0; k < rows; k++) {
          const h = 6 + Math.floor(r() * 6);
          const dx = k ? Math.floor(r() * 3) - 1 : 0;
          const col = WALLS[Math.floor(r() * WALLS.length)];
          house(hx + dx, base - h, w, h, col, k === rows - 1 && r() < 0.35, r() < 0.3);
          for (let wy = base - h + 2; wy <= base - 4; wy += 4) {
            for (let wx = hx + dx + 1 + (w % 2); wx <= hx + dx + w - 3; wx += 3) {
              if (r() < 0.75) windows.push([wx, wy, 1 + (w > 9 && r() < 0.4 ? 1 : 0), 2, r()]);
            }
          }
          base -= h - 1;
        }
        hx += w + (r() < 0.22 ? 2 : 0);
      }
    }
    const paintWindows = (cx, lit, litCol) => {
      windows.forEach(([wx, wy, ww, wh, k]) => {
        for (const off of [0, -L, L]) {
          cx.fillStyle = k < lit ? (k < lit * 0.4 ? '#fff0b8' : litCol) : '#3a2a2e';
          cx.fillRect(wx + off, wy, ww, wh);
        }
      });
    };
    paintWindows(x, -1, '');
    for (let i = 0; i < L; i++) {
      const h = Math.round(3 + 2 * Math.sin((i / L) * TAU * 9 + q3) + 1.5 * Math.sin((i / L) * TAU * 23));
      x.fillStyle = '#3f7b48'; x.fillRect(i, HH - h, 1, h);
      x.fillStyle = '#4f9254'; x.fillRect(i, HH - h, 1, 1);
    }
    const dusk = tint(c, TINT.dusk), night = tint(c, TINT.night);
    paintWindows(dusk.getContext('2d'), 0.3, '#ffcf6b');
    paintWindows(night.getContext('2d'), 0.62, '#ffcf6b');
    return { L, h: HH, par: PAR.hills, v: [c, dusk, night] };
  }

  // calle del fondo: acera, asfalto con rayas y bordillo (los coches y la gente van encima)
  function buildStreet() {
    const L = 256, HH = 12, c = mkCanvas(L, HH), x = c.getContext('2d');
    const px = (col, X, Y, w, h) => { x.fillStyle = col; x.fillRect(X, Y, w || 1, h || 1); };
    px('#e6dccb', 0, 0, L, 1); px('#cdbfa8', 0, 1, L, 2);
    for (let i = 0; i < L; i += 9) px('#b8a98f', i, 1, 1, 2);
    px('#9a8f80', 0, 3, L, 1);
    px('#5d5a64', 0, 4, L, 6);
    for (let i = 0; i < L; i += 4) px('#66636e', i + (i % 8 ? 2 : 0), 5 + (i % 3), 1, 1);
    for (let i = 0; i < L; i += 16) px('#efe6cf', i, 7, 7, 1);
    px('#cdbfa8', 0, 10, L, 1); px('#8f8170', 0, 11, L, 1);
    return { L, h: HH, par: PAR.street, v: [c, tint(c, TINT.duskLow), tint(c, TINT.night)] };
  }

  function buildNear() {
    const L = 640, HH = 56, c = mkCanvas(L, HH), x = c.getContext('2d'), r = seeded(41);
    const palm = SPR.palm.frames[0], lamp = SPR.lamp.frames[0], cart = SPR.carrito.frames[0];
    const lamps = [160, 470];
    const palms = [36, 300, 322, 566];
    const poles = [96, 404];
    for (let i = 0; i < L; i++) {
      const h = Math.round(5 + 3 * Math.sin((i / L) * TAU * 6) + 2 * Math.sin((i / L) * TAU * 17 + 1));
      x.fillStyle = '#3d8a4a'; x.fillRect(i, HH - h, 1, h);
      x.fillStyle = '#56a35a'; x.fillRect(i, HH - h, 1, 1);
      if (r() < 0.06) { x.fillStyle = r() < 0.5 ? '#ff5d8f' : '#ffcf00'; x.fillRect(i, HH - h + 1, 1, 1); }
    }
    const put = (img, px, py) => { for (const off of [0, -L, L]) x.drawImage(img, px + off, py); };
    palms.forEach((p) => put(palm, p, HH - palm.height));
    lamps.forEach((p) => put(lamp, p, HH - lamp.height));
    put(cart, 222, HH - cart.height - 1);
    poles.forEach((p) => { x.fillStyle = '#4a4a55'; for (const off of [0, -L, L]) { x.fillRect(p + off, HH - 34, 1, 34); x.fillRect(p - 1 + off, HH - 35, 3, 1); } });
    // banderines tricolor entre el asta y la farola
    const bunting = (x0, y0, x1, y1, sag) => {
      const n = Math.floor((x1 - x0) / 4);
      for (let k = 0; k <= n; k++) {
        const t = k / n, X = Math.round(lerp(x0, x1, t)), Y = Math.round(lerp(y0, y1, t) + Math.sin(t * Math.PI) * sag);
        for (const off of [0, -L, L]) {
          x.fillStyle = '#3b2a24'; x.fillRect(X + off, Y, 1, 1);
          if (k % 1 === 0 && k < n) {
            x.fillStyle = ['#ffcf00', '#2b5bd1', '#e21b1b'][k % 3];
            x.fillRect(X + off, Y + 1, 2, 1); x.fillRect(X + off, Y + 2, 1, 1);
          }
        }
      }
    };
    bunting(97, HH - 33, 163, HH - 22, 6);
    bunting(405, HH - 33, 473, HH - 22, 6);
    const dusk = tint(c, TINT.duskLow), night = tint(c, TINT.night);
    const nx = night.getContext('2d'), dx = dusk.getContext('2d');
    const heads = lamps.map((lx) => [lx + 4.5, HH - lamp.height + 2.5]);
    lamps.forEach((lx) => {
      nx.fillStyle = '#ffe58a'; nx.fillRect(lx + 2, HH - lamp.height + 2, 5, 1);
      dx.fillStyle = '#ffd36b'; dx.fillRect(lx + 2, HH - lamp.height + 2, 5, 1);
    });
    const flags = poles.map((p) => [p + 1, HH - 34]);
    return { L, h: HH, par: PAR.near, v: [c, dusk, night], heads, flags };
  }

  function buildGround() {
    const L = 128, HH = GROUND_H + 4, c = mkCanvas(L, HH), x = c.getContext('2d'), r = seeded(5);
    const px = (col, X, Y, w, h) => { x.fillStyle = col; x.fillRect(X, Y, w || 1, h || 1); };
    for (let i = 0; i < L; i++) if (r() < 0.3) px('#6cc05f', i, 4 - 1 - Math.floor(r() * 3), 1, 3);
    px('#7ccf6a', 0, 4, L, 1);
    px('#5aae52', 0, 5, L, 1);
    for (let i = 0; i < L; i++) px(i % 2 ? '#4a9548' : '#5aae52', i, 6);
    px('#f1e3c8', 0, 7, L, 1);
    px('#dcc59f', 0, 8, L, 2);
    px('#9c8466', 0, 10, L, 1);
    for (let i = 0; i < L; i += 16) px('#b49c79', i + (i % 32 ? 2 : 0), 7, 1, 3);
    const bands = ['#c4733f', '#b4673a', '#a35b34', '#8f4e2e', '#7d432a'];
    for (let y = 11; y < HH; y++) {
      const b = Math.min(bands.length - 1, Math.floor((y - 11) / 5));
      px(bands[b], 0, y, L, 1);
      if ((y - 11) % 5 === 0 && b > 0) for (let i = y % 2; i < L; i += 2) px(bands[b - 1], i, y);
    }
    for (let k = 0; k < 40; k++) px(r() < 0.5 ? '#d88a55' : '#7a3f25', Math.floor(r() * L), 13 + Math.floor(r() * (HH - 14)), r() < 0.3 ? 2 : 1, 1);
    for (let k = 0; k < 3; k++) {
      const X = 6 + Math.floor(r() * (L - 12)), Y = 14 + Math.floor(r() * (HH - 18));
      px('#e2cfb2', X, Y, 3, 2); px('#a89377', X, Y + 2, 3, 1);
    }
    return { L, h: HH, par: 1, v: [c, tint(c, TINT.duskLow), tint(c, TINT.night)] };
  }
  // tierra profunda (rellena la parte de abajo en pantallas altas)
  function buildDeep() {
    const L = 128, HH = 48, c = mkCanvas(L, HH), x = c.getContext('2d'), r = seeded(77);
    x.fillStyle = '#7d432a'; x.fillRect(0, 0, L, HH);
    for (let y = 0; y < HH; y++) for (let i = (y % 2); i < L; i += 2) if ((y * 7 + i * 3) % 11 === 0) { x.fillStyle = '#6e3a25'; x.fillRect(i, y, 1, 1); }
    for (let k = 0; k < 30; k++) { x.fillStyle = r() < 0.5 ? '#8f4e2e' : '#5e301f'; x.fillRect(Math.floor(r() * L), Math.floor(r() * HH), r() < 0.4 ? 2 : 1, 1); }
    for (let k = 0; k < 3; k++) {
      const X = 4 + Math.floor(r() * (L - 10)), Y = 4 + Math.floor(r() * (HH - 10));
      x.fillStyle = '#b49c79'; x.fillRect(X, Y, 4, 3); x.fillStyle = '#8a7559'; x.fillRect(X, Y + 3, 4, 1);
    }
    // una raíz
    x.fillStyle = '#4e2b1c';
    for (let i = 0; i < 26; i++) x.fillRect(60 + i, 6 + Math.round(Math.sin(i * 0.4) * 2 + i * 0.3), 1, 1);
    return { L, h: HH, par: 1, v: [c, tint(c, TINT.duskLow), tint(c, TINT.night)] };
  }

  function buildGlow(R, col, rings) {
    const c = mkCanvas(R * 2, R * 2), x = c.getContext('2d');
    rings.forEach(([rad, a]) => {
      x.fillStyle = `rgba(${col}, ${a})`;
      for (let y = -rad; y <= rad; y++) {
        const half = Math.floor(Math.sqrt(rad * rad - y * y));
        x.fillRect(R - half, R + y, half * 2, 1);
      }
    });
    return c;
  }
  // burbuja del escudo: elipse de píxeles alrededor de Chigüi
  function buildRing(w, h) {
    const c = mkCanvas(w, h), x = c.getContext('2d');
    const cx = (w - 1) / 2, cy = (h - 1) / 2, rx = w / 2 - 1, ry = h / 2 - 1;
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
      const d = Math.hypot((i - cx) / rx, (y - cy) / ry);
      if (d > 0.9 && d <= 1.0) { x.fillStyle = (i + y) % 3 ? '#8fd0f0' : '#fff6e8'; x.fillRect(i, y, 1, 1); }
      else if (d <= 0.9 && d > 0.82 && (i + y) % 2 === 0) { x.fillStyle = 'rgba(143,208,240,0.55)'; x.fillRect(i, y, 1, 1); }
    }
    return c;
  }

  function seedWorld() {
    const r = seeded(99);
    clouds.forEach((c, i) => { c.x = i * 110 + r() * 80; c.y = r(); c.big = r() < 0.5; c.v = 3 + r() * 6; c.par = i % 3 === 0 ? 0.16 : 0.09; });
    stars.forEach((s) => { s.x = r(); s.y = r(); s.big = r() < 0.12; s.ph = r() * TAU; });
    kites.forEach((k, i) => { k.x = 60 + i * 150 + r() * 40; k.y = 0.25 + r() * 0.5; k.k = i % 4; k.ph = r() * TAU; });
    flies.forEach((f) => { f.x = r(); f.y = r(); f.ph = r() * TAU; });
    traffic.forEach((t, i) => { respawnCar(t, true); t.x = i * 90 + r() * 40; });
    walkers.forEach((w, i) => { w.col = i % 6; w.vx = (r() < 0.5 ? -1 : 1) * (7 + r() * 8); w.x = i * 60 + r() * 50; w.ph = r() * 4; });
  }
  function respawnCar(t, init) {
    t.kind = rnd() < 0.3 ? 1 : 0;
    t.col = Math.floor(rnd() * (t.kind ? SPR.buses.length : SPR.cars.length));
    t.lane = rnd() < 0.5 ? 0 : 1;
    t.vx = t.lane === 0 ? -(30 + rnd() * 30) : 40 + rnd() * 35;
    if (init) return;
    const rel = t.vx - speed * PAR.street;
    const sx = rel < 0 ? W + 20 + rnd() * 160 : -40 - rnd() * 160;
    t.x = sx + cam * PAR.street;
  }

  // ---------------------------------------------------------------- cielo
  const SKY_KEYS = [
    [[61, 143, 224], [111, 182, 238], [169, 220, 243], [253, 236, 200]],
    [[58, 47, 107], [154, 74, 122], [240, 122, 74], [255, 195, 90]],
    [[9, 13, 40], [20, 30, 70], [34, 46, 98], [58, 60, 110]],
  ];
  const SKY_STOPS = [0, 0.45, 0.8, 1];
  const SKY_BANDS = 18;
  const skyStrip = mkCanvas(2, 8);
  const skyCtx = skyStrip.getContext('2d');
  let skyPattern = null, skyKey = -1, skyH = -1;
  function skyColor(u, out) {
    let i = 0;
    while (i < SKY_STOPS.length - 2 && u > SKY_STOPS[i + 1]) i++;
    const t = clamp((u - SKY_STOPS[i]) / (SKY_STOPS[i + 1] - SKY_STOPS[i]), 0, 1);
    const A = SKY_KEYS[MIX.a], B = SKY_KEYS[MIX.b];
    for (let k = 0; k < 3; k++) out[k] = Math.round(lerp(lerp(A[i][k], A[i + 1][k], t), lerp(B[i][k], B[i + 1][k], t), MIX.t));
    return out;
  }
  const tmpCol = [0, 0, 0];
  function rebuildSky() {
    const key = Math.round(cycle * 240) % 240;
    if (key === skyKey && skyH === H) return;
    skyKey = key; skyH = H;
    if (skyStrip.height !== H) skyStrip.height = H;
    const top = GROUND - 2;
    let prev = '';
    for (let b = 0; b < SKY_BANDS; b++) {
      const y0 = Math.floor((b / SKY_BANDS) * top), y1 = Math.floor(((b + 1) / SKY_BANDS) * top);
      const c = skyColor(b / (SKY_BANDS - 1), tmpCol);
      const col = `rgb(${c[0]},${c[1]},${c[2]})`;
      skyCtx.fillStyle = col;
      skyCtx.fillRect(0, y0, 2, y1 - y0);
      if (prev) { skyCtx.fillStyle = prev; skyCtx.fillRect(0, y0, 1, 1); skyCtx.fillRect(1, y0 + 1, 1, 1); }
      prev = col;
    }
    skyCtx.fillStyle = prev;
    skyCtx.fillRect(0, top, 2, H - top);
    skyPattern = ctx.createPattern(skyStrip, 'repeat');
  }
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
    el.app.classList.toggle('is-touch', touch);
    const r = el.box.getBoundingClientRect();
    const bw = Math.max(200, r.width), bh = Math.max(150, r.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    devW = Math.round(bw * dpr);
    devH = Math.round(bh * dpr);
    el.canvas.width = devW;
    el.canvas.height = devH;
    let s = Math.max(1, Math.round(devH / TARGET_H));
    s = Math.max(1, Math.min(s, Math.floor(devW / MIN_W)));
    S = s;
    W = Math.ceil(devW / S);
    H = Math.ceil(devH / S);
    // en vertical el suelo sube y debajo queda tierra: la acción queda a media pantalla
    GROUND = H > W * 0.95 ? Math.round(H * 0.72) : H - GROUND_H;
    PLAYER_X = W < 300 ? 18 : 28;
    ctx.imageSmoothingEnabled = false;
    skyKey = -1;
    if (state !== 'loading') { rebuildSky(); render(1); }
  }

  // ---------------------------------------------------------------- partida
  function difficulty() { return clamp((speed - SPEED.START) / (SPEED.MAX - SPEED.START), 0, 1); }
  function maxSpeed() { return Math.min(SPEED.MAX, ((W - PLAYER_X) / SPEED.VIEW_T) * 0.9); }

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
    invulnT = 0; lastPowerT = -99; quietUntil = 0;
    speed = SPEED.START; cycle = CYCLE_START; awarded = false;
    player.py = 0; player.prevPy = 0; player.vy = 0; player.onGround = true; player.hit = false; player.ducking = false;
    input.jumpHeld = false; input.pending = false;
    nextObstX = cam + W + 60;
    lastPattern = ''; samePatternCount = 0;
    hidePanel(el.pStart); hidePanel(el.pOver); el.pPause.hidden = true;
    el.app.classList.add('is-playing');
    el.btnPause.hidden = false;
    el.hudRec.textContent = record;
    shownM = -1; shownA = -1; shownC = -1;
    syncHud(true);
    Audio.play('start');
    Audio.music(true);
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
    if (!reduced) flashA = 0.5;
    Audio.play('hit');
    for (let i = 0; i < 12; i++) spawnPart(PLAYER_X + 20, GROUND + player.py - 12, (rnd() - 0.3) * 160, -60 - rnd() * 130, 500, 0.5 + rnd() * 0.3, 2, 0);
  }

  function gameOver() {
    state = 'over';
    overT = 0;
    el.btnPause.hidden = true;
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
    if (res) {
      el.overPts.textContent = res.sumados > 0 ? `+${res.sumados} ${res.sumados === 1 ? 'punto' : 'puntos'}` : '';
      if (res.tope) el.overNote.textContent = res.sumados > 0
        ? `Con esto llegas al máximo de hoy (300). Total: ${res.total} puntos.`
        : 'Hoy ya tienes los 300 puntos de este juego. Mañana más.';
      else if (res.sumados > 0) el.overNote.textContent = `Total en The Cube Games: ${res.total} puntos.`;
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
  function addObstacle(type, x, yTop) {
    const o = take(obstacles);
    if (!o) return null;
    const set = setOf(type);
    o.on = true; o.type = type; o.x = x; o.prevX = x; o.ph = rnd() * 10; o.dead = 0; o.dive = -1;
    o.y = yTop === undefined ? -(set.h - (set.pad || 0)) : yTop;
    o.baseY = o.y; o.toY = o.y;
    o.vx = OBST[type].vx || 0;
    return o;
  }
  function addGood(x, y, type, kind) {
    const g = take(goods);
    if (!g) return;
    g.on = true; g.type = type; g.kind = kind || ''; g.x = x; g.y = y; g.ph = rnd() * 6;
  }
  function pickPattern(d) {
    let total = 0;
    for (let i = 0; i < PATTERNS.length; i++) {
      const p = PATTERNS[i];
      if (d >= p.minD && !(p.id === lastPattern && samePatternCount >= 2)) total += p.w;
    }
    let k = rnd() * total;
    for (let i = 0; i < PATTERNS.length; i++) {
      const p = PATTERNS[i];
      if (d < p.minD || (p.id === lastPattern && samePatternCount >= 2)) continue;
      k -= p.w;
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
    const n = 5, span = 13;
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) / ((n - 1) / 2);
      addGood(cx + (i - (n - 1) / 2) * span - 5, -(h + 16 + 20 * (1 - u * u)) - 4, i === 2 && type ? type : 0);
    }
  }
  function lineOf(x, n, y, wave) {
    for (let i = 0; i < n; i++) addGood(x + i * 11, y + (wave ? Math.round(Math.sin(i * 0.9) * 10) : 0), 0);
  }

  function spawnGroup(x) {
    const d = difficulty();
    const id = pickPattern(d);
    if (id === lastPattern) samePatternCount++; else { lastPattern = id; samePatternCount = 1; }
    let width = 0, closing = 0;
    const special = rnd() < 0.18 ? 1 : rnd() < 0.06 ? 2 : 0; // arepa o arepa dorada en lugar de moneda
    const landing = speed * lerp(0.78, 0.56, d) + 26;
    if (id === 'suelo') {
      const t = groundType(d);
      addObstacle(t, x);
      width = SPR[t].w;
      if (rnd() < 0.55) arcOf(x + width / 2, SPR[t].h, special);
    } else if (id === 'iguana') {
      const o = addObstacle('iguana', x);
      width = SPR.iguana.w; closing = o ? o.vx : 0;
      if (rnd() < 0.6) arcOf(x + width / 2 - 8, 14, special);
    } else if (id === 'iguanas') {
      const gap = 40 + speed * 0.32;
      addObstacle('iguana', x); const o = addObstacle('iguana', x + SPR.iguana.w + gap);
      width = SPR.iguana.w * 2 + gap; closing = o ? o.vx : 0;
    } else if (id === 'pajaro' || id === 'guacamaya') {
      const type = id === 'pajaro' ? 'zamuro' : 'guacamaya';
      const y = birdHeight(d);
      const o = addObstacle(type, x, y);
      width = SPR[type].w; closing = o ? o.vx : 0;
      if (y === BIRD_Y.alto) lineOf(x - 8, 5, -12, false);
      else if (y === BIRD_Y.bajo && rnd() < 0.6) arcOf(x + width / 2, 10, special);
      else if (y === BIRD_Y.medio && rnd() < 0.5) lineOf(x - 6, 4, -7, false);
    } else if (id === 'picada') {
      const o = addObstacle('picada', x, BIRD_Y.cielo);
      if (o) { o.toY = rnd() < 0.5 ? BIRD_Y.medio : BIRD_Y.bajo; }
      width = SPR.zamuro.w; closing = o ? o.vx : 0;
    } else if (id === 'coco') {
      const o = addObstacle('coco', x);
      width = SPR.coco.w; closing = o ? o.vx : 0;
      if (rnd() < 0.5) arcOf(x + 5, 12, special);
    } else if (id === 'combo') {
      const base = groundType(Math.min(d, 0.3));
      addObstacle(base, x);
      const o = addObstacle('zamuro', x + SPR[base].w + landing + 20, BIRD_Y.medio);
      width = SPR[base].w + landing + 20 + SPR.zamuro.w;
      closing = o ? o.vx : 0;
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
      const o = addObstacle('zamuro', x + SPR.zamuro.w + landing + 34, BIRD_Y.medio);
      width = SPR.zamuro.w * 2 + landing + 34; closing = o ? o.vx : 0;
    } else if (id === 'triple') {
      let xx = x;
      for (let i = 0; i < 3; i++) {
        const t = i === 1 ? 'iguana' : groundType(0.05);
        addObstacle(t, xx);
        xx += SPR[t].w + (i < 2 ? landing : 0);
      }
      width = xx - x;
    }
    // hueco hasta el siguiente grupo
    const gapT = lerp(0.85, 0.46, d) + rnd() * lerp(0.75, 0.32, d);
    const gap = Math.max(95, (speed + closing) * gapT + closing * 0.5);
    if (gap > 130 && rnd() < 0.72) {
      const n = 4 + Math.floor(rnd() * 5);
      const r = rnd();
      const gx = x + width + gap * 0.28;
      if (r < 0.45) lineOf(gx, n, -12, false);
      else if (r < 0.75) lineOf(gx, n, -46, false);
      else lineOf(gx, n, -30, true);
      if (rnd() < 0.12) addGood(gx + n * 11 + 6, -86, 2);
    }
    // potenciador de vez en cuando
    if (metres > 250 && runT - lastPowerT > 11 && rnd() < 0.2 && gap > 120) {
      lastPowerT = runT;
      const kinds = ['iman', 'escudo', 'doble', 'turbo'];
      addGood(x + width + gap * 0.6, -40 - Math.floor(rnd() * 16), 3, kinds[Math.floor(rnd() * kinds.length)]);
    }
    nextObstX = x + width + gap;
  }

  // evento de cada 1000 m: lluvia de monedas, fuegos artificiales y un respiro
  function milestone(n) {
    Audio.play('meta');
    showBanner(`¡${n * MILESTONE} m!`, n % 2 ? 'Lluvia de monedas' : 'Sigue así, chamo');
    quietUntil = cam + W + speed * 2.2;
    const x0 = Math.max(nextObstX, cam + W + 20);
    for (let k = 0; k < 4; k++) {
      const gx = x0 + k * 70;
      for (let i = 0; i < 6; i++) addGood(gx + i * 10, -14 - Math.round(Math.abs(Math.sin((i / 5) * Math.PI)) * 40), i === 3 && k === 2 ? 2 : 0);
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
  function addPop(x, y, str, color) {
    const p = take(pops);
    if (!p) return;
    p.on = true; p.x = x; p.y = y; p.life = 0.8; p.spr = textSpr(str, color);
  }

  // ---------------------------------------------------------------- racha y premios
  function addScore(base, x, y, color) {
    combo++;
    comboT = COMBO_T;
    if (combo > bestCombo) bestCombo = combo;
    const mult = 1 + Math.min(2, Math.floor(combo / MULT_STEP));
    if (mult > comboMult) { Audio.play('racha', mult); addPop(PLAYER_X + 4, GROUND + player.py - 40, 'x' + mult, '#ff9500'); }
    comboMult = mult;
    const v = base * mult * (power.doble > 0 ? 2 : 1);
    bonus += v;
    addPop(x, y, '+' + v, color);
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

  function updatePlayer(dt) {
    const p = player;
    p.prevPy = p.py;
    if (state === 'playing') {
      if (p.buffer > 0) p.buffer -= dt;
      if (p.onGround) p.coyote = PHYS.COYOTE; else if (p.coyote > 0) p.coyote -= dt;
      if (p.buffer > 0 && p.coyote > 0) doJump();
    }
    let g = PHYS.GRAVITY;
    if (state === 'playing' && p.vy < 0 && input.jumpHeld && p.holdT < PHYS.HOLD_MAX) { g = PHYS.HOLD_GRAVITY; p.holdT += dt; }
    if (state === 'playing' && input.duckHeld && !p.onGround) g = PHYS.FAST_FALL;
    if (!p.onGround) {
      p.vy += g * dt;
      p.py += p.vy * dt;
      if (p.py >= 0) {
        p.py = 0; p.vy = 0; p.onGround = true;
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

  function hitObstacle(o, sx, oy) {
    const def = OBST[o.type];
    if (def.stomp && player.vy > 40 && pb[1] + pb[3] - oy < 11) {
      // ¡pisada!
      o.dead = 0.45;
      o.vx = 0;
      player.vy = -PHYS.STOMP_V;
      player.holdT = 0;
      player.onGround = false;
      stomps++;
      addScore(BONUS.stomp, sx, oy - 8, '#ffcf00');
      Audio.play('stomp');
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
      const target = SPEED.START + (SPEED.MAX - SPEED.START) * (1 - Math.exp(-runT / SPEED.TAU));
      speed = Math.min(target, maxSpeed());
      const v = speed * (power.turbo > 0 ? SPEED.TURBO : 1);
      cam += v * dt;
      dist += v * dt;
      cycle += dt / CYCLE_S;
      for (const k in power) if (k !== 'escudo' && power[k] > 0) power[k] = Math.max(0, power[k] - dt);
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
        if (def.roll) o.y = o.baseY - Math.round(Math.abs(Math.sin(time * 9 + o.ph)) * 3);
        const set = setOf(o.type);
        const b = set.box || def.box;
        const oy = GROUND + o.y + b[1];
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
          const gs = g.type === 3 ? 15 : 10;
          if (overlap(pb[0] - 2, pb[1] - 3, pb[2] + 4, pb[3] + 5, sx + 1, GROUND + g.y + 1, gs, gs - 1)) collect(g, sx);
        }
      }
      const m = Math.floor(dist / PX_PER_M) + bonus;
      if (Math.floor(m / MILESTONE) > lastMilestone) { lastMilestone = Math.floor(m / MILESTONE); milestone(lastMilestone); }
      metres = m;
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
    updateWorld(dt);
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

  // decorado vivo: tráfico, gente, nubes, papagayos, bandadas
  function updateWorld(dt) {
    for (let i = 0; i < clouds.length; i++) clouds[i].x -= clouds[i].v * dt;
    for (let i = 0; i < traffic.length; i++) {
      const t = traffic[i];
      t.x += t.vx * dt;
      const sx = t.x - cam * PAR.street;
      if (sx < -220 || sx > W + 220) respawnCar(t, false);
    }
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      w.x += w.vx * dt;
      const sx = w.x - cam * PAR.street;
      if (sx < -30) w.x += W + 50 + rnd() * 60; else if (sx > W + 40) w.x -= W + 60;
    }
    if (!flock.on) {
      if (MIX.night < 0.5 && rnd() < dt * 0.06) { flock.on = true; flock.x = W + 10; flock.y = 20 + rnd() * Math.max(20, GROUND - 150); flock.vx = 22 + rnd() * 12; flock.n = 4 + Math.floor(rnd() * 4); }
    } else { flock.x -= (flock.vx + speed * 0.12) * dt; if (flock.x < -60) flock.on = false; }
    if (metro.on) { metro.x -= 330 * dt; if (metro.x < -170) { metro.on = false; metro.wait = 5 + rnd() * 7; } }
    else if ((metro.wait -= dt) <= 0) { metro.on = true; metro.x = W + 20; }
  }

  // túnel del metro bajo la calle (solo cuando sobra pantalla por debajo del suelo)
  function drawMetro(y0, camX) {
    const th = 26;
    ctx.fillStyle = '#5a5049'; ctx.fillRect(0, y0, W, 2);
    ctx.fillStyle = '#2b2128'; ctx.fillRect(0, y0 + 2, W, th - 4);
    ctx.fillStyle = '#5a5049'; ctx.fillRect(0, y0 + th - 2, W, 2);
    ctx.fillStyle = '#7d736b'; ctx.fillRect(0, y0 + th - 5, W, 1);
    const off = ((camX % 24) + 24) % 24;
    ctx.fillStyle = '#4a3a33';
    for (let x = -off; x < W; x += 24) ctx.fillRect(Math.round(x), y0 + th - 4, 3, 2);
    const lo = ((camX % 64) + 64) % 64;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    for (let x = -lo; x < W + 8; x += 64) ctx.drawImage(GLOW_S, Math.round(x) - 7, y0 - 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffe9a8';
    for (let x = -lo; x < W + 8; x += 64) ctx.fillRect(Math.round(x) - 1, y0 + 2, 3, 1);
    if (!metro.on) return;
    const tx = Math.round(metro.x), ty = y0 + 6;
    for (let c = 0; c < 3; c++) {
      const cx = tx + c * 50;
      if (cx > W || cx + 48 < 0) continue;
      ctx.fillStyle = '#2a1a14'; ctx.fillRect(cx, ty, 48, 15);
      ctx.fillStyle = '#ebe6de'; ctx.fillRect(cx + 1, ty + 1, 46, 13);
      ctx.fillStyle = '#ff7a00'; ctx.fillRect(cx + 1, ty + 9, 46, 2);
      for (let w = 0; w < 5; w++) { ctx.fillStyle = (w + c) % 3 ? '#2c3a5c' : '#ffe9a8'; ctx.fillRect(cx + 4 + w * 9, ty + 3, 5, 4); }
      ctx.fillStyle = '#9a948c'; ctx.fillRect(cx + 1, ty + 12, 46, 1);
      if (c === 0) { ctx.fillStyle = '#2c3a5c'; ctx.fillRect(cx + 1, ty + 3, 2, 5); ctx.fillStyle = '#fff6b0'; ctx.fillRect(cx + 1, ty + 9, 2, 2); }
    }
  }

  function collect(g, sx) {
    g.on = false;
    const cx = sx + 6, cy = GROUND + g.y + 5;
    if (g.type === 3) {
      Audio.play('power');
      if (g.kind === 'escudo') power.escudo = 1; else power[g.kind] = POWER_T[g.kind];
      const names = { iman: 'Imán', escudo: 'Escudo', doble: 'Puntos x2', turbo: 'Turbo' };
      showBanner(names[g.kind], g.kind === 'iman' ? 'Las monedas vienen solas' : g.kind === 'escudo' ? 'Aguanta un golpe' : g.kind === 'doble' ? 'Todo vale el doble' : 'Arrasa con todo');
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; spawnPart(cx, cy, Math.cos(a) * 90, Math.sin(a) * 90, 0, 0.45, 2, 0); }
      return;
    }
    let base;
    if (g.type === 0) { coins++; base = BONUS.coin; Audio.play('coin', combo); }
    else { arepas++; base = g.type === 2 ? BONUS.dorada : BONUS.arepa; Audio.play(g.type === 2 ? 'dorada' : 'arepa'); }
    addScore(base, sx, cy - 10, g.type === 2 ? '#fff6e8' : '#ffcf00');
    const n = g.type === 2 ? 10 : g.type === 1 ? 5 : (reduced ? 2 : 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.4, v = 40 + rnd() * (g.type === 2 ? 80 : 50);
      spawnPart(cx, cy, Math.cos(a) * v + speed * 0.3, Math.sin(a) * v, 60, 0.3 + rnd() * 0.25, g.type === 1 ? 1 : 2, 0);
    }
  }

  // ---------------------------------------------------------------- dibujo
  const snap = (v) => Math.round(v * S) / S;
  function drawStrip(layer, y, camX) {
    const L = layer.L;
    const off = snap(((camX * layer.par) % L + L) % L);
    const A = layer.v[MIX.a], B = layer.v[MIX.b];
    for (let x = -off; x < W; x += L) ctx.drawImage(A, x, y);
    if (MIX.t > 0.01 && MIX.a !== MIX.b) {
      ctx.globalAlpha = MIX.t;
      for (let x = -off; x < W; x += L) ctx.drawImage(B, x, y);
      ctx.globalAlpha = 1;
    }
  }
  function drawSet(set, f, x, y, nightW, dim) {
    const fr = set.frames[f % set.frames.length];
    const X = snap(x), Y = snap(y);
    ctx.drawImage(fr, X, Y);
    const alt = dim ? set.dim : set.night;
    if (alt && nightW > 0.02) {
      const base = ctx.globalAlpha;
      ctx.globalAlpha = base * nightW;
      ctx.drawImage(alt[f % alt.length], X, Y);
      ctx.globalAlpha = base;
    }
  }

  function drawSky(camX) {
    ctx.fillStyle = skyPattern;
    ctx.fillRect(-2, -2, W + 4, H + 4);
    const night = MIX.night;
    if (night > 0.02) {
      ctx.fillStyle = '#fff6e8';
      const sh = GROUND - 70;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        ctx.globalAlpha = night * (0.55 + 0.45 * Math.sin(time * 1.7 + s.ph));
        const x = Math.floor(((s.x * W * 1.3 - camX * 0.01) % W + W) % W), y = Math.floor(s.y * sh);
        ctx.fillRect(x, y, 1, 1);
        if (s.big) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
      }
      ctx.globalAlpha = 1;
    }
    const p = ((cycle % 1) + 1) % 1;
    const horizon = GROUND - 36;
    const arcH = Math.min(horizon - 20, Math.max(120, horizon * 0.75));
    const sunU = p / 0.56;
    if (sunU < 1) drawSet(SPR.sun, 0, W * 0.08 + sunU * W * 0.84 - 6, horizon - Math.sin(Math.PI * sunU) * arcH - 6, 0, false);
    const moonU = ((p - 0.5 + 1) % 1) / 0.56;
    if (moonU < 1) drawSet(SPR.moon, 0, W * 0.08 + moonU * W * 0.84 - 6, horizon - Math.sin(Math.PI * moonU) * arcH - 6, 0, false);

    // nubes
    ctx.globalAlpha = 1 - night * 0.6;
    const cloudTop = Math.max(8, Math.min(GROUND - 190, Math.round(H * 0.1)));
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const set = c.big ? SPR.cloudA : SPR.cloudB;
      const span = W + 120;
      const x = (((c.x - camX * c.par) % span) + span) % span - 60;
      drawSet(set, 0, x, cloudTop + c.y * Math.max(10, GROUND - 110 - cloudTop), night, false);
    }
    ctx.globalAlpha = 1;

    // papagayos con su cola y su hilo
    const kTop = Math.max(10, Math.min(GROUND - 200, Math.round(H * 0.14))), kRange = Math.max(20, GROUND - 120 - kTop);
    for (let i = 0; i < kites.length; i++) {
      const k = kites[i];
      const span = W + 80;
      const kx = Math.round((((k.x - camX * PAR.kites + Math.sin(time * 0.3 + k.ph) * 10) % span) + span) % span - 40);
      const ky = Math.round(kTop + k.y * kRange + Math.sin(time * 1.3 + k.ph) * 3);
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = night > 0.5 ? '#8a90b0' : '#fff6e8';
      for (let s = 1; s < 18; s++) ctx.fillRect(kx + 4 - s * 2, ky + 5 + s * 4, 1, 1);
      ctx.globalAlpha = 1;
      for (let s = 1; s <= 8; s++) {
        ctx.fillStyle = s % 3 === 0 ? (s % 2 ? '#e21b1b' : '#ffcf00') : '#3b2a24';
        ctx.fillRect(kx + 4 + Math.round(Math.sin(time * 5 + s * 0.8 + k.ph) * 1.5), ky + 10 + s * 2, s % 3 === 0 ? 2 : 1, 1);
      }
      drawSet(SPR.kites[k.k], 0, kx, ky, night * 0.8, false);
    }
    // bandada
    if (flock.on) {
      ctx.fillStyle = '#2a1a14';
      ctx.globalAlpha = 0.7;
      const up = Math.floor(time * 6) % 2;
      for (let b = 0; b < flock.n; b++) {
        const bx = Math.round(flock.x + b * 7), by = Math.round(flock.y + Math.abs(b - flock.n / 2) * 3);
        ctx.fillRect(bx, by, 1, 1); ctx.fillRect(bx - 1, by - up, 1, 1); ctx.fillRect(bx + 1, by - up, 1, 1);
      }
      ctx.globalAlpha = 1;
    }
  }

  function render(alpha) {
    if (!SPR) return;
    const camX = prevCam + (cam - prevCam) * alpha;
    updateMix();
    rebuildSky();
    let ox = 0, oy = 0;
    if (shakeT > 0 && !reduced) { const m = shakeMag * Math.min(1, shakeT * 6); ox = Math.round((rnd() - 0.5) * m); oy = Math.round((rnd() - 0.5) * m); }
    ctx.setTransform(S, 0, 0, S, ox * S, devH - H * S + oy * S);
    const night = MIX.night;

    drawSky(camX);
    drawStrip(LAYERS.far, GROUND - 26 - LAYERS.far.h, camX);
    drawStrip(LAYERS.hills, GROUND - 6 - LAYERS.hills.h, camX);

    // calle con coches, autobuses y gente
    const streetY = GROUND - 22;
    drawStrip(LAYERS.street, streetY, camX);
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      const x = w.x - camX * PAR.street;
      if (x < -6 || x > W + 6) continue;
      drawSet(SPR.people[w.col], Math.floor(time * 5 + w.ph), x, streetY - 6, night * 0.9, false);
    }
    for (let i = 0; i < traffic.length; i++) {
      const t = traffic[i];
      const set = t.kind ? SPR.buses[t.col] : SPR.cars[t.col];
      const x = t.x - camX * PAR.street;
      if (x < -set.w || x > W + 2) continue;
      const y = streetY + (t.lane ? 11 : 9) - set.h;
      drawSet(set, t.vx > 0 ? 0 : 1, x, y, night * 0.9, false);
      if (night > 0.3) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = night * 0.8;
        ctx.drawImage(GLOW_S, snap(t.vx > 0 ? x + set.w - 6 : x - 6), snap(y + set.h - 10));
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    const nearY = GROUND + 1 - LAYERS.near.h;
    drawStrip(LAYERS.near, nearY, camX);
    {
      const L = LAYERS.near.L, off = ((camX * LAYERS.near.par) % L + L) % L;
      const ff = Math.floor(time * 7);
      for (let k = 0; k < LAYERS.near.flags.length; k++) {
        const f = LAYERS.near.flags[k];
        for (let x = f[0] - off; x < W + 12; x += L) if (x > -12) drawSet(SPR.flag, ff + k, x, nearY + f[1], night * 0.85, false);
      }
      const glowA = night * 0.85 + MIX.dusk * 0.3;
      if (glowA > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = glowA;
        for (let k = 0; k < LAYERS.near.heads.length; k++) {
          const h = LAYERS.near.heads[k];
          for (let x = h[0] - off; x < W + 30; x += L) if (x > -30) ctx.drawImage(GLOW, snap(x - 22), snap(nearY + h[1] - 22));
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    // luciérnagas
    if (night > 0.2) {
      ctx.fillStyle = '#d9ff7a';
      for (let i = 0; i < flies.length; i++) {
        const f = flies[i];
        const a = night * (0.5 + 0.5 * Math.sin(time * 3 + f.ph));
        if (a < 0.1) continue;
        ctx.globalAlpha = a;
        const x = Math.floor((((f.x * W * 1.4 - camX * 0.7 + Math.sin(time * 0.7 + f.ph) * 8) % W) + W) % W);
        ctx.fillRect(x, Math.floor(GROUND - 6 - f.y * 44 + Math.sin(time * 1.1 + f.ph) * 4), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    drawStrip(LAYERS.ground, GROUND - 4, camX);
    for (let y = GROUND + GROUND_H, k = 0; y < H; y += LAYERS.deep.h, k++) drawStrip(LAYERS.deep, y, camX + k * 53);
    if (H - GROUND - GROUND_H > 70) drawMetro(GROUND + GROUND_H + Math.round((H - GROUND - GROUND_H) * 0.38), camX);

    const entNight = night * 0.85 + MIX.dusk * 0.3;

    // monedas, arepas y potenciadores
    for (let i = 0; i < goods.length; i++) {
      const g = goods[i];
      if (!g.on) continue;
      const x = g.x - camX;
      if (x > W + 4) continue;
      const bob = reduced ? 0 : Math.round(Math.sin(time * 4 + g.ph) * 1.5);
      if (g.type === 3) {
        const set = g.kind === 'iman' ? SPR.powerIman : g.kind === 'escudo' ? SPR.powerEscudo : g.kind === 'doble' ? SPR.powerDoble : SPR.powerTurbo;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35 + 0.15 * Math.sin(time * 6);
        ctx.drawImage(GLOW_S, snap(x + 1), snap(GROUND + g.y + 1 + bob));
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        drawSet(set, 0, x, GROUND + g.y + bob, 0, false);
        continue;
      }
      const set = g.type === 0 ? SPR.coin : g.type === 1 ? SPR.arepa : SPR.arepaGold;
      const f = Math.floor(time * 10 + g.ph) % set.frames.length;
      if (g.type === 2 && !reduced && ((time * 6 + g.ph) % 3) < 0.25) drawSet(SPR.sparkGold, 0, x + 7, GROUND + g.y - 3 + bob, 0, false);
      drawSet(set, f, x, GROUND + g.y + bob, 0, false);
    }

    // obstáculos y enemigos (con sombra en el suelo si vuelan)
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (!o.on) continue;
      const x = o.prevX + (o.x - o.prevX) * alpha - camX;
      if (x > W + 4) continue;
      const def = OBST[o.type];
      if (def.fly) {
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#2a1a14';
        ctx.fillRect(snap(x + 5), GROUND - 1, 10, 1);
        ctx.globalAlpha = 1;
        if (def.swoop && o.dive < 0 && Math.floor(time * 8) % 2) ctx.drawImage(textSpr('!', '#e21b1b'), snap(x + 8), snap(GROUND + o.y - 9));
      }
      if (o.dead > 0) {
        ctx.globalAlpha = Math.min(1, o.dead * 3);
        drawSet(SPR.iguanaAplastada, 0, x, GROUND - (SPR.iguanaAplastada.h - (SPR.iguanaAplastada.pad || 0)), entNight, false);
        ctx.globalAlpha = 1;
        continue;
      }
      const f = def.anim ? Math.floor(time * def.anim + o.ph) : 0;
      drawSet(setOf(o.type), f, x, GROUND + o.y, entNight, false);
    }

    // Chigüi
    const pyI = player.prevPy + (player.py - player.prevPy) * alpha;
    let set, f = 0;
    if (player.hit || state === 'over') { set = SPR.chiguireHit; f = player.onGround ? 1 : 0; }
    else if (player.ducking) { set = SPR.chiguireDuck; f = Math.floor(player.anim * 1.4); }
    else if (!player.onGround) { set = SPR.chiguireJump; f = player.vy < 40 ? 0 : 1; }
    else if (state === 'intro' && player.blinkT < 0.12) { set = SPR.chiguireBlink; }
    else { set = SPR.chiguireRun; f = Math.floor(player.anim); }
    const py = GROUND + pyI - (set.h - (set.pad || 0));
    if (power.turbo > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(time * 20);
      ctx.drawImage(GLOW, snap(PLAYER_X + set.w / 2 - 22), snap(py + set.h / 2 - 22));
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    const blink = invulnT > 0 && Math.floor(time * 16) % 2 === 0;
    if (!blink) drawSet(set, f, PLAYER_X, py, night * 0.75 + MIX.dusk * 0.25, true);
    if (power.escudo > 0) {
      ctx.globalAlpha = 0.85 + 0.15 * Math.sin(time * 5);
      ctx.drawImage(RING, snap(PLAYER_X + set.w / 2 - RING.width / 2), snap(py + set.h - set.pad - RING.height + 2));
      ctx.globalAlpha = 1;
    }

    // partículas
    for (let i = 0; i < parts.length; i++) {
      const q = parts[i];
      if (!q.on) continue;
      const k = q.life / q.max;
      if (q.kind === 0) {
        ctx.globalAlpha = k * 0.7;
        ctx.fillStyle = night > 0.5 ? '#8b7f9a' : '#e6cfa8';
        ctx.fillRect(snap(q.x), snap(q.y), k > 0.5 ? 2 : 1, k > 0.5 ? 2 : 1);
      } else if (q.kind === 3 || q.kind === 4) {
        ctx.globalAlpha = Math.min(1, k * 1.8);
        ctx.fillStyle = q.kind === 3 ? FW_COLS[q.col] : '#c88f4c';
        ctx.fillRect(snap(q.x), snap(q.y), q.kind === 4 || k > 0.6 ? 2 : 1, q.kind === 4 || k > 0.6 ? 2 : 1);
      } else {
        ctx.globalAlpha = Math.min(1, k * 1.6);
        const s = q.kind === 2 ? SPR.sparkGold : SPR.spark;
        ctx.drawImage(s.frames[k > 0.5 ? 0 : 1], snap(q.x - 2), snap(q.y - 2));
      }
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < pops.length; i++) {
      const q = pops[i];
      if (!q.on) continue;
      ctx.globalAlpha = Math.min(1, q.life / 0.3);
      ctx.drawImage(q.spr, snap(q.x), snap(q.y));
    }
    ctx.globalAlpha = 1;

    if (flashA > 0) {
      ctx.globalAlpha = flashA;
      ctx.fillStyle = '#fff6e8';
      ctx.fillRect(-2, -2, W + 4, H + 4);
      ctx.globalAlpha = 1;
    }

    syncHud(false);
    if (DEBUG) fpsTick();
  }

  let shownM = -1, shownA = -1, shownC = -1, shownCombo = -1, shownMult = -1;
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
    for (const k in chips) {
      const c = chips[k];
      const v = k === 'escudo' ? (power.escudo > 0 ? 1 : 0) : power[k] / POWER_T[k];
      const on = v > 0 && state === 'playing';
      if (on !== !c.el.hidden) c.el.hidden = !on;
      if (on && Math.abs(v - c.shown) > 0.01) { c.shown = v; c.bar.style.transform = 'scaleX(' + v.toFixed(2) + ')'; }
    }
  }

  // ---------------------------------------------------------------- bucle
  let raf = 0, last = 0, acc = 0, running = false;
  function frame(now) {
    raf = 0;
    if (!running) return;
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
      dbg.fpsEl.style.cssText = 'position:fixed;left:6px;bottom:6px;font:12px monospace;color:#0f0;background:#000a;padding:2px 5px;z-index:9;pointer-events:none';
      document.body.appendChild(dbg.fpsEl);
      dbg.t0 = performance.now();
    }
    dbg.frames++;
    const now = performance.now();
    if (now - dbg.t0 > 500) {
      dbg.fpsEl.textContent = `${Math.round((dbg.frames * 1000) / (now - dbg.t0))} fps · ${W}x${H} @${S}`;
      dbg.frames = 0; dbg.t0 = now;
    }
  }
  if (DEBUG) {
    window.__carrera = {
      get state() { return state; }, get metres() { return metres; }, get arepas() { return arepas; }, get coins() { return coins; },
      get combo() { return combo; }, get cycle() { return cycle; }, get speed() { return speed; }, get size() { return { W, H, S, GROUND }; },
      get birds() { return Object.assign({}, BIRD_Y); }, get chiSource() { return SPR && SPR.chiguireRun.source || 'codigo'; },
      get iguanaSource() { return SPR && SPR.iguana.source || 'codigo'; }, get power() { return Object.assign({}, power); },
      set god(v) { dbg.god = !!v; }, setCycle(v) { cycle = v; }, addDist(px) { dist += px; },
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
    document.querySelectorAll('canvas[data-icon]').forEach((cv) => {
      const map = { coin: SPR.coin, arepa: SPR.arepa, dorada: SPR.arepaGold, iguana: SPR.iguana, iman: SPR.iconIman, escudo: SPR.iconEscudo, doble: SPR.iconDoble, turbo: SPR.iconTurbo };
      const set = map[cv.dataset.icon];
      if (!set) return;
      const img = set.frames[0];
      cv.width = img.width; cv.height = img.height;
      cv.getContext('2d').drawImage(img, 0, 0);
    });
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
    window.CarreraSprites.build().then((sprites) => {
      SPR = sprites;
      ajustaAlturas();
      LAYERS = { far: buildFar(), hills: buildHills(), street: buildStreet(), near: buildNear(), ground: buildGround(), deep: buildDeep() };
      GLOW = buildGlow(22, '255, 200, 90', [[21, 0.07], [17, 0.1], [13, 0.14], [9, 0.2], [5, 0.32], [2, 0.6]]);
      GLOW_S = buildGlow(7, '255, 225, 140', [[7, 0.12], [5, 0.2], [3, 0.35]]);
      RING = buildRing(42, 34);
      drawIcons();
      seedWorld();
      state = 'intro';
      Audio.music(true);
      layout();
      kick();
    });
  }
  init();
})();
