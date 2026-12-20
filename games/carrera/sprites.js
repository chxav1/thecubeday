/*
 * Carrera de arepas · sprites
 * ---------------------------
 * Todo el pixel art está dibujado a mano aquí: cada sprite es una cuadrícula de letras y cada letra es un color
 * de la paleta PAL ('.' = transparente). Al arrancar se pintan en canvas pequeños (1 px = 1 px lógico) y el juego
 * los escala con números enteros, sin suavizado.
 *
 * Chigüi (el protagonista) sale de SpriteKiln: sprites/chiguire.png + sprites/chiguire.json, renderizados desde el
 * modelo sprites/fuente/chiguire.yaml (vista lateral, animaciones idle, run, jump, duck y hit). Si esa hoja no carga,
 * el juego usa el Chigüi dibujado aquí en código, así que nunca se queda sin personaje.
 * Para rehacerlo: en una carpeta de trabajo con `spritekiln init`, copia el yaml, edítalo, `spritekiln render
 * chiguire.yaml` y copia out/chiguire/chiguire.png y chiguire.json a sprites/ (SK_CROP y SK_BOX abajo si cambia el tamaño).
 *
 * Cambiar otros sprites por hojas PNG (por ejemplo hechas con OpenPixel o SpriteKiln):
 *   1. Exporta una hoja en horizontal con todos los fotogramas del mismo tamaño, sin márgenes.
 *   2. Guárdala en games/carrera/sprites/<nombre>.png
 *   3. Añade una línea en PNG_OVERRIDES:  chiguireRun: { src: 'sprites/chiguire-run.png', w: 30, h: 19 },
 *      El nombre tiene que ser uno de los de CarreraSprites.build() (chiguireRun, chiguireJump, empanadas2...).
 *      El número de fotogramas se saca del ancho de la imagen (ancho / w). La versión de noche se genera sola.
 */
(function () {
  'use strict';

  const PNG_OVERRIDES = {
    // empanadas2: { src: '/games/carrera/sprites/empanadas.png', w: 18, h: 10 },
  };

  // Chigüi de SpriteKiln: fotogramas de 64x64 con el suelo en la fila del pivote (60).
  // Se recorta a la zona que usa el personaje; box = caja de choque dentro del recorte [x, y, ancho, alto].
  // Hojas de SpriteKiln: fotogramas de 64x64 con el suelo en la fila del pivote (60). Cada hoja se recorta a la
  // zona que usa el personaje; box = caja de choque dentro del recorte [x, y, ancho, alto]; flip = mirar a la izquierda.
  const SK_SHEETS = [
    {
      png: '/games/carrera/sprites/chiguire.png', json: '/games/carrera/sprites/chiguire.json',
      crop: { x: 10, y: 28, w: 46, h: 33 },
      sets: {
        chiguireRun: { tag: 'run_e', box: [8, 11, 28, 20] },
        chiguireJump: { tag: 'jump_e', box: [8, 11, 28, 20] },
        chiguireDuck: { tag: 'duck_e', box: [6, 19, 34, 12] },
        chiguireHit: { tag: 'hit_e', box: [8, 11, 28, 20] },
        chiguireIdle: { tag: 'idle_e', box: [8, 11, 28, 20] },
      },
    },
    {
      png: '/games/carrera/sprites/iguana.png', json: '/games/carrera/sprites/iguana.json',
      crop: { x: 2, y: 43, w: 56, h: 20 }, flip: true, night: true,
      sets: {
        iguana: { tag: 'walk_e', box: [3, 8, 36, 10] },
        iguanaAplastada: { tag: 'aplastada_e', box: [3, 12, 36, 6] },
      },
    },
  ];

  // ---------------------------------------------------------------- paleta
  const PAL = {
    o: '#2a1a14', // contorno cacao
    b: '#a8703f', l: '#c9925a', h: '#e3b27a', d: '#7a4b2a', n: '#4e3020', k: '#140c08', // chigüire
    w: '#fff6e8', p: '#f29a8a',
    y: '#ffcf00', Y: '#d39a00', u: '#2b5bd1', U: '#1b3a8c', r: '#e21b1b', R: '#9e1016', // tricolor
    G: '#3f8f5a', g: '#6cc27a', q: '#225c3a', f: '#ff5d8f', F: '#ffd23f', // cardón
    e: '#e8a33d', E: '#b4691d', c: '#f8d27c', // empanada
    m: '#94602f', M: '#5e3a1a', v: '#bf8648', t: '#f4c457', T: '#c98a2a', // caja de tequeños
    s: '#3a3a44', S: '#202028', i: '#74748a', x: '#a39e9a', X: '#6f6a66', // budare y piedras
    j: '#ff8a00', J: '#ffe066', // fuego
    a: '#fbe6bd', A: '#ecca8e', z: '#c88f4c', Z: '#9c6633', // arepa
    B: '#1d1a20', K: '#45434e', H: '#c8aaa2', P: '#e6d6cc', // zamuro
    C: '#e94f37', D: '#a8321f', L: '#2b3a5a', Q: '#c98a5a', N: '#3b2a24', O: '#8fd0f0', // tráfico y gente
  };

  // ---------------------------------------------------------------- utilidades de cuadrícula
  function grid(rows, w) {
    const width = w || rows.reduce((m, r) => Math.max(m, r.length), 0);
    return rows.map((r) => (r.length < width ? r + '.'.repeat(width - r.length) : r.slice(0, width)));
  }
  function blank(w, h) { return Array.from({ length: h }, () => '.'.repeat(w)); }
  // pinta "src" encima de "dst" en (x, y); el '.' no tapa
  function stamp(dst, src, x, y) {
    const out = dst.slice();
    src.forEach((row, j) => {
      const yy = y + j;
      if (yy < 0 || yy >= out.length) return;
      const line = out[yy].split('');
      for (let i = 0; i < row.length; i++) {
        const xx = x + i;
        if (row[i] !== '.' && xx >= 0 && xx < line.length) line[xx] = row[i];
      }
      out[yy] = line.join('');
    });
    return out;
  }
  function compose(w, h, layers) {
    let g = blank(w, h);
    layers.forEach(([src, x, y]) => { g = stamp(g, src, x, y); });
    return g;
  }
  function swap(rows, map) {
    return rows.map((r) => r.replace(/./g, (ch) => (map[ch] !== undefined ? map[ch] : ch)));
  }
  function mirror(rows) { return rows.map((r) => r.split('').reverse().join('')); }

  const hexCache = {};
  function hex(c) {
    if (hexCache[c]) return hexCache[c];
    const n = parseInt(c.slice(1), 16);
    return (hexCache[c] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  }
  function raster(rows, pal) {
    const P = pal || PAL;
    const h = rows.length, w = rows[0].length;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const cx = cv.getContext('2d');
    const img = cx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        if (ch === '.' || !P[ch]) continue;
        const [r, g, b] = hex(P[ch]);
        const k = (y * w + x) * 4;
        img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
      }
    }
    cx.putImageData(img, 0, 0);
    return cv;
  }
  // versión "de noche" de un canvas: más oscuro y azulado, sin tocar la transparencia
  function tint(src, mr, mg, mb, add) {
    const cv = document.createElement('canvas');
    cv.width = src.width; cv.height = src.height;
    const cx = cv.getContext('2d');
    cx.drawImage(src, 0, 0);
    const img = cx.getImageData(0, 0, cv.width, cv.height);
    const d = img.data, a = add || [0, 0, 0];
    for (let k = 0; k < d.length; k += 4) {
      if (!d[k + 3]) continue;
      d[k] = Math.min(255, d[k] * mr + a[0]);
      d[k + 1] = Math.min(255, d[k + 1] * mg + a[1]);
      d[k + 2] = Math.min(255, d[k + 2] * mb + a[2]);
    }
    cx.putImageData(img, 0, 0);
    return cv;
  }
  // estrecha una cuadrícula en horizontal (para que la arepa "gire" como una moneda)
  function squash(rows, newW) {
    const w = rows[0].length;
    const off = Math.floor((w - newW) / 2);
    return rows.map((r) => {
      let s = '.'.repeat(off);
      for (let i = 0; i < newW; i++) s += r[Math.min(w - 1, Math.floor(((i + 0.5) * w) / newW))];
      return s + '.'.repeat(w - newW - off);
    });
  }

  // ---------------------------------------------------------------- Chigüi, el chigüire de la casa
  // mira a la derecha · cuerpo 30x16, las patas se añaden debajo
  const CHI_BODY = grid([
    '...................oo.........',
    '..................opdo........',
    '................ooobbbooooooo.',
    '...............oyyyyyyyyyyyyyo',
    '..............ouuuuuuuuuuuuuuo',
    '.......ooooooorrrrrrrrrrrrrrro',
    '.....oohhhhhhhbbbbbbbbbkbbbbbo',
    '....ohlllllllbbbbbbbbbbkbbbbno',
    '...ohllbbbbbbbbbbbbbbbbbbbbbbo',
    '...olbbbbbbbbbbbbbbbbdbbbppbbo',
    '..olbbbbbbbbbbbbbbbbbbddddddo.',
    '..obbbbbbbbbbbbbbbbbbbbbooo...',
    '..obbbbbbbbbbbbbbbbbbbbdo.....',
    '..odbbbbbbbbbbbbbbbbbbddo.....',
    '...oddbbbllllllllbbbdddo......',
    '....ooooooooooooooooooo.......',
  ], 30);
  // cintas de la bandana, ondeando (dos fotogramas) · se ponen en (5, 1)
  const TAIL_A = grid([
    'yy.......',
    '.yyy.....',
    'r...yyyyy',
    '.rrr.....',
    '....rrrrr',
  ], 9);
  const TAIL_B = grid([
    '.........',
    'yyy......',
    '...yyyyyy',
    'rr.......',
    '..rrrrrrr',
  ], 9);
  const TAIL_DROOP = grid([
    '.........',
    '.........',
    '......yyy',
    '....yy...',
    '...r.rrr.',
    '..r......',
  ], 9);
  // patas (cerca = 'd', lejos = 'n')
  const leg = (rows, fill) => swap(grid(rows), { d: fill });
  const L_DOWN = ['odo', 'odo', 'odo', 'odo', 'ooo'];
  const L_FWD = ['odo.', 'odo.', '.odo', '.odo', '.ooo'];
  const L_BACK = ['.odo', '.odo', 'odo.', 'odo.', 'ooo.'];
  const L_TUCK = ['odo', 'odo', 'ooo'];
  const L_REACH = ['odo..', '.odo.', '..odo', '..ooo'];
  const L_PUSH = ['..odo', '.odo.', 'odo..', 'oo...'];

  function chiFrame(body, tail, legs, dy, extra) {
    const layers = [];
    legs.filter((l) => l.far).forEach((l) => layers.push([leg(l.shape, 'n'), l.x, 14 + (l.y || 0)]));
    layers.push([body, 0, dy]);
    if (tail) layers.push([tail, 5, 1 + dy]);
    legs.filter((l) => !l.far).forEach((l) => layers.push([leg(l.shape, 'd'), l.x, 14 + (l.y || 0)]));
    (extra || []).forEach((e) => layers.push([e[0], e[1], e[2] + dy]));
    return compose(30, 19, layers);
  }
  const P = (shape, x, far, y) => ({ shape, x, far, y });
  const CHI_RUN = [
    chiFrame(CHI_BODY, TAIL_A, [P(L_BACK, 8, true), P(L_FWD, 20, true), P(L_FWD, 4), P(L_BACK, 16)], 0),
    chiFrame(CHI_BODY, TAIL_B, [P(L_DOWN, 8, true, -1), P(L_DOWN, 20, true, -1), P(L_DOWN, 5, false, -1), P(L_DOWN, 17, false, -1)], -1),
    chiFrame(CHI_BODY, TAIL_A, [P(L_FWD, 7, true), P(L_BACK, 19, true), P(L_BACK, 4), P(L_FWD, 17)], 0),
    chiFrame(CHI_BODY, TAIL_B, [P(L_TUCK, 8, true, -1), P(L_TUCK, 20, true, -1), P(L_TUCK, 5, false, -1), P(L_TUCK, 17, false, -1)], -1),
  ];
  const CHI_JUMP = [
    chiFrame(CHI_BODY, TAIL_B, [P(L_PUSH, 6, true, -1), P(L_REACH, 19, true, -1), P(L_PUSH, 3, false, -1), P(L_REACH, 17, false, -1)], 0),
    chiFrame(CHI_BODY, TAIL_A, [P(L_DOWN, 8, true), P(L_DOWN, 20, true), P(L_DOWN, 5), P(L_DOWN, 17)], 0),
  ];
  const EYE_X = grid(['k.k', '.k.', 'k.k']);
  const MOUTH_O = grid(['oo', 'po']);
  const CHI_HIT = [
    chiFrame(CHI_BODY, TAIL_DROOP, [P(L_REACH, 18, true, -1), P(L_PUSH, 4, true, -1), P(L_REACH, 16, false, -1), P(L_PUSH, 2, false, -1)], 0,
      [[EYE_X, 22, 6], [MOUTH_O, 26, 10]]),
  ];
  const EYE_SHUT = grid(['d', 'o']);
  const CHI_BLINK = chiFrame(CHI_BODY, TAIL_A, [P(L_DOWN, 8, true), P(L_DOWN, 20, true), P(L_DOWN, 5), P(L_DOWN, 17)], 0, [[EYE_SHUT, 23, 6]]);
  const CHI_IDLE = CHI_JUMP[1];

  // agachado: más bajo y alargado (32x11)
  const CHI_DUCK_BODY = grid([
    '................................',
    '.........ooooooooooooooooooo....',
    '.......oohhhhhhhhoyyyyyyyyyyyo..',
    '......ohlllllllllouuuuuuuuuuuuo.',
    '.....ohllbbbbbbbbbrrrrrrrrrrrrro',
    '....olbbbbbbbbbbbbbbbbbbbbbkbbno',
    '....obbbbbbbbbbbbbbbbbbbbbbkbbbo',
    '....odbbbllllllllllbbbbbbbbbpddo',
    '.....odddddddddddddddddddooooo..',
    '......oooooooooooooooooooo......',
  ], 32);
  const DUCK_TAIL_A = grid(['yyy....', '...yyy.', 'rrr....', '...rrrr'], 7);
  const DUCK_TAIL_B = grid(['.......', 'yyyyy..', '.....y.', 'rrrrrrr'], 7);
  const L_STUB = ['odo', 'ooo'];
  const L_STUB_F = ['.odo', '.ooo'];
  const L_STUB_B = ['odo.', 'oo..'];
  function duckFrame(tail, legs) {
    const layers = [];
    legs.filter((l) => l.far).forEach((l) => layers.push([leg(l.shape, 'n'), l.x, 9]));
    layers.push([CHI_DUCK_BODY, 0, 0]);
    layers.push([tail, 2, 0]);
    legs.filter((l) => !l.far).forEach((l) => layers.push([leg(l.shape, 'd'), l.x, 9]));
    return compose(32, 11, layers);
  }
  const CHI_DUCK = [
    duckFrame(DUCK_TAIL_A, [P(L_STUB_B, 9, true), P(L_STUB_F, 22, true), P(L_STUB_F, 5), P(L_STUB_B, 19)]),
    duckFrame(DUCK_TAIL_B, [P(L_STUB_F, 8, true), P(L_STUB_B, 21, true), P(L_STUB_B, 6), P(L_STUB_F, 19)]),
  ];

  // ---------------------------------------------------------------- obstáculos
  const EMPANADA = grid([
    '...oooooo...',
    '.ooEcEcEcoo.',
    'oEccccceeeEo',
    'oceeeeeeeeEo',
    'oEeeeeeeeEEo',
    '.ooooooooooo',
  ], 12);
  const EMP2 = compose(18, 10, [[EMPANADA, 0, 4], [EMPANADA, 6, 4], [mirror(EMPANADA), 3, 0]]);
  const EMP4 = compose(18, 18, [
    [EMPANADA, 0, 12], [EMPANADA, 6, 12], [mirror(EMPANADA), 3, 8], [EMPANADA, 4, 4], [mirror(EMPANADA), 2, 0],
  ]);

  const TEQUE_CRATE = grid([
    '...oo.....oo.....',
    '..otTo...otTo..o.',
    '..otTo.ooTo...oto',
    '..otToottTo..otTo',
    'ooooooooooooooooo',
    'oMvvvvvvvvvvvvvMo',
    'oMmmmmmmmmmmmmmMo',
    'oMMMMMMMMMMMMMMMo',
    'oMwwwwwwwwwwwwwMo',
    'oMwrrwrwrrwrrwwMo',
    'oMwwwwwwwwwwwwwMo',
    'oMvvvvvvvvvvvvvMo',
    'oMmmmmmmmmmmmmmMo',
    'oMMMMMMMMMMMMMMMo',
    'ooooooooooooooooo',
  ], 17);
  const TEQUE_2 = compose(30, 15, [[TEQUE_CRATE, 0, 0], [TEQUE_CRATE, 13, 0]]);

  const BUDARE_BASE = grid([
    '.......ooooooo..........',
    '......oaAzAAAAo.........',
    'oooooooooooooooooooooooo',
    'oiiiiiiiiiiiiiiiiiiiiiio',
    '.ossssssssssssssssssssS.',
    '..oSSSSSSSSSSSSSSSSSSo..',
    '...ooo............ooo...',
    '..oxxXo..........oxxXo..',
    '.oxxxXXo........oxxxXXo.',
    'ooooooooooooooooooooooo.',
  ], 24);
  const FIRE_A = grid(['..J...', '.jJj..', 'jjJjj.', '.jjjjj'], 6);
  const FIRE_B = grid(['...J..', '..jJj.', '.jjJjj', 'jjjjj.'], 6);
  const BUDARE = [compose(24, 10, [[BUDARE_BASE, 0, 0], [FIRE_A, 9, 5]]), compose(24, 10, [[BUDARE_BASE, 0, 0], [FIRE_B, 9, 5]])];

  // sacos de harina de maíz (obstáculo alto)
  const SACO = grid([
    '....oo..oo....',
    '.....oaao.....',
    '.....orro.....',
    '....oaAAAo....',
    '..ooaAAAAAoo..',
    '.oaAAAAgAAAAo.',
    'oaAAAAgyyAAAzo',
    'oaAAAgyyyAAAzo',
    'oaAAAAyyAAAAzo',
    'oAAzAAAAAAzAzo',
    'oAAAAAzAAAAzZo',
    '.oooooooooooo.',
  ], 14);
  const SACOS2 = compose(16, 20, [[SACO, 0, 8], [mirror(SACO), 2, 0]]);
  const SACOS3 = compose(17, 28, [[SACO, 0, 16], [mirror(SACO), 2, 8], [SACO, 1, 0]]);

  const BIRD_UP = grid([
    '............oo......',
    '...........oKKo.....',
    '..........oKBBKo....',
    '.........oKBBBBo....',
    '..ooo...oKBBBBo.....',
    '.oHHPo.oBBBBBoooo...',
    'oxHkoooBBBBBBBBBBoo.',
    '.ooooBBBBBBBBBBBBBBo',
    '.....ooooooooooooBBo',
    '.................oo.',
    '....................',
    '....................',
  ], 20);
  const BIRD_MID = grid([
    '....................',
    '....................',
    '....................',
    '.........oooooooo...',
    '..ooo...oKKKBBBBBo..',
    '.oHHPo.oBBBBBBBoo...',
    'oxHkoooBBBBBBBBBBoo.',
    '.ooooBBBBBBBBBBBBBBo',
    '.....ooooooooooooBBo',
    '.................oo.',
    '....................',
    '....................',
  ], 20);
  const BIRD_DOWN = grid([
    '....................',
    '....................',
    '....................',
    '....................',
    '..ooo...............',
    '.oHHPoooooooooo.....',
    'oxHkoBBBBBBBBBBBoo..',
    '.ooooBBBBBBBBBBBBBBo',
    '.....oBBBBBBBoooooBo',
    '.....oKBBBBBo....oo.',
    '......oKKBBo........',
    '.......oKKo.........',
  ], 20);
  const BIRD = [BIRD_UP, BIRD_MID, BIRD_DOWN, BIRD_MID];
  // guacamaya: mismo cuerpo, plumas rojas, ala azul y amarilla, cara blanca
  const MACAW_MAP = { B: 'r', K: 'u', H: 'w', P: 'w', x: 'o' };
  const MACAW_TAIL = grid(['.....', '.....', '.....', '.....', '.....', '.....', '.....', 'yyy..', 'uuuuu', '.rrrr'], 5);
  const MACAW = BIRD.map((f) => compose(24, 12, [[swap(f, MACAW_MAP), 0, 0], [MACAW_TAIL, 19, 0]]));
  MACAW[0] = stamp(MACAW[0], ['y'], 11, 3);
  MACAW[1] = stamp(MACAW[1], ['yy'], 10, 4);
  MACAW[3] = stamp(MACAW[3], ['yy'], 10, 4);
  MACAW[2] = stamp(MACAW[2], ['y'], 8, 9);

  // ---------------------------------------------------------------- arepas
  const AREPA = grid([
    '...oooooo...',
    '.ooaaaaaaoo.',
    '.oaazaaAAAo.',
    'oaaaaAAAzAAo',
    'oaAAAAzAAAAo',
    'oazAAAAAAzAo',
    'oaAAAzAAAAZo',
    'oAAAAAAAzAZo',
    '.oAzAAAAAZo.',
    '.ooAAAZZZoo.',
    '...oooooo...',
  ], 12);
  const AREPA_EDGE = grid(['....oo......', '...ozzo.....', '...ozzo.....', '...ozZo.....', '...ozZo.....', '...ozZo.....', '...ozZo.....', '...ozZo.....', '...ozZo.....', '...oZZo.....', '....oo......'], 12);
  const AREPA_SPIN = [AREPA, squash(AREPA, 9), squash(AREPA, 5), AREPA_EDGE.map((r) => '..' + r.slice(0, 10)), squash(AREPA, 5), squash(AREPA, 9)];
  const GOLD_MAP = { a: 'J', A: 'y', z: 'Y', Z: 'Y', o: 'n' };
  const AREPA_GOLD_SPIN = AREPA_SPIN.map((f) => swap(f, GOLD_MAP));

  // ---------------------------------------------------------------- decorado
  const SUN = grid([
    '....oooo....',
    '..ooJJJJoo..',
    '.oJJwwJJJJo.',
    '.oJwJJJJJJo.',
    'oJJJJJJJJJyo',
    'oJJJJJJJJJyo',
    'oJJJJJJJJyyo',
    'oJJJJJJJyyyo',
    '.oJJJJJyyyo.',
    '.oyyyyyyyyo.',
    '..ooyyyyoo..',
    '....oooo....',
  ].map((r) => r.replace(/o/g, 'F')), 12);
  const MOON = grid([
    '....wwww....',
    '..wwPPww....',
    '.wwPww......',
    '.wPww.......',
    'wwww........',
    'wPww........',
    'wwPw........',
    'wwww........',
    '.wwPw.......',
    '.wwwwww.....',
    '..wwwPwwww..',
    '....wwww....',
  ], 12);
  const CLOUD_A = grid([
    '.........wwww...........',
    '......wwwwwwwww.........',
    '....wwwwwwwwwwwww.www...',
    '..wwwwwwwwwwwwwwwwwwwww.',
    'wwwwwwwwwwwwwwwwwwwwwwww',
    '.PPPPPPPPPPPPPPPPPPPPPP.',
  ], 24);
  const CLOUD_B = grid([
    '.....www.......',
    '...wwwwwww.ww..',
    '.wwwwwwwwwwwww.',
    'wwwwwwwwwwwwwww',
    '.PPPPPPPPPPPPP.',
  ], 15);

  const PALM_TOP = grid([
    '...........ggg............',
    '.......gggggGGGgg.........',
    '....ggGGGGGGGGGGGGgg......',
    '..gGGGGqqqGGGGqqGGGGGg....',
    '.gGGqq...gGGGGG...qqGGGg..',
    'gGq.....gGqMMqGg.....qGGg.',
    'Gq.....gGq.MMMoqGg.....qGg',
    'q.....gGq..oMM..qGg.....qG',
    '......Gq....mM...qG......q',
    '.....Gq.....mM....q.......',
    '.....q......mM............',
  ], 26);
  const PALM = (function () {
    let g = compose(26, 36, [[PALM_TOP, 0, 0]]);
    for (let y = 11; y < 36; y++) {
      const t = (y - 11) / 25;
      const x = 12 - Math.round(t * t * 5);
      g = stamp(g, [(y % 3 === 0) ? 'MMM' : 'vmM'], x, y);
    }
    return g;
  })();
  const LAMP = grid([
    '.ooooooo.',
    'oSSSSSSSo',
    '.oxxxxxo.',
    '..ooooo..',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '....S....',
    '...SSS...',
    '..SSSSS..',
  ], 9);
  const LAMP_ON = stamp(LAMP, ['JJJJJ'], 2, 2);

  // ---------------------------------------------------------------- monedas, coco, potenciadores
  // moneda grande (13 px) con brillo arriba a la izquierda y una estrella grabada, para que se vea bien
  const COIN = grid(circleGrid(13, (d, x, y) => {
    if (d > 6.4) return '';
    if (d > 5.4) return 'o';
    if (d > 4.5) return x + y > 13 ? 'Y' : 'y';
    if ((x === 6 && y >= 3 && y <= 9) || (y === 6 && x >= 3 && x <= 9) || (Math.abs(x - 6) === 1 && Math.abs(y - 6) === 1)) return 'Y';
    if (x + y < 9 && d > 2.5) return 'w';
    return 'J';
  }), 13);
  const COIN_EDGE = grid(['....ooo......', ...Array(11).fill('....oYo......'), '....ooo......'], 13);
  const COIN_SPIN = [COIN, squash(COIN, 10), squash(COIN, 6), COIN_EDGE, squash(COIN, 6), squash(COIN, 10)];

  function circleGrid(n, fn) {
    const c = (n - 1) / 2, rows = [];
    for (let y = 0; y < n; y++) {
      let r = '';
      for (let x = 0; x < n; x++) r += fn(Math.hypot(x - c, y - c), x, y, c) || '.';
      rows.push(r);
    }
    return rows;
  }
  // coco rodando: los tres "ojos" giran
  const COCO = [0, 1, 2, 3].map((k) => {
    let g = circleGrid(11, (d, x, y) => (d > 5.3 ? '' : d > 4.4 ? 'o' : (x + y < 8 ? 'v' : x + y > 13 ? 'M' : 'm')));
    const a0 = (k * Math.PI) / 2;
    for (let i = 0; i < 3; i++) {
      const a = a0 + i * 0.75;
      g = stamp(g, ['N'], Math.round(5 + Math.cos(a) * 2.3), Math.round(5 + Math.sin(a) * 2.3));
    }
    return g;
  });

  const BUBBLE = circleGrid(15, (d) => (d > 7.2 ? '' : d > 6.3 ? 'o' : d > 5.3 ? 'w' : ''));
  const ICONS = {
    iman: ['XX...XX', 'rr...rr', 'rr...rr', 'rr...rr', 'rrr.rrr', '.rrrrr.', '..rrr..'],
    escudo: ['uuuuuuu', 'uuuwuuu', 'uuwwwuu', 'uuuwuuu', '.uuuuu.', '..uuu..', '...u...'],
    doble: ['.......', 'y.y.yyy', 'y.y...y', '.y..yyy', 'y.y.y..', 'y.y.yyy', '.......'],
    turbo: ['...J...', '..JJJ..', 'JJJJJJJ', '.JJJJJ.', '..JJJ..', '.JJ.JJ.', 'JJ...JJ'],
  };
  const POWER = {};
  Object.keys(ICONS).forEach((k) => { POWER[k] = [compose(15, 15, [[BUBBLE, 0, 0], [grid(ICONS[k]), 4, 4]])]; });
  const ICON_SMALL = {};
  Object.keys(ICONS).forEach((k) => { ICON_SMALL[k] = grid(ICONS[k]); });

  // ---------------------------------------------------------------- vida del barrio
  // papagayo (cometa) de cuatro colores con su cruz de varillas
  function kite(cols) {
    const rows = [];
    for (let y = 0; y < 11; y++) {
      const hw = y <= 4 ? y : Math.round((10 - y) * 0.66);
      let r = '';
      for (let x = 0; x < 9; x++) {
        const dx = x - 4;
        if (Math.abs(dx) > hw) { r += '.'; continue; }
        if (x === 4 || y === 4) { r += 'o'; continue; }
        r += cols[(dx < 0 ? 0 : 1) + (y < 4 ? 0 : 2)];
      }
      rows.push(r);
    }
    return rows;
  }
  const KITES = [kite('yuur'), kite('rwwr'), kite('fFFf'), kite('uyyu')];

  const CAR = grid([
    '....ooooooo.....',
    '...oCOOoCOOo....',
    '..oCCOOoCOOOo...',
    '.oCCCCCCCCCCCooo',
    'oCCCCCCCCCCCCCJo',
    'oDDDDDDDDDDDDDDo',
    'ooooSSoooooSSooo',
    '...oSSo...oSSo..',
    '....oo.....oo...',
  ], 16);
  const BUS = grid([
    '..oooooooooooooooooooooo..',
    '.oCCCCCCCCCCCCCCCCCCCCCCo.',
    'oCOOoOOoOOoOOoOOoOOoCOOCCo',
    'oCOOoOOoOOoOOoOOoOOoCOOCCo',
    'oCCCCCCCCCCCCCCCCCCCCCCCCo',
    'oyyyyyyyyyyyyyyyyyyyyyyyJo',
    'oCCCCCCCCCCCCCCCCCCCCCCCCo',
    'orrrrrrrrrrrrrrrrrrrrrrrro',
    'oDDDDDDDDDDDDDDDDDDDDDDDDo',
    'oooooSSSoooooooooooSSSoooo',
    '....oSSSo.........oSSSo...',
    '.....ooo...........ooo....',
  ], 26);
  const CAR_COLS = [['#e94f37', '#a8321f'], ['#2b5bd1', '#1b3a8c'], ['#f3c454', '#c08f1f'], ['#fbeee0', '#c9b9a5'], ['#3faf8a', '#2a7a60']];
  const BUS_COLS = [['#ff9500', '#b86a00'], ['#e94f37', '#a8321f'], ['#72c7c0', '#3f8f88']];

  const PERSON = [
    grid(['.NN.', '.QQ.', 'CCCC', 'CCCC', '.CC.', '.LL.', 'L..L']),
    grid(['.NN.', '.QQ.', 'CCCC', 'CCCC', '.CC.', '.LL.', '.LL.']),
  ];
  const SHIRTS = ['#ffcf00', '#e21b1b', '#2b5bd1', '#fbeee0', '#3faf8a', '#ff9500'];

  const CARRITO = grid([
    '....ooooooooo.....',
    '..ooyyyuuurrroo...',
    '.oyyyyuuuuurrrro..',
    'oyyyyyuuuuurrrrro.',
    'ooooooooooooooooo.',
    '........o.........',
    '........o.........',
    '........o...NN....',
    '........o...QQ....',
    '........o..CCCC...',
    '..ooooooooo.CCCC..',
    '..owwwwwwwoCCCC...',
    '..owrfrwJwo.CC....',
    '..owwwwwwwo.LL....',
    '..ommmmmmmo.LL....',
    '..ooooooooo.L.L...',
    '...oSo..oSo.......',
    '....o....o........',
  ], 18);
  // bandera de Venezuela ondeando (3 fotogramas)
  const FLAG = [0, 1, 2].map((k) => {
    const base = ['yyyyyyyyyy', 'yyyyyyyyyy', 'uuuwuwuwuu', 'uuuuuuuuuu', 'rrrrrrrrrr', 'rrrrrrrrrr'];
    const rows = blank(10, 8);
    const out = rows.map((r) => r.split(''));
    for (let x = 0; x < 10; x++) {
      const off = Math.round(Math.sin(x * 0.75 - k * 2.1) * 0.9 * (x / 9)) + 1;
      for (let y = 0; y < 6; y++) out[y + off][x] = base[y][x];
    }
    return out.map((r) => r.join(''));
  });

  const IGUANA_CODE = (function () {
    const body = [
      '.......ooooo..........',
      '....oooFoFoFoo........',
      '.ooggggggggggoooooo...',
      'ogwgGggggggggggGGGGoooo',
      '.ooGGGGGGGGGGGGooooo..',
    ];
    const legsA = ['...oGo....oGo..........', '...oo......oo..........'];
    const legsB = ['....oGo..oGo...........', '....oo...oo............'];
    return [compose(23, 7, [[grid(body, 23), 0, 0], [grid(legsA, 23), 0, 5]]), compose(23, 7, [[grid(body, 23), 0, 0], [grid(legsB, 23), 0, 5]]),
      compose(23, 7, [[grid(['.ooooooooooooooooooo...', 'ogwgGgggggggggggGGGGooo', '.oooooooooooooooooooo..'], 23), 0, 4]])];
  })();
  const SPARK = [grid(['..w..', '..w..', 'ww.ww', '..w..', '..w..']), grid(['.....', '..w..', '.w.w.', '..w..', '.....'])];
  const SPARK_GOLD = SPARK.map((f) => swap(f, { w: 'J' }));
  const DUST = grid(['.ww.', 'wwww', '.ww.']);

  // pixel font 3x5 para los "+25" que salen al coger arepas
  const FONT = {
    0: ['www', 'w.w', 'w.w', 'w.w', 'www'], 1: ['.w.', 'ww.', '.w.', '.w.', 'www'], 2: ['www', '..w', 'www', 'w..', 'www'],
    3: ['www', '..w', '.ww', '..w', 'www'], 4: ['w.w', 'w.w', 'www', '..w', '..w'], 5: ['www', 'w..', 'www', '..w', 'www'],
    6: ['www', 'w..', 'www', 'w.w', 'www'], 7: ['www', '..w', '.w.', '.w.', '.w.'], 8: ['www', 'w.w', 'www', 'w.w', 'www'],
    9: ['www', 'w.w', 'www', '..w', 'www'], '+': ['...', '.w.', 'www', '.w.', '...'], m: ['...', '...', 'w.w', 'www', 'w.w'],
    x: ['...', 'w.w', '.w.', 'w.w', '...'], '!': ['.w.', '.w.', '.w.', '...', '.w.'],
  };
  // texto con borde: el carácter en el color pedido y un contorno cacao de 1 px
  function textSprite(str, color) {
    const w = str.length * 4 + 1, h = 7;
    let g = blank(w, h);
    for (let i = 0; i < str.length; i++) {
      const ch = FONT[str[i]];
      if (!ch) continue;
      const outline = ch.map((r) => r.replace(/w/g, 'o'));
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) g = stamp(g, outline, 1 + i * 4 + dx, 1 + dy);
    }
    for (let i = 0; i < str.length; i++) if (FONT[str[i]]) g = stamp(g, FONT[str[i]].map((r) => r.replace(/w/g, 'C')), 1 + i * 4, 1);
    return raster(g, Object.assign({}, PAL, { C: color }));
  }

  // ---------------------------------------------------------------- construcción
  const NIGHT = (cv) => tint(cv, 0.42, 0.48, 0.78, [6, 8, 26]);

  function frames(list, opts) {
    const f = list.map((g) => raster(g));
    const set = { frames: f, w: f[0].width, h: f[0].height };
    if (opts && opts.night) set.night = f.map(NIGHT);
    if (opts && opts.dim) set.dim = f.map((c) => tint(c, 0.7, 0.72, 0.9, [4, 4, 18]));
    return set;
  }

  function loadOverrides() {
    const names = Object.keys(PNG_OVERRIDES);
    return Promise.all(names.map((name) => new Promise((resolve) => {
      const o = PNG_OVERRIDES[name];
      const im = new Image();
      im.onload = () => {
        const n = Math.max(1, Math.floor(im.width / o.w));
        const list = [];
        for (let i = 0; i < n; i++) {
          const cv = document.createElement('canvas');
          cv.width = o.w; cv.height = o.h;
          cv.getContext('2d').drawImage(im, i * o.w, 0, o.w, o.h, 0, 0, o.w, o.h);
          list.push(cv);
        }
        resolve([name, list]);
      };
      im.onerror = () => resolve([name, null]);
      im.src = o.src;
    })));
  }

  const DIM = (c) => tint(c, 0.7, 0.72, 0.9, [4, 4, 18]);

  function loadSheet(sheet) {
    const img = new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('png ' + sheet.png));
      im.src = sheet.png;
    });
    const data = fetch(sheet.json, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('json'); return r.json(); });
    return Promise.all([img, data]).then(([im, j]) => {
      const C = sheet.crop;
      const pivotY = Math.round((j.spritekiln && j.spritekiln.pivot && j.spritekiln.pivot.y) || 60);
      const pad = C.y + C.h - pivotY; // filas del recorte por debajo de la línea del suelo
      const out = {};
      Object.keys(sheet.sets).forEach((name) => {
        const def = sheet.sets[name];
        const tag = (j.meta.frameTags || []).find((t) => t.name === def.tag);
        if (!tag) throw new Error('tag ' + def.tag);
        const keys = Object.keys(j.frames).slice(tag.from, tag.to + 1);
        const list = keys.map((k) => {
          const f = j.frames[k].frame;
          const cv = document.createElement('canvas');
          cv.width = C.w; cv.height = C.h;
          const cx = cv.getContext('2d');
          if (sheet.flip) { cx.translate(C.w, 0); cx.scale(-1, 1); }
          cx.drawImage(im, f.x + C.x, f.y + C.y, C.w, C.h, 0, 0, C.w, C.h);
          return cv;
        });
        out[name] = { frames: list, w: C.w, h: C.h, pad, box: def.box, dim: list.map(DIM), source: 'spritekiln' };
        if (sheet.night) out[name].night = list.map(NIGHT);
      });
      return out;
    });
  }

  // coche o autobús en un color: hacia la derecha (frames[0]) y hacia la izquierda (frames[1])
  function carSet(g, c, d) {
    const pal = Object.assign({}, PAL, { C: c, D: d });
    const f = [raster(g, pal), raster(mirror(g), pal)];
    return { frames: f, w: f[0].width, h: f[0].height, night: f.map(NIGHT) };
  }

  function build() {
    const S = {
      chiguireRun: Object.assign(frames(CHI_RUN, { dim: true }), { box: [5, 5, 22, 13], pad: 0 }),
      chiguireJump: Object.assign(frames(CHI_JUMP, { dim: true }), { box: [5, 5, 22, 13], pad: 0 }),
      chiguireDuck: Object.assign(frames(CHI_DUCK, { dim: true }), { box: [5, 2, 25, 8], pad: 0 }),
      chiguireHit: Object.assign(frames(CHI_HIT, { dim: true }), { box: [5, 5, 22, 13], pad: 0 }),
      chiguireBlink: frames([CHI_BLINK], { dim: true }),
      chiguireIdle: frames([CHI_IDLE], { dim: true }),
      iguana: frames([IGUANA_CODE[0], IGUANA_CODE[1]], { night: true }),
      iguanaAplastada: frames([IGUANA_CODE[2]], { night: true }),
      empanadas2: frames([EMP2], { night: true }),
      empanadas4: frames([EMP4], { night: true }),
      tequenos: frames([TEQUE_CRATE], { night: true }),
      tequenos2: frames([TEQUE_2], { night: true }),
      budare: frames(BUDARE, { night: true }),
      sacos2: frames([SACOS2], { night: true }),
      sacos3: frames([SACOS3], { night: true }),
      zamuro: frames(BIRD, { night: true }),
      guacamaya: frames(MACAW, { night: true }),
      arepa: frames(AREPA_SPIN),
      arepaGold: frames(AREPA_GOLD_SPIN),
      sun: frames([SUN]),
      moon: frames([MOON]),
      cloudA: frames([CLOUD_A], { night: true }),
      cloudB: frames([CLOUD_B], { night: true }),
      palm: frames([PALM], { night: true }),
      lamp: frames([LAMP, LAMP_ON], { night: true }),
      coin: frames(COIN_SPIN),
      coco: frames(COCO, { night: true }),
      powerIman: frames(POWER.iman), powerEscudo: frames(POWER.escudo), powerDoble: frames(POWER.doble), powerTurbo: frames(POWER.turbo),
      iconIman: frames([ICON_SMALL.iman]), iconEscudo: frames([ICON_SMALL.escudo]), iconDoble: frames([ICON_SMALL.doble]), iconTurbo: frames([ICON_SMALL.turbo]),
      kites: KITES.map((k) => frames([k], { night: true })),
      cars: CAR_COLS.map(([c, d]) => carSet(CAR, c, d)),
      buses: BUS_COLS.map(([c, d]) => carSet(BUS, c, d)),
      people: SHIRTS.map((c) => { const f = PERSON.map((g) => raster(g, Object.assign({}, PAL, { C: c }))); return { frames: f, w: f[0].width, h: f[0].height, night: f.map(NIGHT) }; }),
      carrito: frames([CARRITO], { night: true }),
      flag: frames(FLAG, { night: true }),
      spark: frames(SPARK),
      sparkGold: frames(SPARK_GOLD),
      dust: frames([DUST]),
    };
    const sk = Promise.all(SK_SHEETS.map((sh) => loadSheet(sh).then((sets) => {
      Object.assign(S, sets);
      if (sets.chiguireRun) S.chiguireBlink = sets.chiguireRun;
    }).catch((e) => {
      console.info('Carrera de arepas: hoja de SpriteKiln no disponible, uso la dibujada en código', e && e.message);
    })));
    return Promise.all([loadOverrides(), sk]).then(([res]) => {
      res.forEach(([name, list]) => {
        if (!list || !S[name]) return;
        const had = S[name];
        S[name] = Object.assign({}, had, { frames: list, w: list[0].width, h: list[0].height });
        if (had.night) S[name].night = list.map(NIGHT);
        if (had.dim) S[name].dim = list.map(DIM);
      });
      return S;
    });
  }

  window.CarreraSprites = { build, PAL, raster, tint, textSprite, grids: { CHI_RUN, CHI_JUMP, CHI_DUCK, CHI_HIT, CHI_BLINK, EMP2, EMP4, TEQUE_CRATE, TEQUE_2, BUDARE, SACOS2, SACOS3, BIRD, MACAW, AREPA_SPIN, AREPA_GOLD_SPIN, SUN, MOON, CLOUD_A, CLOUD_B, PALM, LAMP, LAMP_ON } };
})();
