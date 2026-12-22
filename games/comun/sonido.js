/*
 * The Cube Games · sonido
 * Efectos hechos con Web Audio y música grabada en bucle (se compone y se graba con scripts/juegos/musica.py).
 *   const Audio = CubeSonido.crear({ clave: 'carrera', efectos: (s) => ({ salto(t, arg) { s.tono(...) } }), pistas: { base: { src, dur }, estrella: { src, dur, vol } } });
 *   s.tono(bus, tipo, f0, t, dur, vol, f1) · s.ruido(bus, t, dur, vol, fDesde, fHasta) · bus: s.sfx
 *   Audio.estrella(true) pone el tema del modo invencible; con false, el de siempre sigue por donde iba
 * El AudioContext solo se crea tras el primer toque; los mp3 se bajan antes, cuando la página ya ha cargado.
 */
(function () {
  'use strict';
  const MARGEN = 0.12; // los mp3 traen un poco de más por cada lado: se repite un trozo de largo exacto y no se oye el corte
  const leer = (k, def) => { try { const v = localStorage.getItem(k); return v === null ? def : v === '1'; } catch (e) { return def; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* nada */ } };

  function crear(op) {
    const VOL = Object.assign({ general: 0.9, sfx: 0.32, musica: 0.14 }, op.volumen);
    const kS = op.clave + '_sonido_v1', kM = op.clave + '_musica_v1';
    let ctx = null, general, ruidoBuf, quiere = false, est = false, rapidez = 1, sfxOn = leer(kS, true), musicOn = leer(kM, true);
    const s = {
      sfx: null,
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
    const efectos = op.efectos(s);

    // ---------------------------------------------------------------- música
    let bus = null, suena = null; // suena: { p, n (fuente), g, desde, pos, v }
    const pistas = op.pistas; for (const k in pistas) pistas[k].pos = 0;
    const baja = () => { for (const k in pistas) { const p = pistas[k]; if (!p.datos) p.datos = fetch(p.src).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); } };
    if (musicOn) { if (document.readyState === 'complete') baja(); else addEventListener('load', baja); }
    function prepara() {
      baja();
      for (const k in pistas) { const p = pistas[k]; if (!p.lista) p.lista = p.datos.then((d) => d && ctx.decodeAudioData(d)).then((b) => { p.buf = b; sincroniza(); }).catch(() => { /* sin música se juega igual */ }); }
    }
    const donde = () => suena.pos + (ctx.currentTime - suena.desde) * suena.v;
    function para(cola) {
      if (!suena) return;
      const t = ctx.currentTime; suena.p.pos = donde() % suena.p.dur;
      suena.g.gain.setTargetAtTime(0, t, cola / 3); suena.n.stop(t + cola + 0.05); suena = null;
    }
    function sincroniza() {
      if (!ctx) return;
      const p = musicOn && quiere ? pistas[est ? 'estrella' : 'base'] : null;
      if (suena && suena.p === p) return;
      para(p ? 0.06 : 0.25); if (!p || !p.buf) return;
      const n = ctx.createBufferSource(), g = ctx.createGain(), pos = est ? 0 : p.pos;
      n.buffer = p.buf; n.loop = true; n.loopStart = MARGEN; n.loopEnd = MARGEN + p.dur; n.playbackRate.value = rapidez;
      g.gain.value = p.vol || 1; n.connect(g); g.connect(bus); n.start(0, MARGEN + pos);
      suena = { p, n, g, desde: ctx.currentTime, pos, v: rapidez };
    }
    return {
      unlock() {
        if (!ctx) {
          const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
          ctx = new AC();
          general = ctx.createGain(); general.gain.value = VOL.general; general.connect(ctx.destination);
          s.sfx = ctx.createGain(); s.sfx.gain.value = sfxOn ? VOL.sfx : 0; s.sfx.connect(general);
          bus = ctx.createGain(); bus.gain.value = VOL.musica; bus.connect(general);
          ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
          const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        if (ctx.state === 'suspended') ctx.resume();
        if (musicOn) prepara();
        sincroniza();
      },
      play(nombre, arg) { if (ctx && sfxOn && ctx.state === 'running' && efectos[nombre]) efectos[nombre](ctx.currentTime + 0.005, arg); },
      get sfxOn() { return sfxOn; },
      get musicOn() { return musicOn; },
      setSfx(v) { sfxOn = !!v; guardar(kS, sfxOn); if (ctx) s.sfx.gain.setTargetAtTime(sfxOn ? VOL.sfx : 0, ctx.currentTime, 0.02); },
      setMusic(v) { musicOn = !!v; guardar(kM, musicOn); if (ctx && musicOn) prepara(); sincroniza(); },
      // la música se acelera con la partida; poco, para que no suene a pitufo
      ritmo(v) {
        v = 1 + (v - 1) * 0.22; if (Math.abs(v - rapidez) < 0.004) return;
        if (suena) { suena.pos = donde(); suena.desde = ctx.currentTime; suena.v = v; suena.n.playbackRate.value = v; } rapidez = v;
      },
      estrella(v) { if (est === !!v) return; est = !!v; sincroniza(); },
      music(v) { quiere = !!v; sincroniza(); },
      suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
      resume() { if (ctx && ctx.state === 'suspended') ctx.resume().then(sincroniza); else sincroniza(); },
    };
  }
  window.CubeSonido = { crear };
})();
