/*
 * The Cube Games · sonido
 * Efectos y música hechos con Web Audio, sin archivos. El AudioContext solo se crea tras el primer toque.
 *   const Audio = CubeSonido.crear({ clave: 'carrera', tempo: 150, efectos: (s) => ({ salto(t, arg) { s.tono(...) } }), pulso: (s, n, t, dur) => {...} });
 *   s.tono(bus, tipo, f0, t, dur, vol, f1) · s.ruido(bus, t, dur, vol, fDesde, fHasta) · buses: s.sfx y s.mus
 */
(function () {
  'use strict';
  const ANTICIPO = 0.15;
  const leer = (k, def) => { try { const v = localStorage.getItem(k); return v === null ? def : v === '1'; } catch (e) { return def; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* nada */ } };

  function crear(op) {
    const VOL = Object.assign({ general: 0.9, sfx: 0.32, musica: 0.075 }, op.volumen);
    const kS = op.clave + '_sonido_v1', kM = op.clave + '_musica_v1';
    let ctx = null, general, ruidoBuf, timer = 0, sig = 0, n = 0, quiere = false, sfxOn = leer(kS, true), musicOn = leer(kM, true);
    const s = {
      sfx: null, mus: null,
      get ctx() { return ctx; },
      nota: (m) => 440 * Math.pow(2, (m - 69) / 12),
      tono(bus, tipo, f0, t, dur, vol, f1) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = tipo; o.frequency.setValueAtTime(f0, t);
        if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
      },
      ruido(bus, t, dur, vol, de, a, tipo) {
        const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        b.buffer = ruidoBuf; b.loop = true;
        f.type = tipo || 'lowpass'; f.frequency.setValueAtTime(de, t); f.frequency.exponentialRampToValueAtTime(a, t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        b.connect(f); f.connect(g); g.connect(bus); b.start(t, Math.random() * 0.4); b.stop(t + dur + 0.02);
      },
    };
    const efectos = op.efectos(s); let dur = 60 / op.tempo;
    function tic() {
      if (!ctx) return;
      if (sig < ctx.currentTime) sig = ctx.currentTime + 0.05;
      while (sig < ctx.currentTime + ANTICIPO) { op.pulso(s, n++, sig, dur); sig += dur; }
    }
    function sincroniza() {
      const debe = !!ctx && musicOn && quiere && ctx.state !== 'closed';
      if (debe && !timer) { sig = ctx.currentTime + 0.08; timer = setInterval(tic, 40); tic(); } else if (!debe && timer) { clearInterval(timer); timer = 0; }
    }
    return {
      unlock() {
        if (!ctx) {
          const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
          ctx = new AC();
          general = ctx.createGain(); general.gain.value = VOL.general; general.connect(ctx.destination);
          s.sfx = ctx.createGain(); s.sfx.gain.value = sfxOn ? VOL.sfx : 0; s.sfx.connect(general);
          s.mus = ctx.createGain(); s.mus.gain.value = musicOn ? VOL.musica : 0; s.mus.connect(general);
          ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
          const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        if (ctx.state === 'suspended') ctx.resume();
        sincroniza();
      },
      play(nombre, arg) { if (ctx && sfxOn && ctx.state === 'running' && efectos[nombre]) efectos[nombre](ctx.currentTime + 0.005, arg); },
      get sfxOn() { return sfxOn; },
      get musicOn() { return musicOn; },
      setSfx(v) { sfxOn = !!v; guardar(kS, sfxOn); if (ctx) s.sfx.gain.setTargetAtTime(sfxOn ? VOL.sfx : 0, ctx.currentTime, 0.02); },
      setMusic(v) { musicOn = !!v; guardar(kM, musicOn); if (ctx) s.mus.gain.setTargetAtTime(musicOn ? VOL.musica : 0, ctx.currentTime, 0.05); sincroniza(); },
      ritmo(k) { dur = 60 / (op.tempo * k); }, // la música se acelera con la partida
      music(v) { quiere = !!v; sincroniza(); },
      suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); if (timer) { clearInterval(timer); timer = 0; } },
      resume() { if (ctx && ctx.state === 'suspended') ctx.resume().then(sincroniza); else sincroniza(); },
    };
  }
  window.CubeSonido = { crear };
})();
