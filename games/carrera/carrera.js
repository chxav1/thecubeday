/*
 * Carrera de arepas · The Cube Games (beta)
 * -----------------------------------------
 * Un canvas, física a paso fijo (120 Hz) y dibujo con requestAnimationFrame interpolando la cámara.
 * Todo se pinta en "píxeles lógicos" escalados por un entero, así el pixel art sale nítido en cualquier pantalla.
 * Sin reservas de memoria por fotograma: obstáculos, arepas y partículas salen de pools fijos.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------- ajustes
  const STEP = 1 / 120;
  const PHYS = {
    GRAVITY: 1900,
    JUMP_V: 450,
    HOLD_GRAVITY: 980, // mientras se mantiene el salto, al subir
    HOLD_MAX: 0.18,
    FAST_FALL: 4400, // agacharse en el aire
    COYOTE: 0.08, // aún puedes saltar justo después de dejar el suelo
    BUFFER: 0.13, // un salto pulsado un poco antes de aterrizar cuenta
  };
  const SPEED = { START: 150, MAX: 385, TAU: 95, INTRO: 58, VIEW_T: 0.72, DIE_DECAY: 7 };
  const PX_PER_M = 10;
  const BONUS = { arepa: 25, dorada: 100 };
  const CYCLE_S = 52; // un día completo (día, atardecer, noche, amanecer)
  const CYCLE_START = 0.1;
  const PLAYER_X = 30;
  const GROUND_H = 30;
  const MILESTONE = 1000;
  const DIE_DELAY = 0.95;
  const RESTART_LOCK = 0.45;
  const TARGET_H = 200; // altura lógica aproximada en horizontal
  const MIN_W = 230; // ancho lógico mínimo (para ver venir los obstáculos)
  const RECORD_KEY = 'carrera_record_v1';

  const OBST = {
    empanadas2: { box: [2, 2, 14, 8] },
    empanadas4: { box: [2, 2, 14, 16] },
    tequenos: { box: [1, 4, 15, 11] },
    tequenos2: { box: [1, 4, 28, 11] },
    budare: { box: [1, 2, 22, 8], anim: 7 },
    sacos2: { box: [2, 2, 12, 18] },
    sacos3: { box: [2, 2, 13, 26] },
    zamuro: { box: [2, 4, 16, 6], anim: 9, fly: true, vx: 28 },
    guacamaya: { box: [2, 4, 18, 6], anim: 11, fly: true, vx: 70 },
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
    guacamaya: 'La guacamaya iba con prisa.',
  };
  // patrones de obstáculos: a partir de qué dificultad salen y con qué peso
  const PATTERNS = [
    { id: 'empanadas2', minD: 0, w: 3 },
    { id: 'tequenos', minD: 0, w: 3 },
    { id: 'budare', minD: 0, w: 2.4 },
    { id: 'empanadas4', minD: 0.1, w: 2 },
    { id: 'zamuro', minD: 0.14, w: 2.3 },
    { id: 'tequenos2', minD: 0.2, w: 1.8 },
    { id: 'sacos2', minD: 0.25, w: 2 },
    { id: 'guacamaya', minD: 0.4, w: 1.5 },
    { id: 'sacos3', minD: 0.45, w: 1.4 },
    { id: 'combo', minD: 0.55, w: 1.3 }, // obstáculo bajo y, tras aterrizar, un pájaro a media altura
    { id: 'doble', minD: 0.62, w: 1.1 }, // dos obstáculos con hueco para aterrizar
  ];
  // altura del pájaro: parte superior del sprite respecto al suelo
  // se recalcula con el tamaño real de Chigüi en ajustaAlturas(): el medio pasa por encima si te agachas
  const BIRD_Y = { bajo: -12, medio: -21, alto: -44 };
  const BIRD_BOX_BOTTOM = 10; // fila inferior de la caja de choque del pájaro (y 4 + alto 6)

  // ---------------------------------------------------------------- estado
  const el = {
    app: $('app'), stage: $('stage'), box: $('box'), canvas: $('game'),
    hud: $('hud'), hudM: $('hudM'), hudA: $('hudA'), hudRec: $('hudRec'), hudDist: $('hudDist'), hudIcon: $('hudIcon'),
    pStart: $('pStart'), pOver: $('pOver'), pPause: $('pPause'),
    btnStart: $('btnStart'), btnAgain: $('btnAgain'), btnResume: $('btnResume'),
    btnSfx: $('btnSfx'), btnMusic: $('btnMusic'), btnPause: $('btnPause'),
    duckFloat: $('duckFloat'), padDuck: $('padDuck'), padJump: $('padJump'),
    startHoy: $('startHoy'), startBest: $('startBest'), startBestM: $('startBestM'),
    overReason: $('overReason'), overM: $('overM'), overA: $('overA'), overRec: $('overRec'), overNew: $('overNew'),
    overPts: $('overPts'), overNote: $('overNote'), live: $('live'),
  };
  const ctx = el.canvas.getContext('2d', { alpha: false });
  const Audio = window.CarreraAudio;
  const DEBUG = /[?&]debug\b/.test(location.search);

  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mqCoarse = matchMedia('(pointer: coarse)');
  let reduced = mqReduce.matches;

  let S = 3, W = 320, H = 200, GROUND = H - GROUND_H, devW = 960, devH = 600;
  let SPR = null, LAYERS = null, GLOW = null, POP25 = null, POP100 = null;

  let state = 'loading'; // loading | intro | playing | dying | over | paused
  let pausedFrom = 'playing';
  let cam = 0, prevCam = 0, speed = SPEED.INTRO, runT = 0, dist = 0, bonus = 0, arepas = 0, metres = 0, lastMilestone = 0;
  let cycle = CYCLE_START, time = 0, dieT = 0, overT = 0, deathBy = 'empanadas2';
  let record = 0, awarded = false;
  let nextObstX = 0, lastPattern = '', samePatternCount = 0;
  let shakeT = 0, flashA = 0;

  const player = {
    py: 0, prevPy: 0, vy: 0, onGround: true, ducking: false, coyote: 0, buffer: 0, holdT: 0,
    anim: 0, blinkT: 2.5, dustT: 0, hit: false,
  };
  const input = { jumpHeld: false, duckHeld: false, duckSources: 0, swipeId: -1, swipeY: 0, swipeDuck: false };

  // ---------------------------------------------------------------- pools
  function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
  const obstacles = pool(16, () => ({ on: false, type: '', x: 0, prevX: 0, y: 0, vx: 0, ph: 0 }));
  const goods = pool(56, () => ({ on: false, gold: false, x: 0, y: 0, ph: 0 }));
  const parts = pool(120, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 0, max: 1, kind: 0 }));
  const pops = pool(12, () => ({ on: false, x: 0, y: 0, life: 0, big: false }));
  const MIX = { a: 0, b: 0, t: 0, night: 0, dusk: 0 };

  function take(list) { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; }

  let seed = (Date.now() ^ 0x5bd1e995) >>> 0;
  function rnd() { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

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
    // un tepuy: meseta con paredes casi verticales
    const t0 = 430, tw = 120;
    for (let i = t0; i < t0 + tw; i++) {
      const e = Math.min(i - t0, t0 + tw - 1 - i);
      const top = e < 7 ? 50 + e * 5 : 86 + (i % 11 === 0 ? -1 : 0) + (i % 17 === 3 ? 1 : 0);
      hs[i] = Math.max(hs[i], top);
    }
    for (let i = 0; i < L; i++) {
      const h = Math.round(hs[i]), top = HH - h, slope = hs[(i + 1) % L] - hs[i];
      x.fillStyle = slope < -0.35 ? '#7398c0' : '#86aed4';
      x.fillRect(i, top, 1, h);
      x.fillStyle = '#a9c8e3';
      x.fillRect(i, top, 1, 1);
      // bruma: la base más clara, con trama
      x.fillStyle = '#9dbfdf';
      for (let y = HH - 14; y < HH; y++) if ((y + i) % 2 === 0 || y > HH - 7) x.fillRect(i, y, 1, 1);
    }
    return { L, h: HH, par: 0.06, v: [c, tint(c, TINT.duskFar), tint(c, TINT.nightFar)] };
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
    // el Ávila: cerro verde detrás del barrio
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
    // barrio: casitas de colores apiladas en la ladera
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
          const top = k === rows - 1;
          house(hx + dx, base - h, w, h, col, top && r() < 0.35, r() < 0.3);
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
    // ventanas (de día oscuras)
    const paintWindows = (cx, lit, litCol) => {
      windows.forEach(([wx, wy, ww, wh, k]) => {
        for (const off of [0, -L, L]) {
          cx.fillStyle = k < lit ? (k < lit * 0.4 ? '#fff0b8' : litCol) : '#3a2a2e';
          cx.fillRect(wx + off, wy, ww, wh);
        }
      });
    };
    paintWindows(x, -1, '');
    // arbustos delante
    for (let i = 0; i < L; i++) {
      const h = Math.round(3 + 2 * Math.sin((i / L) * TAU * 9 + q3) + 1.5 * Math.sin((i / L) * TAU * 23));
      x.fillStyle = '#3f7b48'; x.fillRect(i, HH - h, 1, h);
      x.fillStyle = '#4f9254'; x.fillRect(i, HH - h, 1, 1);
    }
    const dusk = tint(c, TINT.dusk), night = tint(c, TINT.night);
    paintWindows(dusk.getContext('2d'), 0.3, '#ffcf6b');
    paintWindows(night.getContext('2d'), 0.62, '#ffcf6b');
    return { L, h: HH, par: 0.2, v: [c, dusk, night] };
  }

  function buildNear() {
    const L = 560, HH = 54, c = mkCanvas(L, HH), x = c.getContext('2d'), r = seeded(41);
    const palm = SPR.palm.frames[0], lamp = SPR.lamp.frames[0];
    const lamps = [150, 420];
    const palms = [36, 262, 284, 500];
    // arbustos y murito al fondo
    for (let i = 0; i < L; i++) {
      const h = Math.round(5 + 3 * Math.sin((i / L) * TAU * 6) + 2 * Math.sin((i / L) * TAU * 17 + 1));
      x.fillStyle = '#3d8a4a'; x.fillRect(i, HH - h, 1, h);
      x.fillStyle = '#56a35a'; x.fillRect(i, HH - h, 1, 1);
      if (r() < 0.06) { x.fillStyle = r() < 0.5 ? '#ff5d8f' : '#ffcf00'; x.fillRect(i, HH - h + 1, 1, 1); }
    }
    palms.forEach((px) => { for (const off of [0, -L, L]) x.drawImage(palm, px + off, HH - palm.height); });
    lamps.forEach((lx) => { for (const off of [0, -L, L]) x.drawImage(lamp, lx + off, HH - lamp.height); });
    const dusk = tint(c, TINT.duskLow), night = tint(c, TINT.night);
    const nx = night.getContext('2d'), dx = dusk.getContext('2d');
    const heads = lamps.map((lx) => [lx + 4.5, HH - lamp.height + 2.5]);
    lamps.forEach((lx) => {
      nx.fillStyle = '#ffe58a'; nx.fillRect(lx + 2, HH - lamp.height + 2, 5, 1);
      dx.fillStyle = '#ffd36b'; dx.fillRect(lx + 2, HH - lamp.height + 2, 5, 1);
    });
    return { L, h: HH, par: 0.5, v: [c, dusk, night], heads };
  }

  function buildGround() {
    const L = 128, HH = GROUND_H + 4, c = mkCanvas(L, HH), x = c.getContext('2d'), r = seeded(5);
    const px = (col, X, Y, w, h) => { x.fillStyle = col; x.fillRect(X, Y, w || 1, h || 1); };
    // hierba asomando por encima de la línea del suelo
    for (let i = 0; i < L; i++) {
      if (r() < 0.3) px('#6cc05f', i, 4 - 1 - Math.floor(r() * 3), 1, 3);
    }
    px('#7ccf6a', 0, 4, L, 1);
    px('#5aae52', 0, 5, L, 1);
    for (let i = 0; i < L; i++) if (i % 2) px('#4a9548', i, 6); else px('#5aae52', i, 6);
    // bordillo
    px('#f1e3c8', 0, 7, L, 1);
    px('#dcc59f', 0, 8, L, 2);
    px('#9c8466', 0, 10, L, 1);
    for (let i = 0; i < L; i += 16) px('#b49c79', i + (i % 32 ? 2 : 0), 7, 1, 3);
    // tierra
    const bands = ['#c4733f', '#b4673a', '#a35b34', '#8f4e2e', '#7d432a'];
    for (let y = 11; y < HH; y++) {
      const b = Math.min(bands.length - 1, Math.floor((y - 11) / 5));
      px(bands[b], 0, y, L, 1);
      if ((y - 11) % 5 === 0 && b > 0) for (let i = y % 2; i < L; i += 2) px(bands[b - 1], i, y);
    }
    for (let k = 0; k < 40; k++) {
      const X = Math.floor(r() * L), Y = 13 + Math.floor(r() * (HH - 14));
      px(r() < 0.5 ? '#d88a55' : '#7a3f25', X, Y, r() < 0.3 ? 2 : 1, 1);
    }
    for (let k = 0; k < 3; k++) {
      const X = 6 + Math.floor(r() * (L - 12)), Y = 14 + Math.floor(r() * (HH - 18));
      px('#e2cfb2', X, Y, 3, 2); px('#a89377', X, Y + 2, 3, 1);
    }
    return { L, h: HH, par: 1, v: [c, tint(c, TINT.duskLow), tint(c, TINT.night)] };
  }

  function buildGlow() {
    const R = 22, c = mkCanvas(R * 2, R * 2), x = c.getContext('2d');
    const rings = [[21, 0.07], [17, 0.1], [13, 0.14], [9, 0.2], [5, 0.32], [2, 0.6]];
    rings.forEach(([rad, a]) => {
      x.fillStyle = `rgba(255, 200, 90, ${a})`;
      for (let y = -rad; y <= rad; y++) {
        const half = Math.floor(Math.sqrt(rad * rad - y * y));
        x.fillRect(R - half, R + y, half * 2, 1);
      }
    });
    return c;
  }

  // nubes y estrellas: posiciones fijas generadas una vez
  const clouds = pool(6, () => ({ x: 0, y: 0, big: false, v: 0 }));
  const stars = pool(70, () => ({ x: 0, y: 0, big: false, ph: 0 }));
  function seedSky() {
    const r = seeded(99);
    clouds.forEach((c, i) => { c.x = i * 140 + r() * 80; c.y = r(); c.big = r() < 0.5; c.v = 3 + r() * 5; });
    stars.forEach((s) => { s.x = r(); s.y = r(); s.big = r() < 0.12; s.ph = r() * TAU; });
  }

  // ---------------------------------------------------------------- cielo
  const SKY_KEYS = [
    [[61, 143, 224], [111, 182, 238], [169, 220, 243], [253, 236, 200]], // día
    [[58, 47, 107], [154, 74, 122], [240, 122, 74], [255, 195, 90]], // atardecer
    [[9, 13, 40], [20, 30, 70], [34, 46, 98], [58, 60, 110]], // noche
  ];
  const SKY_STOPS = [0, 0.45, 0.8, 1];
  const SKY_BANDS = 16;
  const skyStrip = mkCanvas(2, 8);
  const skyCtx = skyStrip.getContext('2d');
  let skyPattern = null, skyKey = -1;
  function skyColor(u, out) {
    let i = 0;
    while (i < SKY_STOPS.length - 2 && u > SKY_STOPS[i + 1]) i++;
    const t = clamp((u - SKY_STOPS[i]) / (SKY_STOPS[i + 1] - SKY_STOPS[i]), 0, 1);
    const A = SKY_KEYS[MIX.a], B = SKY_KEYS[MIX.b];
    for (let k = 0; k < 3; k++) {
      const ca = lerp(A[i][k], A[i + 1][k], t), cb = lerp(B[i][k], B[i + 1][k], t);
      out[k] = Math.round(lerp(ca, cb, MIX.t));
    }
    return out;
  }
  const tmpCol = [0, 0, 0];
  function rebuildSky() {
    const key = Math.round(cycle * 240) % 240;
    if (key === skyKey && skyStrip.height === H) return;
    skyKey = key;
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

  // fase del día → qué dos variantes mezclar (0 día, 1 atardecer, 2 noche)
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

  // ---------------------------------------------------------------- tamaño
  function syncDuckFloat() {
    el.duckFloat.hidden = !(el.app.classList.contains('is-touch') && !el.app.classList.contains('is-portrait') && (state === 'playing' || state === 'paused'));
  }
  function layout() {
    const portrait = innerHeight > innerWidth;
    const touch = mqCoarse.matches || 'ontouchstart' in window;
    el.app.classList.toggle('is-portrait', portrait);
    el.app.classList.toggle('is-touch', touch);
    syncDuckFloat();
    const r = el.stage.getBoundingClientRect();
    const cs = getComputedStyle(el.stage);
    const aw = Math.max(200, r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    const ah = Math.max(150, r.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom));
    let bw, bh;
    if (portrait) {
      bw = aw;
      bh = Math.min(ah, Math.round(bw * 1.32));
    } else {
      bh = ah;
      bw = Math.min(aw, Math.round(bh * 2.4));
      if (bw / bh < 1.25) bh = Math.round(bw / 1.25);
    }
    el.box.style.width = Math.round(bw) + 'px';
    el.box.style.height = Math.round(bh) + 'px';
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
    GROUND = H - GROUND_H;
    ctx.imageSmoothingEnabled = false;
    skyKey = -1;
    if (state !== 'loading') { rebuildSky(); render(1); }
  }

  // ---------------------------------------------------------------- partida
  function ajustaAlturas() {
    const run = SPR.chiguireRun, duck = SPR.chiguireDuck;
    const standTop = run.h - run.pad - run.box[1];
    const duckTop = duck.h - duck.pad - duck.box[1];
    BIRD_Y.medio = -(Math.round((standTop + duckTop) / 2) + BIRD_BOX_BOTTOM);
    BIRD_Y.alto = Math.min(-44, -(standTop + 6 + BIRD_BOX_BOTTOM));
  }

  function difficulty() { return clamp((speed - SPEED.START) / (SPEED.MAX - SPEED.START), 0, 1); }
  function maxSpeed() { return Math.min(SPEED.MAX, (W - PLAYER_X) / SPEED.VIEW_T * 0.9); }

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
    runT = 0; dist = 0; bonus = 0; arepas = 0; metres = 0; lastMilestone = 0;
    speed = SPEED.START; cycle = CYCLE_START; awarded = false;
    player.py = 0; player.prevPy = 0; player.vy = 0; player.onGround = true; player.hit = false; player.ducking = false;
    input.jumpHeld = false;
    nextObstX = cam + W + 70;
    lastPattern = ''; samePatternCount = 0;
    hidePanel(el.pStart); hidePanel(el.pOver); el.pPause.hidden = true;
    el.hud.hidden = false;
    el.btnPause.hidden = false;
    el.hudRec.textContent = record;
    shownM = -1; shownA = -1;
    syncDuckFloat();
    Audio.play('start');
    Audio.music(true);
  }

  function die(type) {
    if (state !== 'playing' || DEBUG && dbg.god) return;
    state = 'dying';
    deathBy = type;
    dieT = 0;
    player.hit = true;
    player.vy = -260;
    player.onGround = false;
    player.ducking = false;
    if (!reduced) { shakeT = 0.28; flashA = 0.55; }
    Audio.play('hit');
    for (let i = 0; i < 10; i++) spawnPart(PLAYER_X + 20, GROUND + player.py - 10, (rnd() - 0.3) * 140, -60 - rnd() * 120, 500, 0.5 + rnd() * 0.3, 2);
  }

  function gameOver() {
    state = 'over';
    overT = 0;
    el.btnPause.hidden = true;
    el.duckFloat.hidden = true;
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
    el.live.textContent = `Fin de la carrera. ${final} metros, ${arepas} arepas. ${el.overPts.textContent}`;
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
    input.jumpHeld = false;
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

  // ---------------------------------------------------------------- aparición de obstáculos y arepas
  function addObstacle(type, x, yTop) {
    const o = take(obstacles);
    if (!o) return null;
    const set = SPR[type];
    o.on = true; o.type = type; o.x = x; o.prevX = x; o.ph = rnd() * 10;
    o.y = yTop === undefined ? -set.h : yTop; // relativo al suelo
    o.vx = OBST[type].vx || 0;
    return o;
  }
  function addGood(x, y, gold) {
    const g = take(goods);
    if (!g) return;
    g.on = true; g.gold = gold; g.x = x; g.y = y; g.ph = rnd() * 6;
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
    return 'empanadas2';
  }
  function birdHeight(d) {
    const r = rnd();
    if (r < 0.36) return BIRD_Y.bajo;
    if (r < 0.36 + 0.2 + 0.2 * d) return BIRD_Y.medio;
    return BIRD_Y.alto;
  }

  // arepas en arco siguiendo un salto, centradas en cx; h = altura del obstáculo
  function arcOfArepas(cx, h, gold) {
    const n = 5, span = 15;
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) / ((n - 1) / 2);
      const y = -(h + 14 + 18 * (1 - u * u)) - 5;
      addGood(cx + (i - (n - 1) / 2) * span - 6, y, gold && i === 2);
    }
  }

  function spawnGroup(x) {
    const d = difficulty();
    const id = pickPattern(d);
    if (id === lastPattern) samePatternCount++; else { lastPattern = id; samePatternCount = 1; }
    let width = 0, closing = 0;
    const goldChance = 0.07 + 0.05 * d;
    if (id === 'zamuro' || id === 'guacamaya') {
      const y = birdHeight(d);
      const o = addObstacle(id, x, y);
      width = SPR[id].w;
      closing = o ? o.vx : 0;
      if (y === BIRD_Y.alto && rnd() < 0.5) for (let i = 0; i < 4; i++) addGood(x + i * 14 - 10, -12, false);
      if (y === BIRD_Y.bajo && rnd() < 0.5) arcOfArepas(x + width / 2, 10, rnd() < goldChance);
    } else if (id === 'combo') {
      const base = rnd() < 0.5 ? 'empanadas2' : 'budare';
      const landing = (speed + OBST.zamuro.vx) * 0.85 + 34;
      addObstacle(base, x);
      const o = addObstacle('zamuro', x + SPR[base].w + landing, BIRD_Y.medio);
      width = SPR[base].w + landing + SPR.zamuro.w;
      closing = o ? o.vx : 0;
    } else if (id === 'doble') {
      const a = rnd() < 0.5 ? 'empanadas2' : 'tequenos';
      const b = rnd() < 0.5 ? 'budare' : 'empanadas2';
      const landing = speed * 0.8 + 30;
      addObstacle(a, x);
      addObstacle(b, x + SPR[a].w + landing);
      width = SPR[a].w + landing + SPR[b].w;
      if (rnd() < 0.5) arcOfArepas(x + SPR[a].w / 2, SPR[a].h, false);
    } else {
      addObstacle(id, x);
      width = SPR[id].w;
      if (rnd() < 0.42) arcOfArepas(x + width / 2, SPR[id].h, rnd() < goldChance);
    }
    // hueco hasta el siguiente grupo
    const gapT = lerp(1.05, 0.62, d) + rnd() * lerp(0.95, 0.55, d);
    const gap = Math.max(110, (speed + closing) * gapT + closing * 0.6);
    // arepas sueltas en el hueco
    if (gap > 150 && rnd() < 0.5) {
      const n = 3 + Math.floor(rnd() * 3);
      const high = rnd() < 0.35;
      const gx = x + width + gap * 0.32;
      const gold = high && rnd() < goldChance * 1.6;
      for (let i = 0; i < n; i++) addGood(gx + i * 13, high ? -48 : -13, gold && i === n - 1);
      if (gold) addGood(gx + n * 13 + 10, -88, true);
    }
    nextObstX = x + width + gap;
  }

  // ---------------------------------------------------------------- partículas
  // kind: 0 polvo, 1 chispa, 2 estrella dorada / golpe
  function spawnPart(x, y, vx, vy, g, life, kind) {
    const p = take(parts);
    if (!p) return;
    p.on = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.g = g; p.life = life; p.max = life; p.kind = kind;
  }
  function dust(n, x, y, spread) {
    for (let i = 0; i < n; i++) spawnPart(x + rnd() * 4, y - rnd() * 2, -30 - rnd() * spread, -10 - rnd() * 25, 60, 0.3 + rnd() * 0.2, 0);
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
    dust(4, PLAYER_X + 6, GROUND, 30);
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
        if (state === 'playing') { dust(5, PLAYER_X + 4, GROUND, 50); Audio.play('land'); }
      }
    }
    const wasDucking = p.ducking;
    p.ducking = state === 'playing' && input.duckHeld && p.onGround;
    if (p.ducking && !wasDucking) Audio.play('duck');
    // animación
    p.anim += dt * (state === 'intro' ? 8 : 7 + speed / 30);
    if (p.blinkT > 0) p.blinkT -= dt; else p.blinkT = 2 + rnd() * 3;
    if (state === 'playing' && p.onGround && !p.ducking) {
      p.dustT -= dt;
      if (p.dustT <= 0) { p.dustT = 0.16 - difficulty() * 0.06; spawnPart(PLAYER_X + 4, GROUND - 1, -20 - speed * 0.15, -8 - rnd() * 12, 40, 0.28, 0); }
    }
  }

  // caja de choque del sprite actual (cada hoja trae la suya: SpriteKiln o la dibujada en código)
  function playerBox(out) {
    const set = player.ducking ? SPR.chiguireDuck : SPR.chiguireRun;
    const top = GROUND + player.py - (set.h - set.pad);
    out[0] = PLAYER_X + set.box[0]; out[1] = top + set.box[1]; out[2] = set.box[2]; out[3] = set.box[3];
    return out;
  }
  const pb = [0, 0, 0, 0];
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

  function update(dt) {
    time += dt;
    prevCam = cam;
    if (state === 'intro') {
      speed = SPEED.INTRO;
      cam += speed * dt;
      updatePlayer(dt);
    } else if (state === 'playing') {
      runT += dt;
      const target = SPEED.START + (SPEED.MAX - SPEED.START) * (1 - Math.exp(-runT / SPEED.TAU));
      speed = Math.min(target, maxSpeed());
      cam += speed * dt;
      dist += speed * dt;
      cycle += dt / CYCLE_S;
      updatePlayer(dt);
      if (cam + W + 40 > nextObstX) spawnGroup(Math.max(nextObstX, cam + W + 10));
      playerBox(pb);
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        if (!o.on) continue;
        o.prevX = o.x;
        o.x -= o.vx * dt;
        const sx = o.x - cam;
        if (sx < -60) { o.on = false; continue; }
        const b = OBST[o.type].box;
        if (overlap(pb[0], pb[1], pb[2], pb[3], sx + b[0], GROUND + o.y + b[1], b[2], b[3])) { die(o.type); break; }
      }
      if (state === 'playing') {
        for (let i = 0; i < goods.length; i++) {
          const g = goods[i];
          if (!g.on) continue;
          const sx = g.x - cam;
          if (sx < -20) { g.on = false; continue; }
          if (overlap(pb[0] - 2, pb[1] - 3, pb[2] + 4, pb[3] + 5, sx + 1, GROUND + g.y + 1, 10, 9)) collect(g, sx);
        }
      }
      const m = Math.floor(dist / PX_PER_M) + bonus;
      if (Math.floor(m / MILESTONE) > lastMilestone) {
        lastMilestone = Math.floor(m / MILESTONE);
        Audio.play('meta');
        if (!reduced) { el.hudDist.classList.remove('pulse'); void el.hudDist.offsetWidth; el.hudDist.classList.add('pulse'); }
      }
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
    for (let i = 0; i < clouds.length; i++) clouds[i].x -= clouds[i].v * dt;
    if (shakeT > 0) shakeT -= dt;
    if (flashA > 0) flashA = Math.max(0, flashA - dt * 3.5);
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; continue; }
      p.vy += p.g * dt;
      p.x += (p.vx - (p.kind === 0 ? 0 : speed * 0.15)) * dt;
      p.y += p.vy * dt;
    }
    for (let i = 0; i < pops.length; i++) {
      const p = pops[i];
      if (!p.on) continue;
      p.life -= dt;
      p.y -= 22 * dt;
      if (p.life <= 0) p.on = false;
    }
  }

  function collect(g, sx) {
    g.on = false;
    arepas++;
    bonus += g.gold ? BONUS.dorada : BONUS.arepa;
    Audio.play(g.gold ? 'dorada' : 'arepa');
    const cx = sx + 6, cy = GROUND + g.y + 5;
    const n = g.gold ? 10 : (reduced ? 3 : 5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.4, v = 40 + rnd() * (g.gold ? 80 : 50);
      spawnPart(cx, cy, Math.cos(a) * v + speed * 0.3, Math.sin(a) * v, 60, 0.35 + rnd() * 0.25, g.gold ? 2 : 1);
    }
    const p = take(pops);
    if (p) { p.on = true; p.x = sx; p.y = cy - 10; p.life = 0.75; p.big = g.gold; }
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

  function render(alpha) {
    if (!SPR) return;
    const camX = prevCam + (cam - prevCam) * alpha;
    updateMix();
    rebuildSky();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    let ox = 0, oy = 0;
    if (shakeT > 0 && !reduced) { const m = shakeT * 10; ox = Math.round((rnd() - 0.5) * m); oy = Math.round((rnd() - 0.5) * m); }
    ctx.setTransform(S, 0, 0, S, ox * S, devH - H * S + oy * S);

    // cielo
    ctx.fillStyle = skyPattern;
    ctx.fillRect(-2, -2, W + 4, H + 4);

    // estrellas
    const night = MIX.night;
    if (night > 0.02) {
      ctx.fillStyle = '#fff6e8';
      const skyH = GROUND - 70;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.ph);
        ctx.globalAlpha = night * tw;
        const x = Math.floor(((s.x * W * 1.3 - camX * 0.01) % W + W) % W), y = Math.floor(s.y * skyH);
        ctx.fillRect(x, y, 1, 1);
        if (s.big) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
      }
      ctx.globalAlpha = 1;
    }

    // sol y luna
    const p = ((cycle % 1) + 1) % 1;
    const horizon = GROUND - 36;
    const arcH = Math.min(horizon - 14, 120);
    const sunU = p / 0.56;
    if (sunU < 1) {
      const sx = W * 0.08 + sunU * W * 0.84, sy = horizon - Math.sin(Math.PI * sunU) * arcH;
      drawSet(SPR.sun, 0, sx - 6, sy - 6, 0, false);
    }
    const moonU = ((p - 0.5 + 1) % 1) / 0.56;
    if (moonU < 1) {
      const mx = W * 0.08 + moonU * W * 0.84, my = horizon - Math.sin(Math.PI * moonU) * arcH;
      drawSet(SPR.moon, 0, mx - 6, my - 6, 0, false);
    }

    // nubes
    const cloudA = 1 - night * 0.7;
    ctx.globalAlpha = cloudA;
    const cloudTop = Math.max(8, GROUND - 170);
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const set = c.big ? SPR.cloudA : SPR.cloudB;
      const span = W + 120;
      const x = (((c.x - camX * 0.1) % span) + span) % span - 60;
      const y = cloudTop + c.y * Math.max(10, GROUND - 130 - cloudTop);
      drawSet(set, 0, x, y, night, false);
    }
    ctx.globalAlpha = 1;

    // capas
    drawStrip(LAYERS.far, GROUND - 24 - LAYERS.far.h, camX);
    drawStrip(LAYERS.hills, GROUND - 3 - LAYERS.hills.h, camX);
    const nearY = GROUND + 1 - LAYERS.near.h;
    drawStrip(LAYERS.near, nearY, camX);
    const glowA = night * 0.85 + MIX.dusk * 0.3;
    if (glowA > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = glowA;
      const L = LAYERS.near.L, off = ((camX * LAYERS.near.par) % L + L) % L;
      for (let k = 0; k < LAYERS.near.heads.length; k++) {
        const h = LAYERS.near.heads[k];
        for (let x = h[0] - off; x < W + 30; x += L) if (x > -30) ctx.drawImage(GLOW, snap(x - 22), snap(nearY + h[1] - 22));
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    drawStrip(LAYERS.ground, GROUND - 4, camX);

    const entNight = night * 0.85 + MIX.dusk * 0.3;

    // arepas
    for (let i = 0; i < goods.length; i++) {
      const g = goods[i];
      if (!g.on) continue;
      const x = g.x - camX;
      if (x > W + 4) continue;
      const set = g.gold ? SPR.arepaGold : SPR.arepa;
      const f = Math.floor(time * 9 + g.ph) % set.frames.length;
      const bob = reduced ? 0 : Math.round(Math.sin(time * 4 + g.ph) * 1.5);
      if (g.gold && !reduced && ((time * 6 + g.ph) % 3) < 0.25) drawSet(SPR.sparkGold, 0, x + 7, GROUND + g.y - 3 + bob, 0, false);
      drawSet(set, f, x, GROUND + g.y + bob, 0, false);
    }

    // obstáculos
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (!o.on) continue;
      const ox2 = o.prevX + (o.x - o.prevX) * alpha;
      const x = ox2 - camX;
      if (x > W + 4) continue;
      const def = OBST[o.type];
      const f = def.anim ? Math.floor(time * def.anim + o.ph) : 0;
      drawSet(SPR[o.type], f, x, GROUND + o.y, entNight, false);
    }

    // Chigüi
    const pyI = player.prevPy + (player.py - player.prevPy) * alpha;
    let set, f = 0;
    if (player.hit || state === 'over') { set = SPR.chiguireHit; f = player.onGround ? 1 : 0; }
    else if (player.ducking) { set = SPR.chiguireDuck; f = Math.floor(player.anim * 1.4); }
    else if (!player.onGround) { set = SPR.chiguireJump; f = player.vy < 40 ? 0 : 1; }
    else if (state === 'intro' && player.blinkT < 0.12) { set = SPR.chiguireBlink; }
    else { set = SPR.chiguireRun; f = Math.floor(player.anim); }
    drawSet(set, f, PLAYER_X, GROUND + pyI - (set.h - (set.pad || 0)), night * 0.75 + MIX.dusk * 0.25, true);

    // partículas
    for (let i = 0; i < parts.length; i++) {
      const q = parts[i];
      if (!q.on) continue;
      const k = q.life / q.max;
      if (q.kind === 0) {
        ctx.globalAlpha = k * 0.7;
        ctx.fillStyle = night > 0.5 ? '#8b7f9a' : '#e6cfa8';
        ctx.fillRect(snap(q.x), snap(q.y), k > 0.5 ? 2 : 1, k > 0.5 ? 2 : 1);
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
      ctx.drawImage(q.big ? POP100 : POP25, snap(q.x), snap(q.y));
    }
    ctx.globalAlpha = 1;

    if (flashA > 0) {
      ctx.globalAlpha = flashA;
      ctx.fillStyle = '#fff6e8';
      ctx.fillRect(-2, -2, W + 4, H + 4);
      ctx.globalAlpha = 1;
    }

    updateHud();
    if (DEBUG) fpsTick();
  }

  let shownM = -1, shownA = -1;
  function updateHud() {
    if (state !== 'playing' && state !== 'dying') return;
    if (metres !== shownM) { shownM = metres; el.hudM.textContent = metres; }
    if (arepas !== shownA) { shownA = arepas; el.hudA.textContent = arepas; }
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
  function pressJump() {
    Audio.unlock();
    if (state === 'intro') { startRun(); return; }
    if (state === 'over') { if (overT >= RESTART_LOCK) startRun(); return; }
    if (state === 'paused') { resume(); return; }
    if (state !== 'playing') return;
    input.jumpHeld = true;
    player.buffer = PHYS.BUFFER;
  }
  function releaseJump() { input.jumpHeld = false; }
  function setDuck(on, src) {
    input.duckSources = on ? input.duckSources | src : input.duckSources & ~src;
    input.duckHeld = input.duckSources !== 0;
  }
  const DUCK_KEY = 1, DUCK_BTN = 2, DUCK_SWIPE = 4;

  addEventListener('keydown', (e) => {
    const k = e.code;
    const onControl = e.target && e.target.closest && e.target.closest('a, button');
    if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW') {
      e.preventDefault();
      if (e.repeat) return;
      pressJump();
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
    if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW') releaseJump();
    else if (k === 'ArrowDown' || k === 'KeyS') setDuck(false, DUCK_KEY);
  });

  el.box.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, .card')) {
      if (state === 'intro' && e.target.closest('.card') && !e.target.closest('button, a')) { /* tocar la tarjeta de inicio también empieza */ }
      else return;
    }
    if (e.button > 0) return;
    if (state === 'over') return; // en la tarjeta final se usa el botón (o espacio)
    e.preventDefault();
    if (state === 'playing') {
      input.swipeId = e.pointerId;
      input.swipeY = e.clientY;
      input.swipeDuck = false;
      try { el.box.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
    }
    pressJump();
  });
  el.box.addEventListener('pointermove', (e) => {
    if (e.pointerId !== input.swipeId || input.swipeDuck) return;
    if (e.clientY - input.swipeY > 22) {
      input.swipeDuck = true;
      input.jumpHeld = false;
      setDuck(true, DUCK_SWIPE);
    }
  });
  const endPointer = (e) => {
    if (e.pointerId !== input.swipeId) return;
    input.swipeId = -1;
    releaseJump();
    if (input.swipeDuck) { input.swipeDuck = false; setDuck(false, DUCK_SWIPE); }
  };
  el.box.addEventListener('pointerup', endPointer);
  el.box.addEventListener('pointercancel', endPointer);

  function holdButton(btn, down, up) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
      btn.classList.add('down');
      down();
    });
    const end = () => { btn.classList.remove('down'); up(); };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('lostpointercapture', end);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  holdButton(el.duckFloat, () => setDuck(true, DUCK_BTN), () => setDuck(false, DUCK_BTN));
  holdButton(el.padDuck, () => { Audio.unlock(); setDuck(true, DUCK_BTN); }, () => setDuck(false, DUCK_BTN));
  holdButton(el.padJump, pressJump, releaseJump);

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
  mqReduce.addEventListener && mqReduce.addEventListener('change', (e) => { reduced = e.matches; });

  let resizeQueued = false;
  const onResize = () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; layout(); });
  };
  addEventListener('resize', onResize);
  if (window.ResizeObserver) new ResizeObserver(onResize).observe(el.stage);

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
      get state() { return state; }, get metres() { return metres; }, get arepas() { return arepas; }, get cycle() { return cycle; },
      get speed() { return speed; }, get birds() { return Object.assign({}, BIRD_Y); }, get chiSource() { return SPR && SPR.chiguireRun.source || 'codigo'; }, get size() { return { W, H, S }; }, get mix() { return Object.assign({}, MIX); },
      set god(v) { dbg.god = !!v; }, setCycle(v) { cycle = v; }, addDist(px) { dist += px; },
    };
  }

  // ---------------------------------------------------------------- arranque
  function init() {
    try { record = parseInt(localStorage.getItem(RECORD_KEY) || '0', 10) || 0; } catch (e) { record = 0; }
    if (record > 0) { el.startBest.hidden = false; el.startBestM.textContent = record; }
    if (window.CubePuntos) {
      const hoy = window.CubePuntos.hoy('carrera');
      if (hoy > 0) el.startHoy.textContent = `Hoy llevas ${hoy} de 300.`;
    }
    syncToggles();
    layout();
    if (el.app.classList.contains('is-touch')) document.querySelectorAll('[data-touch]').forEach((k) => { k.textContent = k.dataset.touch; });
    window.CarreraSprites.build().then((sprites) => {
      SPR = sprites;
      ajustaAlturas();
      LAYERS = { far: buildFar(), hills: buildHills(), near: buildNear(), ground: buildGround() };
      GLOW = buildGlow();
      POP25 = window.CarreraSprites.textSprite('+25', '#ffcf00');
      POP100 = window.CarreraSprites.textSprite('+100', '#fff6e8');
      const icon = el.hudIcon.getContext('2d');
      icon.drawImage(SPR.arepa.frames[0], 0, 0);
      seedSky();
      state = 'intro';
      Audio.music(true);
      layout();
      kick();
    });
  }
  init();
})();
