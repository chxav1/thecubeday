/* Catatumbo · sonido: truenos, agua, gaita con acordeón y el tema del modo relámpago (motor en comun/sonido.js). */
(function () {
  'use strict';
  const efectos = (s) => ({
    start(t) { s.tono(s.sfx, 'triangle', 440, t, 0.09, 0.28); s.tono(s.sfx, 'triangle', 660, t + 0.09, 0.18, 0.28); s.ruido(s.sfx, t, 0.5, 0.14, 500, 1600); },
    coin(t, k) { const f = 1180 * Math.pow(2, Math.min(12, k || 0) / 24); s.tono(s.sfx, 'square', f, t, 0.05, 0.1); s.tono(s.sfx, 'square', f * 1.5, t + 0.04, 0.07, 0.08); },
    tira(t) { s.tono(s.sfx, 'triangle', 420, t, 0.16, 0.2, 900); },
    entrega(t, k) { const b = 76 + Math.min(6, k || 0); [0, 4, 7, 12].forEach((d, i) => s.tono(s.sfx, 'triangle', s.nota(b + d), t + i * 0.055, 0.14, 0.3)); },
    pelo(t, k) { const b = 76 + Math.min(6, k || 0); [0, 4, 7, 12, 16, 19].forEach((d, i) => s.tono(s.sfx, i > 3 ? 'square' : 'triangle', s.nota(b + d), t + i * 0.05, 0.16, i > 3 ? 0.1 : 0.3)); },
    falla(t) { s.tono(s.sfx, 'triangle', 330, t, 0.16, 0.22, 250); s.tono(s.sfx, 'triangle', 247, t + 0.15, 0.24, 0.22, 175); },
    brasa(t) { s.ruido(s.sfx, t, 0.45, 0.3, 600, 4200); [392, 523, 659].forEach((f, i) => s.tono(s.sfx, 'triangle', f, t + i * 0.06, 0.14, 0.25)); },
    aviso(t) { s.tono(s.sfx, 'sawtooth', 1500, t, 0.10, 0.035, 2300); s.tono(s.sfx, 'sawtooth', 1500, t + 0.16, 0.10, 0.035, 2300); },
    rayo(t) { s.ruido(s.sfx, t, 0.10, 0.75, 9000, 2500); s.ruido(s.sfx, t + 0.05, 0.9, 0.6, 900, 60); s.tono(s.sfx, 'sawtooth', 120, t, 0.4, 0.18, 32); },
    trueno(t, v) { s.ruido(s.sfx, t + 0.25, 1.6, 0.26 * (v || 1), 260, 45); s.ruido(s.sfx, t + 0.55, 1.2, 0.16 * (v || 1), 180, 40); },
    roce(t, k) { s.tono(s.sfx, 'square', 700 + 250 * (k || 0), t, 0.18, 0.12, 1700 + 300 * (k || 0)); s.ruido(s.sfx, t, 0.2, 0.2, 6000, 2000); },
    reto(t) { [659, 784, 988, 1319].forEach((f, i) => s.tono(s.sfx, 'square', f, t + i * 0.06, 0.1, 0.11)); },
    turbo(t) { [440, 554, 659, 880, 1109, 1319, 1760].forEach((f, i) => s.tono(s.sfx, 'square', f, t + i * 0.045, 0.16, 0.11)); s.ruido(s.sfx, t, 1.0, 0.4, 300, 5000); },
    finEstrella(t) { [1319, 988, 740, 494].forEach((f, i) => s.tono(s.sfx, 'triangle', f, t + i * 0.06, 0.12, 0.22)); },
    rompe(t) { s.ruido(s.sfx, t, 0.2, 0.45, 2800, 300); s.tono(s.sfx, 'square', 240, t, 0.12, 0.14, 90); },
    golpe(t) { s.ruido(s.sfx, t, 0.35, 0.6, 1800, 120); s.tono(s.sfx, 'square', 200, t, 0.3, 0.22, 48); },
    fin(t) { [440, 392, 349, 262].forEach((f, i) => s.tono(s.sfx, 'triangle', f, t + i * 0.16, 0.3, 0.26)); },
    pause(t) { s.tono(s.sfx, 'triangle', 660, t, 0.06, 0.2); s.tono(s.sfx, 'triangle', 440, t + 0.06, 0.08, 0.2); },
  });
  // el largo exacto de cada bucle lo dice musica.py al grabarlo
  window.CatatumboAudio = window.CubeSonido.crear({
    clave: 'catatumbo', efectos,
    pistas: { base: { src: '/games/catatumbo/musica/gaita.mp3?v=1', dur: 41.538462 }, estrella: { src: '/games/catatumbo/musica/estrella.mp3?v=1', dur: 6.101695, vol: 1.25 } },
  });
})();
