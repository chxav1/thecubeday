/*
 * The Cube Games · sonidos del ajedrez
 * Todo se sintetiza con Web Audio (no hay archivos de sonido): golpes cortos de madera,
 * hechos con ruido filtrado + un "tump" grave. El silencio se recuerda en localStorage.
 */

const CLAVE = 'cube_ajedrez_sonido';
let ctx = null;
let ruido = null;
let activo = (() => {
  try { return localStorage.getItem(CLAVE) !== 'off'; } catch (e) { return true; }
})();

function contexto() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // 0,25 s de ruido blanco reutilizable
    ruido = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Golpe de madera: ruido por un filtro paso banda con caída rapidísima + seno grave
function golpe(t, { tono = 1500, q = 3.2, vol = 0.55, grave = 170, cuerpo = 0.35, dur = 0.07 } = {}) {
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

const SONIDOS = {
  mover(t) { golpe(t); },
  rival(t) { golpe(t, { tono: 1250, grave: 150 }); },
  capturar(t) {
    golpe(t, { tono: 2100, q: 2.2, vol: 0.6, grave: 130, cuerpo: 0.45, dur: 0.09 });
    golpe(t + 0.028, { tono: 1100, q: 4, vol: 0.32, grave: 110, cuerpo: 0.2, dur: 0.06 });
  },
  enroque(t) {
    golpe(t);
    golpe(t + 0.11, { tono: 1350, vol: 0.45 });
  },
  jaque(t) {
    golpe(t, { tono: 1700, vol: 0.5 });
    nota(t + 0.01, 880, { dur: 0.18, vol: 0.07, tipo: 'sine' });
    nota(t + 0.01, 1320, { dur: 0.14, vol: 0.035, tipo: 'sine' });
  },
  coronar(t) {
    golpe(t);
    [659, 784, 988].forEach((f, i) => nota(t + 0.06 + i * 0.07, f, { dur: 0.22, vol: 0.06 }));
  },
  ilegal(t) {
    nota(t, 140, { dur: 0.12, vol: 0.12, tipo: 'square' });
  },
  inicio(t) {
    golpe(t, { tono: 1300 });
    golpe(t + 0.09, { tono: 1500, vol: 0.4 });
  },
  victoria(t) {
    [523, 659, 784, 1047].forEach((f, i) => nota(t + i * 0.09, f, { dur: 0.5, vol: 0.08 }));
  },
  tablas(t) {
    [587, 740].forEach((f, i) => nota(t + i * 0.12, f, { dur: 0.45, vol: 0.07 }));
  },
  derrota(t) {
    [494, 415, 349].forEach((f, i) => nota(t + i * 0.13, f, { dur: 0.5, vol: 0.07 }));
  },
};

export const sonido = {
  get activo() { return activo; },
  set activo(v) {
    activo = !!v;
    try { localStorage.setItem(CLAVE, activo ? 'on' : 'off'); } catch (e) { /* modo privado */ }
  },
  /** Prepara el audio en el primer gesto del usuario (iOS lo exige). */
  desbloquear() { if (activo) contexto(); },
  play(nombre) {
    if (!activo || !SONIDOS[nombre]) return;
    const c = contexto();
    if (!c) return;
    try { SONIDOS[nombre](c.currentTime + 0.005); } catch (e) { /* audio no disponible */ }
  },
};
