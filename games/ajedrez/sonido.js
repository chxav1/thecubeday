/*
 * The Cube Games · sonidos del ajedrez
 * ------------------------------------
 * - Mover, capturar, jaque y coronar: los mp3 del dueño (sonidos/*.mp3). Se descargan y decodifican al
 *   cargar la página (AudioBuffer con un OfflineAudioContext, sin pedir permiso de audio) y se reproducen
 *   con Web Audio: latencia cero, se pueden solapar.
 * - Inicio, fin de partida, jugada ilegal y premovida: sonidos cortos sintetizados.
 * - El AudioContext real se crea en el primer gesto del usuario (iOS/Chrome lo exigen); antes de eso no
 *   suena nada (así no hay avisos en la consola).
 * - El silencio se recuerda en localStorage.
 */

const CLAVE = 'cube_ajedrez_sonido';
const BASE = '/games/ajedrez/sonidos/';
const ARCHIVOS = { mover: 'mover.mp3', captura: 'captura.mp3', jaque: 'jaque.mp3', coronar: 'coronar.mp3' };
// nombre que usa el juego -> archivo (los que no están aquí se sintetizan)
const MAPA = { mover: 'mover', rival: 'mover', enroque: 'mover', capturar: 'captura', jaque: 'jaque', coronar: 'coronar' };

let ctx = null;
let ruido = null;
let desbloqueado = false;
const buffers = {};
let activo = (() => {
  try { return localStorage.getItem(CLAVE) !== 'off'; } catch (e) { return true; }
})();

// ---------------------------------------------------------------- precarga de los mp3
function decodificar(dec, datos) {
  return new Promise((res, rej) => {
    const p = dec.decodeAudioData(datos, res, rej); // Safari antiguo solo acepta callbacks
    if (p && p.then) p.then(res, rej);
  });
}
const precarga = (async () => {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OAC || !window.fetch) return;
  let dec;
  try { dec = new OAC(1, 1, 44100); } catch (e) { return; }
  await Promise.all(Object.entries(ARCHIVOS).map(async ([nombre, archivo]) => {
    try {
      const r = await fetch(BASE + archivo);
      if (!r.ok) return;
      buffers[nombre] = await decodificar(dec, await r.arrayBuffer());
    } catch (e) { /* sin ese sonido: se usa el sintetizado */ }
  }));
})();

// ---------------------------------------------------------------- contexto
function contexto() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
    ruido = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function desbloquear() {
  if (desbloqueado) return;
  const c = contexto();
  if (!c) return;
  desbloqueado = true;
  // un instante de silencio "despierta" el audio en iOS
  const b = c.createBuffer(1, 1, c.sampleRate);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(0);
  for (const ev of ['pointerdown', 'keydown', 'touchend']) removeEventListener(ev, desbloquear, true);
}
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, desbloquear, true);

// ---------------------------------------------------------------- sintetizados
function golpe(t, { tono = 1500, q = 3.2, vol = 0.5, grave = 170, cuerpo = 0.3, dur = 0.07 } = {}) {
  const c = ctx;
  const src = c.createBufferSource();
  src.buffer = ruido;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = tono;
  bp.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp).connect(g).connect(c.destination);
  src.start(t);
  src.stop(t + dur + 0.02);
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(grave * 1.6, t);
  o.frequency.exponentialRampToValueAtTime(grave, t + 0.03);
  const g2 = c.createGain();
  g2.gain.setValueAtTime(0.0001, t);
  g2.gain.exponentialRampToValueAtTime(cuerpo, t + 0.003);
  g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.1);
  o.connect(g2).connect(c.destination);
  o.start(t);
  o.stop(t + dur * 1.2 + 0.02);
}

function nota(t, freq, { dur = 0.25, vol = 0.12, tipo = 'triangle' } = {}) {
  const c = ctx;
  const o = c.createOscillator();
  o.type = tipo;
  o.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const SINTE = {
  // de reserva por si un mp3 no ha cargado
  mover(t) { golpe(t); },
  captura(t) { golpe(t, { tono: 2100, q: 2.2, vol: 0.55, grave: 130, cuerpo: 0.4, dur: 0.09 }); golpe(t + 0.028, { tono: 1100, q: 4, vol: 0.3, dur: 0.06 }); },
  jaque(t) { golpe(t, { tono: 1700 }); nota(t + 0.01, 880, { dur: 0.18, vol: 0.07, tipo: 'sine' }); },
  coronar(t) { golpe(t); [659, 784, 988].forEach((f, i) => nota(t + 0.06 + i * 0.07, f, { dur: 0.22, vol: 0.06 })); },
  // propios
  premove(t) { golpe(t, { tono: 2600, q: 5, vol: 0.22, grave: 260, cuerpo: 0.08, dur: 0.035 }); },
  ilegal(t) { nota(t, 150, { dur: 0.1, vol: 0.1, tipo: 'square' }); nota(t + 0.11, 120, { dur: 0.12, vol: 0.08, tipo: 'square' }); },
  inicio(t) { nota(t, 523, { dur: 0.16, vol: 0.07, tipo: 'sine' }); nota(t + 0.09, 784, { dur: 0.26, vol: 0.07, tipo: 'sine' }); },
  victoria(t) { [523, 659, 784, 1047].forEach((f, i) => nota(t + i * 0.09, f, { dur: 0.5, vol: 0.08 })); },
  tablas(t) { [587, 740].forEach((f, i) => nota(t + i * 0.12, f, { dur: 0.45, vol: 0.07 })); },
  derrota(t) { [494, 415, 349].forEach((f, i) => nota(t + i * 0.13, f, { dur: 0.5, vol: 0.07 })); },
};

export const sonido = {
  get activo() { return activo; },
  set activo(v) {
    activo = !!v;
    try { localStorage.setItem(CLAVE, activo ? 'on' : 'off'); } catch (e) { /* modo privado */ }
  },
  /** Promesa que se cumple cuando los mp3 están decodificados (para pruebas). */
  listo: precarga,
  get cargados() { return Object.keys(buffers); },
  desbloquear,
  play(nombre) {
    if (!activo || !desbloqueado) return;
    const c = contexto();
    if (!c) return;
    const t = c.currentTime + 0.003;
    try {
      const archivo = MAPA[nombre];
      const buf = archivo && buffers[archivo];
      if (buf) {
        const s = c.createBufferSource();
        s.buffer = buf;
        const g = c.createGain();
        g.gain.value = 0.9;
        s.connect(g).connect(c.destination);
        s.start(t);
      } else if (archivo) SINTE[archivo](t);
      else if (SINTE[nombre]) SINTE[nombre](t);
    } catch (e) { /* audio no disponible */ }
  },
};
