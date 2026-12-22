/*
 * The Cube Games · sonido
 * Efectos y música hechos con Web Audio, sin archivos. El AudioContext solo se crea tras el primer toque.
 *   const Audio = CubeSonido.crear({ clave: 'carrera', tempo: 150, efectos: (s) => ({ salto(t, arg) { s.tono(...) } }), pulso: (s, n, t, dur) => {...} });
 *   s.tono(bus, tipo, f0, t, dur, vol, f1) · s.ruido(bus, t, dur, vol, fDesde, fHasta) · s.cuerda(bus, midi, t, dur, vol, brillo) · buses: s.sfx y s.mus
 *   Audio.estrella(true) cambia al tema del modo invencible (op.estrella = { tempo, vol, pulso }) y con false vuelve al compás donde estaba (op.compas pulsos)
 */
(function () {
  'use strict';
  const ANTICIPO = 0.15;
  const leer = (k, def) => { try { const v = localStorage.getItem(k); return v === null ? def : v === '1'; } catch (e) { return def; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* nada */ } };

  function crear(op) {
    const VOL = Object.assign({ general: 0.9, sfx: 0.32, musica: 0.075 }, op.volumen);
    const kS = op.clave + '_sonido_v1', kM = op.clave + '_musica_v1';
    let ctx = null, general, ruidoBuf, timer = 0, sig = 0, n = 0, quiere = false, est = false, guardado = 0, k = 1, sfxOn = leer(kS, true), musicOn = leer(kM, true);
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
    // cuerda pulsada (Karplus-Strong): cada nota se calcula una vez, la primera que suena, y se guarda
    const cuerdas = {}, HZ = 22050;
    function pulsada(m, brillo) {
      const f = s.nota(m), mez = f > 700 ? 0.22 : f > 350 ? 0.36 : 0.5, N = Math.max(4, Math.round(HZ / f - mez)), buf = ctx.createBuffer(1, Math.round(HZ * (f < 200 ? 1.1 : 0.8)), HZ), d = buf.getChannelData(0);
      let a = 0, media = 0, sem = m * 7919 + 13;
      for (let i = 0; i < N; i++) { sem = (sem * 1103515245 + 12345) & 0x7fffffff; a += ((sem >> 8 & 1023) / 511.5 - 1 - a) * brillo; d[i] = a; media += a / N; }
      let pico = 0; for (let i = 0; i < N; i++) { d[i] -= media; pico = Math.max(pico, Math.abs(d[i])); }
      for (let i = 0; i < N; i++) d[i] /= pico;
      for (let i = N; i < d.length; i++) d[i] = 0.997 * (d[i - N] * (1 - mez) + (i > N ? d[i - N - 1] : 0) * mez);
      return { buf, afina: f * (N + mez) / HZ };
    }
    s.cuerda = (bus, m, t, dur, vol, brillo) => {
      const q = cuerdas[m + '/' + brillo] || (cuerdas[m + '/' + brillo] = pulsada(m, brillo)), b = ctx.createBufferSource(), g = ctx.createGain();
      b.buffer = q.buf; b.playbackRate.value = q.afina; g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur);
      b.connect(g); g.connect(bus); b.start(t); b.stop(t + dur + 0.02);
    };
    const efectos = op.efectos(s); let dur = 60 / op.tempo;
    const volMus = () => (musicOn ? VOL.musica * (est ? op.estrella.vol : 1) : 0);
    const ajusta = () => { dur = 60 / ((est ? op.estrella.tempo : op.tempo) * k); };
    function tic() {
      if (!ctx) return;
      if (sig < ctx.currentTime) sig = ctx.currentTime + 0.05;
      while (sig < ctx.currentTime + ANTICIPO) { (est ? op.estrella.pulso : op.pulso)(s, n++, sig, dur); sig += dur; }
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
          s.mus = ctx.createGain(); s.mus.gain.value = volMus(); s.mus.connect(general);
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
      setMusic(v) { musicOn = !!v; guardar(kM, musicOn); if (ctx) s.mus.gain.setTargetAtTime(volMus(), ctx.currentTime, 0.05); sincroniza(); },
      ritmo(v) { k = v; ajusta(); }, // la música se acelera con la partida
      estrella(v) {
        if (est === !!v) return; est = !!v;
        if (est) { guardado = n; n = 0; } else n = Math.floor(guardado / op.compas) * op.compas; // vuelve a empezar el compás que dejó
        ajusta(); if (ctx) { sig = Math.max(sig, ctx.currentTime + 0.03); s.mus.gain.setTargetAtTime(volMus(), sig, 0.01); }
      },
      music(v) { quiere = !!v; sincroniza(); },
      suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); if (timer) { clearInterval(timer); timer = 0; } },
      resume() { if (ctx && ctx.state === 'suspended') ctx.resume().then(sincroniza); else sincroniza(); },
    };
  }
  window.CubeSonido = { crear };
})();
