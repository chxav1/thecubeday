/* Carrera de arepas · sonido: efectos, joropo de arpa, cuatro y bandola, y el tema del modo invencible (motor en comun/sonido.js). */
(function () {
  'use strict';
  const efectos = (s) => ({
    jump(t) { s.tono(s.sfx, 'square', 290, t, 0.12, 0.16, 610); },
    doble(t) { s.tono(s.sfx, 'square', 430, t, 0.12, 0.14, 900); s.ruido(s.sfx, t, 0.1, 0.12, 3000, 900); },
    roce(t) { s.tono(s.sfx, 'triangle', 1250, t, 0.07, 0.16, 1900); },
    reto(t) { [659, 784, 988, 1319].forEach((f, i) => s.tono(s.sfx, 'square', f, t + i * 0.06, 0.1, 0.11)); },
    fiebre(t) { [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => s.tono(s.sfx, 'square', f, t + i * 0.045, 0.14, 0.12)); s.ruido(s.sfx, t, 0.7, 0.3, 400, 5000); },
    finEstrella(t) { [1568, 1175, 880, 587].forEach((f, i) => s.tono(s.sfx, 'triangle', f, t + i * 0.06, 0.12, 0.22)); },
    land(t) { s.ruido(s.sfx, t, 0.05, 0.12, 900, 300); },
    duck(t) { s.tono(s.sfx, 'triangle', 240, t, 0.07, 0.2, 150); },
    arepa(t) { s.tono(s.sfx, 'triangle', 988, t, 0.06, 0.35); s.tono(s.sfx, 'triangle', 1480, t + 0.05, 0.11, 0.3); },
    dorada(t) {
      [784, 988, 1175, 1568, 1976].forEach((f, i) => s.tono(s.sfx, 'square', f, t + i * 0.045, 0.09, 0.12));
      s.tono(s.sfx, 'triangle', 2349, t + 0.22, 0.3, 0.18);
    },
    hit(t) { s.ruido(s.sfx, t, 0.3, 0.5, 2400, 160); s.tono(s.sfx, 'square', 220, t, 0.34, 0.2, 52); },
    meta(t) { [587, 740, 880, 1175].forEach((f, i) => s.tono(s.sfx, 'triangle', f, t + i * 0.08, i === 3 ? 0.3 : 0.1, 0.3)); },
    start(t) { s.tono(s.sfx, 'triangle', 523, t, 0.08, 0.28); s.tono(s.sfx, 'triangle', 784, t + 0.08, 0.16, 0.28); },
    // moneda: sube de tono con la racha (arg = racha)
    coin(t, k) { const f = 1320 * Math.pow(2, Math.min(12, k || 0) / 24); s.tono(s.sfx, 'square', f, t, 0.05, 0.1); s.tono(s.sfx, 'square', f * 1.5, t + 0.04, 0.07, 0.08); },
    stomp(t, k) { const q = Math.pow(2, Math.min(6, (k || 1) - 1) / 6); s.tono(s.sfx, 'square', 180, t, 0.09, 0.22, 90); s.ruido(s.sfx, t, 0.08, 0.25, 1600, 300); s.tono(s.sfx, 'triangle', 660 * q, t + 0.06, 0.1, 0.25, 990 * q); },
    power(t) { [523, 659, 784, 1047, 1319].forEach((f, i) => s.tono(s.sfx, 'triangle', f, t + i * 0.05, 0.12, 0.28)); },
    shield(t) { s.tono(s.sfx, 'triangle', 300, t, 0.25, 0.3, 900); s.ruido(s.sfx, t, 0.2, 0.2, 3000, 800); },
    smash(t) { s.ruido(s.sfx, t, 0.16, 0.35, 2600, 400); s.tono(s.sfx, 'square', 260, t, 0.1, 0.12, 120); },
    racha(t, k) { s.tono(s.sfx, 'triangle', 880 * Math.pow(2, (k || 0) / 12), t, 0.14, 0.25); },
    boom(t) { s.ruido(s.sfx, t, 0.35, 0.18, 1200, 120); },
    swoop(t) { s.tono(s.sfx, 'sawtooth', 900, t, 0.25, 0.05, 300); },
    pause(t) { s.tono(s.sfx, 'triangle', 660, t, 0.06, 0.2); s.tono(s.sfx, 'triangle', 440, t + 0.06, 0.08, 0.2); },
  });
  // el largo exacto de cada bucle lo dice musica.py al grabarlo
  window.CarreraAudio = window.CubeSonido.crear({
    clave: 'carrera', efectos,
    pistas: { base: { src: '/games/carrera/musica/joropo.mp3?v=1', dur: 41.941748 }, estrella: { src: '/games/carrera/musica/estrella.mp3?v=1', dur: 6.050420, vol: 1.25 } },
  });
})();
