/* Catatumbo · sonido: truenos, agua, gaita en 6/8 y el tema del modo relámpago (motor en comun/sonido.js). */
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
  // ---------------------------------------------------------------- gaita en la menor. Cada pulso es una corchea; seis por compás
  const AC = { Am: [45, 57, 60, 64], E: [40, 56, 59, 64], Dm: [38, 57, 62, 65], G: [43, 55, 59, 62], C: [48, 55, 60, 64], F: [41, 57, 60, 65] };
  const COPLA = [['Am', 76, 0, 76, 77, 76, 74], ['E', 71, 0, 74, 72, 71, 68], ['Am', 69, 0, 72, 76, 0, 72], ['Dm', 77, 0, 77, 76, 74, 72],
    ['G', 74, 0, 74, 72, 71, 67], ['C', 72, 0, 76, 79, 0, 76], ['E', 74, 0, 71, 68, 71, 74], ['Am', 72, 0, 71, 69, 0, 0]];
  const CORO = [['F', 77, 0, 81, 84, 0, 81], ['G', 79, 0, 83, 86, 0, 83], ['C', 84, 83, 79, 76, 79, 84], ['Am', 81, 0, 76, 72, 76, 0],
    ['Dm', 77, 81, 86, 0, 84, 81], ['Am', 76, 81, 84, 0, 81, 76], ['E', 80, 83, 86, 83, 80, 76], ['Am', 81, 0, 0, 76, 72, 69]];
  const FORMA = [0, 1, 2, 1, 2]; // 0: solo acompañamiento con el eco del lago
  // marimba: cuerpo redondo y un golpe agudo corto
  const marimba = (s, m, t, vol) => { s.tono(s.mus, 'sine', s.nota(m), t, 0.34, vol); s.tono(s.mus, 'sine', s.nota(m + 24), t, 0.07, vol * 0.45); };
  function pulso(s, n, t, d) {
    const c = Math.floor(n / 6), parte = FORMA[Math.floor(c / 8) % FORMA.length], bar = (parte === 2 ? CORO : COPLA)[c % 8], ac = AC[bar[0]], k = n % 6;
    if (k === 0 || k === 3) { s.tono(s.mus, 'sine', 92, t, 0.24, 1.0, 48); s.cuerda(s.mus, ac[0] - (k && ac[0] > 43 ? 5 : 0), t, d * 2.6, 1.4, 0.35); } // furro y bajo
    if (k === 2 || k === 5) s.tono(s.mus, 'sine', 150, t, 0.10, 0.5, 95); // tambora
    s.ruido(s.mus, t, k % 3 === 0 ? 0.07 : 0.035, k % 3 === 0 ? 0.28 : 0.16, 6500, 5000, 'highpass'); // charrasca
    if (k % 3) for (let i = 1; i < 4; i++) s.cuerda(s.mus, ac[k % 3 === 1 ? i : 4 - i], t + i * 0.01, k % 3 === 1 ? 0.09 : 0.17, 0.42, 0.8); // cuatro
    const m = bar[1 + k];
    if (parte) { if (m) { marimba(s, m, t, 0.75); if (parte === 2) s.cuerda(s.mus, m - 12, t, 0.5, 0.6, 0.6); } } else if (k % 2 === 0) { const e = ac[1 + (k / 2 + c) % 3] + 12; marimba(s, e, t, 0.4); marimba(s, e + 12, t + d * 1.5, 0.14); }
  }
  // ---------------------------------------------------------------- modo relámpago: la - fa - sol - mi, bajo eléctrico y melodía en escalera
  const RAYO = [[45, [81, 84, 88, 93, 88, 84]], [41, [81, 84, 89, 93, 89, 84]], [43, [83, 86, 91, 95, 91, 86]], [40, [80, 83, 88, 92, 88, 83]]];
  function pulsoEstrella(s, n, t, d) {
    const [bajo, mel] = RAYO[Math.floor(n / 6) % 4], k = n % 6;
    if (k % 3 === 0) s.tono(s.mus, 'sine', 160, t, 0.18, 1.5, 42);
    if (k === 3) s.ruido(s.mus, t, 0.14, 0.7, 3400, 800);
    s.ruido(s.mus, t, 0.03, 0.3, 7000, 5500, 'highpass');
    s.tono(s.mus, 'sawtooth', s.nota(bajo + (k % 2) * 12), t, d * 0.8, 0.34);
    s.tono(s.mus, 'square', s.nota(mel[k]), t, d * 0.85, 0.2); s.cuerda(s.mus, mel[k], t, 0.5, 1.0, 0.9); s.tono(s.mus, 'square', s.nota(mel[(k + 2) % 6] - 12), t + d / 2, d * 0.4, 0.1);
  }
  window.CatatumboAudio = window.CubeSonido.crear({ clave: 'catatumbo', tempo: 340, compas: 6, efectos, pulso, estrella: { tempo: 410, vol: 2.2, pulso: pulsoEstrella }, volumen: { musica: 0.05 } });
})();
