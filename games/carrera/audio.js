/* Carrera de arepas · sonido: efectos, joropo de arpa, cuatro y maracas, y el tema del modo invencible (motor en comun/sonido.js). */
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
  // ---------------------------------------------------------------- joropo en re mayor, 3/4 a corcheas: bajo en 1 y 3, cuatro en 2 y 3, maracas y arpa
  const AC = { D: [50, 62, 66, 69], A: [45, 61, 64, 67], G: [43, 62, 67, 71], Bm: [47, 62, 66, 71], F: [42, 61, 64, 70] };
  // cada parte: ocho compases con su acorde y seis corcheas de melodía (0 = silencio)
  const PARTES = [
    [['D', 74, 78, 81, 78, 74, 69], ['A', 73, 76, 79, 76, 73, 69], ['A', 76, 79, 81, 79, 76, 73], ['D', 74, 78, 81, 86, 81, 78],
      ['D', 86, 85, 86, 81, 78, 74], ['G', 83, 79, 74, 79, 83, 86], ['A', 85, 81, 79, 76, 73, 76], ['D', 74, 0, 74, 78, 74, 0]],
    [['G', 79, 0, 83, 86, 0, 83], ['D', 81, 0, 78, 74, 0, 78], ['A', 76, 79, 76, 73, 76, 79], ['D', 78, 0, 81, 86, 0, 0],
      ['G', 88, 86, 83, 79, 83, 86], ['D', 81, 86, 81, 78, 74, 78], ['A', 79, 76, 73, 69, 73, 76], ['D', 74, 0, 0, 74, 78, 81]],
    [['Bm', 83, 0, 78, 74, 78, 83], ['F', 82, 0, 78, 76, 78, 82], ['F', 85, 82, 78, 76, 78, 82], ['Bm', 83, 86, 83, 78, 74, 71],
      ['G', 79, 83, 86, 83, 79, 74], ['A', 81, 85, 88, 85, 81, 79], ['D', 78, 81, 86, 81, 78, 81], ['D', 86, 0, 81, 0, 78, 0]],
  ];
  const FORMA = [0, 0, 1, 2, 0, 1];
  function pulso(s, b, t, d) {
    const c = Math.floor(b / 3), vuelta = Math.floor(c / 8) % FORMA.length, bar = PARTES[FORMA[vuelta]][c % 8], ac = AC[bar[0]], k = b % 3;
    if (k !== 1) s.cuerda(s.mus, ac[0] - (ac[0] > 48 ? 12 : 0) + (k ? 7 : 0), t, d * (k ? 0.95 : 1.8), 1.5, 0.35);
    if (k) for (let i = 1; i < 4; i++) s.cuerda(s.mus, ac[k === 1 ? i : 4 - i], t + i * 0.011, k === 1 ? 0.10 : 0.2, 0.5, 0.8); // el 2 apagado, el 3 abierto
    for (let h = 0; h < 2; h++) {
      const x = t + h * d / 2, nota = bar[1 + k * 2 + h];
      s.ruido(s.mus, x, h ? 0.03 : 0.05, k === 0 && !h ? 0.34 : 0.2, 7000, 5500, 'highpass');
      if (nota) { s.cuerda(s.mus, nota, x, 0.62, 1.15, 0.6); if (vuelta === 1 || vuelta === 4) s.cuerda(s.mus, nota - 12, x, 0.5, 0.6, 0.6); }
    }
  }
  // ---------------------------------------------------------------- modo invencible: un tono arriba, más rápido, con bombo y arpegios de consola
  const FUEGO = [[40, [64, 68, 71], [88, 0, 88, 83, 88, 0]], [38, [62, 66, 69], [86, 0, 86, 81, 86, 0]], [45, [61, 64, 69], [85, 0, 81, 85, 88, 85]], [47, [63, 66, 71], [87, 85, 83, 87, 90, 0]]];
  function pulsoEstrella(s, b, t, d) {
    const [bajo, ac, mel] = FUEGO[Math.floor(b / 3) % 4], k = b % 3;
    s.tono(s.mus, 'sine', 150, t, 0.16, 1.5, 45); s.ruido(s.mus, t + d / 2, 0.05, 0.5, 6500, 5000, 'highpass');
    if (k === 2) s.ruido(s.mus, t, 0.12, 0.7, 3200, 900);
    for (let h = 0; h < 2; h++) {
      s.tono(s.mus, 'triangle', s.nota(bajo + h * 12), t + h * d / 2, d * 0.42, 1.0);
      const m = mel[k * 2 + h]; if (m) { s.cuerda(s.mus, m, t + h * d / 2, 0.5, 1.3, 0.9); s.tono(s.mus, 'square', s.nota(m), t + h * d / 2, d * 0.4, 0.2); }
    }
    for (let i = 0; i < 4; i++) s.tono(s.mus, 'square', s.nota(ac[(k * 4 + i) % 3] + (i % 2 ? 24 : 12)), t + i * d / 4, d * 0.2, 0.13);
  }
  window.CarreraAudio = window.CubeSonido.crear({ clave: 'carrera', tempo: 150, compas: 3, efectos, pulso, estrella: { tempo: 186, vol: 1.85, pulso: pulsoEstrella }, volumen: { musica: 0.043 } });
})();
