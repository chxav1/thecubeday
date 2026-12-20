/*
 * Carrera de arepas · sonido
 * Efectos chiptune hechos con Web Audio (nada de archivos) y una musiquita en 3/4 con aire de joropo.
 * El AudioContext solo se crea tras el primer toque o tecla del jugador.
 */
(function () {
  'use strict';

  const VOL = { master: 0.9, sfx: 0.32, music: 0.075 };
  const TEMPO = 150; // negras por minuto, compás de 3/4
  const LOOKAHEAD = 0.15; // s que se programan por adelantado
  const KEY_SFX = 'carrera_sonido_v1';
  const KEY_MUSIC = 'carrera_musica_v1';

  const leer = (k, def) => { try { const v = localStorage.getItem(k); return v === null ? def : v === '1'; } catch (e) { return def; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* nada */ } };

  let ctx = null, master, sfxBus, musicBus, noiseBuf;
  let sfxOn = leer(KEY_SFX, true);
  let musicOn = leer(KEY_MUSIC, true);
  let musicWanted = false; // el juego quiere música (pantalla de inicio o partida)
  let timer = 0, nextBeat = 0, beat = 0;

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = VOL.master; master.connect(ctx.destination);
      sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? VOL.sfx : 0; sfxBus.connect(master);
      musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? VOL.music : 0; musicBus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    syncMusic();
  }

  // una nota con envolvente corta; f1 opcional para barridos de tono
  function tone(bus, type, f0, t, dur, vol, f1) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(bus, t, dur, vol, fFrom, fTo) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = 'lowpass'; f.frequency.setValueAtTime(fFrom, t); f.frequency.exponentialRampToValueAtTime(fTo, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus);
    s.start(t); s.stop(t + dur + 0.02);
  }

  const SFX = {
    jump(t) { tone(sfxBus, 'square', 290, t, 0.12, 0.16, 610); },
    land(t) { noise(sfxBus, t, 0.05, 0.12, 900, 300); },
    duck(t) { tone(sfxBus, 'triangle', 240, t, 0.07, 0.2, 150); },
    arepa(t) { tone(sfxBus, 'triangle', 988, t, 0.06, 0.35); tone(sfxBus, 'triangle', 1480, t + 0.05, 0.11, 0.3); },
    dorada(t) {
      [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(sfxBus, 'square', f, t + i * 0.045, 0.09, 0.12));
      tone(sfxBus, 'triangle', 2349, t + 0.22, 0.3, 0.18);
    },
    hit(t) { noise(sfxBus, t, 0.3, 0.5, 2400, 160); tone(sfxBus, 'square', 220, t, 0.34, 0.2, 52); },
    meta(t) { [587, 740, 880, 1175].forEach((f, i) => tone(sfxBus, 'triangle', f, t + i * 0.08, i === 3 ? 0.3 : 0.1, 0.3)); },
    start(t) { tone(sfxBus, 'triangle', 523, t, 0.08, 0.28); tone(sfxBus, 'triangle', 784, t + 0.08, 0.16, 0.28); },
    // moneda: sube de tono con la racha (arg = racha)
    coin(t, k) { const f = 1320 * Math.pow(2, Math.min(12, k || 0) / 24); tone(sfxBus, 'square', f, t, 0.05, 0.1); tone(sfxBus, 'square', f * 1.5, t + 0.04, 0.07, 0.08); },
    stomp(t) { tone(sfxBus, 'square', 180, t, 0.09, 0.22, 90); noise(sfxBus, t, 0.08, 0.25, 1600, 300); tone(sfxBus, 'triangle', 660, t + 0.06, 0.1, 0.25, 990); },
    power(t) { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(sfxBus, 'triangle', f, t + i * 0.05, 0.12, 0.28)); },
    shield(t) { tone(sfxBus, 'triangle', 300, t, 0.25, 0.3, 900); noise(sfxBus, t, 0.2, 0.2, 3000, 800); },
    smash(t) { noise(sfxBus, t, 0.16, 0.35, 2600, 400); tone(sfxBus, 'square', 260, t, 0.1, 0.12, 120); },
    racha(t, k) { tone(sfxBus, 'triangle', 880 * Math.pow(2, (k || 0) / 12), t, 0.14, 0.25); },
    boom(t) { noise(sfxBus, t, 0.35, 0.18, 1200, 120); },
    swoop(t) { tone(sfxBus, 'sawtooth', 900, t, 0.25, 0.05, 300); },
    pause(t) { tone(sfxBus, 'triangle', 660, t, 0.06, 0.2); tone(sfxBus, 'triangle', 440, t + 0.06, 0.08, 0.2); },
  };
  function play(name, arg) {
    if (!ctx || !sfxOn || ctx.state !== 'running' || !SFX[name]) return;
    SFX[name](ctx.currentTime + 0.005, arg);
  }

  // ---------------------------------------------------------------- música
  // Re mayor: D - A7 - A7 - D - D - G - A7 - D, bajo en el 1 y el 3, cuatro rasgueado en 2 y 3, arpa en corcheas
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const BARS = [
    { root: 50, tones: [62, 66, 69] },
    { root: 45, tones: [61, 64, 67] },
    { root: 45, tones: [61, 64, 67] },
    { root: 50, tones: [62, 66, 69] },
    { root: 50, tones: [62, 66, 69] },
    { root: 43, tones: [62, 67, 71] },
    { root: 45, tones: [61, 64, 67] },
    { root: 50, tones: [62, 66, 69] },
  ];
  const HARP = [1, 2, 0, 2, 1, 2]; // índices de tones para las 6 corcheas del compás (una octava arriba)
  function scheduleBeat(b, t) {
    const spb = 60 / TEMPO;
    const bar = BARS[Math.floor(b / 3) % BARS.length];
    const inBar = b % 3;
    if (inBar === 0) tone(musicBus, 'triangle', N(bar.root), t, spb * 1.6, 0.9);
    if (inBar === 2) tone(musicBus, 'triangle', N(bar.root + 7), t, spb * 0.9, 0.7);
    if (inBar > 0) bar.tones.forEach((m, i) => tone(musicBus, 'square', N(m), t + i * 0.012, 0.12, 0.13));
    for (let h = 0; h < 2; h++) {
      const m = bar.tones[HARP[inBar * 2 + h]] + 12;
      tone(musicBus, 'triangle', N(m), t + h * spb / 2, spb * 0.45, 0.34);
    }
  }
  function tick() {
    if (!ctx) return;
    const spb = 60 / TEMPO;
    if (nextBeat < ctx.currentTime) nextBeat = ctx.currentTime + 0.05;
    while (nextBeat < ctx.currentTime + LOOKAHEAD) {
      scheduleBeat(beat, nextBeat);
      beat++;
      nextBeat += spb;
    }
  }
  function syncMusic() {
    const should = !!ctx && musicOn && musicWanted && ctx.state !== 'closed';
    if (should && !timer) {
      nextBeat = ctx.currentTime + 0.08;
      timer = setInterval(tick, 40);
      tick();
    } else if (!should && timer) {
      clearInterval(timer);
      timer = 0;
    }
  }

  window.CarreraAudio = {
    unlock,
    play,
    get sfxOn() { return sfxOn; },
    get musicOn() { return musicOn; },
    setSfx(v) {
      sfxOn = !!v; guardar(KEY_SFX, sfxOn);
      if (ctx) sfxBus.gain.setTargetAtTime(sfxOn ? VOL.sfx : 0, ctx.currentTime, 0.02);
    },
    setMusic(v) {
      musicOn = !!v; guardar(KEY_MUSIC, musicOn);
      if (ctx) musicBus.gain.setTargetAtTime(musicOn ? VOL.music : 0, ctx.currentTime, 0.05);
      syncMusic();
    },
    music(want) { musicWanted = !!want; syncMusic(); },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); if (timer) { clearInterval(timer); timer = 0; } },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume().then(syncMusic); else syncMusic(); },
  };
})();
