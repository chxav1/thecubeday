/*
 * Ruleta de la portada (sección #ruleta de main/body.html).
 * Separada de app.js para poder trabajar en ella sin tocar el resto de la portada.
 * app.js la arranca con window.CubeRuleta(e, s, f, r, $e):
 *   e  = querySelector       s = almacenamiento local (get/set/del)
 *   f  = aviso (toast)       r = el usuario prefiere menos movimiento
 *   $e = confeti
 * Premios: array dt (t: texto, ic: icono, win: 1 si es premio, c: color de fondo, f: color del texto, w: probabilidad).
 * Tiempo entre tiradas: mt (en milisegundos).
 * Sonido: Web Audio puro (sin archivos). Botón #rMute junto a la rueda; se recuerda en localStorage "cube_sound".
 * Último premio: localStorage "cube_prize" (para "Ver mi premio" mientras dura la espera).
 */
window.CubeRuleta = function (e, s, f, r, $e) {
"use strict";
const lt={
teq:'<g transform="rotate(-30)"><rect x="-20" y="-8" width="40" height="16" rx="8" fill="#f2b250" stroke="#3e1f1f" stroke-width="3"/><path d="M-8 -8l-4 16M2 -8l-4 16M12 -8l-4 16" stroke="#c9802a" stroke-width="2.5"/><ellipse cx="20" cy="0" rx="4" ry="7" fill="#fff6d6" stroke="#3e1f1f" stroke-width="2"/></g>',
none:'<path d="M-10 -10l20 20M10 -10l-20 20" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
papelon:'<path d="M-12 -14h24l-3 30h-18Z" fill="#e8a400" stroke="#3e1f1f" stroke-width="3" stroke-linejoin="round"/><path d="M-11 -4h22" stroke="#ffd45e" stroke-width="3"/><circle cx="11" cy="-14" r="7" fill="#9be15d" stroke="#3e1f1f" stroke-width="2.5"/><path d="M4 -24l-3 10" stroke="#e21b1b" stroke-width="3" stroke-linecap="round"/>',
pct:'<circle r="17" fill="#ffcf00" stroke="#3e1f1f" stroke-width="3"/><text y="1" text-anchor="middle" dominant-baseline="central" font-family="Unbounded,Arial Black" font-weight="900" font-size="18" fill="#3e1f1f">%</text>',
postre:'<path d="M-17 2h34l-5 14h-24Z" fill="#fbeee0" stroke="#3e1f1f" stroke-width="3" stroke-linejoin="round"/><path d="M-15 2c0-14 30-14 30 0Z" fill="#7a3b1e" stroke="#3e1f1f" stroke-width="3"/><circle cx="0" cy="-12" r="5" fill="#e21b1b" stroke="#3e1f1f" stroke-width="2"/>',
coctel:'<path d="M-17 -14h34L0 6Z" fill="#ff7a3d" stroke="#3e1f1f" stroke-width="3" stroke-linejoin="round"/><path d="M0 6v12m-9 0h18" stroke="#3e1f1f" stroke-width="3" stroke-linecap="round"/><circle cx="13" cy="-15" r="6" fill="#ffcf00" stroke="#3e1f1f" stroke-width="2"/>',
star:'<path d="M0 -17l5 10 11 1.6-8 7.8 1.9 11L0 8.2l-9.9 5.2 1.9-11-8-7.8 11-1.6Z" fill="#ffcf00" stroke="#3e1f1f" stroke-width="2.5" stroke-linejoin="round"/>'};
  // Configuración desde el panel (la trae boot.js en window.CUBE_SITE.ruleta); si no llega, la de siempre
  const R = (window.CUBE_SITE && window.CUBE_SITE.ruleta) || null;
  const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CFG = { premios: null, dias: 3, pausa: '' };
  if (R) {
    if (Number.isFinite(+R.dias)) CFG.dias = Math.max(0, Math.min(60, Math.round(+R.dias)));
    if (R.activa === false) CFG.pausa = R.mensaje_pausa || 'La ruleta está en pausa. Vuelve pronto.';
    if (Array.isArray(R.premios) && R.premios.length >= 2) {
      CFG.premios = R.premios.map((x) => ({
        t: String(x.t || '').slice(0, 40), emoji: String(x.emoji || '').slice(0, 8),
        ic: x.win ? 'star' : 'none', win: x.win ? 1 : 0,
        c: /^#[0-9a-f]{3,8}$/i.test(x.c) ? x.c : '#191a1c', f: /^#[0-9a-f]{3,8}$/i.test(x.f) ? x.f : '#fbeee0',
        w: Math.max(0, +x.w || 0),
      }));
    }
  }
  const ico = (x) => (x.emoji ? `<text y="12" text-anchor="middle" font-size="34">${esc(x.emoji)}</text>` : lt[x.ic] || lt.star);
  let CODIGO = null;
  // Tirada: la decide Supabase (girar) para que los códigos sean válidos y de un solo uso.
  // Sin conexión, se elige aquí con las mismas probabilidades.
  function local() {
    const tot = dt.reduce((a, x) => a + x.w, 0) || 1;
    let t = Math.random() * tot, a = 0;
    for (; a < dt.length && (t -= dt[a].w) > 0; a++);
    return Math.min(a, dt.length - 1);
  }
  function elegir() {
    CODIGO = null;
    const C = window.CUBE_CONFIG;
    if (!R || !C || !C.supabaseUrl || !C.supabaseKey) return Promise.resolve(local());
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 5000);
    return fetch(C.supabaseUrl + '/rest/v1/rpc/girar', {
      method: 'POST', signal: ctl.signal,
      headers: { apikey: C.supabaseKey, Authorization: 'Bearer ' + C.supabaseKey, 'Content-Type': 'application/json' },
      body: '{}',
    }).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((d) => {
      clearTimeout(to);
      if (d && d.pausa) { CFG.pausa = (R && R.mensaje_pausa) || 'La ruleta está en pausa. Vuelve pronto.'; f(CFG.pausa); return -1; }
      if (!d || !Number.isInteger(d.i) || d.i < 0 || d.i >= dt.length) return local();
      CODIGO = d.codigo || null;
      return d.i;
    }).catch(() => { clearTimeout(to); return local(); });
  }
const dt=CFG.premios||[{t:"Tequeños gratis",ic:"teq",win:1,c:"#ff9500",f:"#191a1c",w:.08},{t:"Sin premio",ic:"none",win:0,c:"#191a1c",f:"#e5c6a5",w:.27},{t:"Papelón con limón",ic:"papelon",win:1,c:"#fbeee0",f:"#603b2a",w:.12},{t:"10% de descuento",
ic:"pct",win:1,c:"#603b2a",f:"#fbeee0",w:.1},{t:"Sin premio",ic:"none",win:0,c:"#191a1c",f:"#e5c6a5",w:.27},{t:"Postre gratis",ic:"postre",win:1,c:"#e5c6a5",f:"#191a1c",w:.06},{t:"Maracuyito",ic:"coctel",win:1,c:"#e21b1b",f:"#fbeee0",w:.06},{t:"Casi…",ic:"star",win:0,c:"#3e1f1f",f:"#ff9500",w:.04}],pt=dt.length,ft=360/pt,ut=(e,t=238,a=250)=>{
const o=(e,t)=>[a+t*Math.sin(e*Math.PI/180),a-t*Math.cos(e*Math.PI/180)],[r,n]=o(e*ft,t),[i,s]=o((e+1)*ft,t);return`M${a} ${a}L${r} ${n}A${t} ${t} 0 0 1 ${i} ${s}Z`};(()=>{
  // Dibujo: casillas con brillo y volumen, aro dorado con remaches, bombillas que corren alrededor.
  const C=250,RR=238,
    rgb=(h)=>{let x=String(h).replace("#","");if(x.length===3)x=x.split("").map((c)=>c+c).join("");const n=parseInt(x.slice(0,6),16)||0;return[n>>16&255,n>>8&255,n&255]},
    mix=(h,t,k)=>{const a=rgb(h),b=rgb(t);return"#"+a.map((v,i)=>Math.round(v+(b[i]-v)*k).toString(16).padStart(2,"0")).join("")},
    lum=(h)=>{const x=rgb(h);return(.2126*x[0]+.7152*x[1]+.0722*x[2])/255};
  let a='<svg viewBox="0 0 500 500"><defs><linearGradient id="goldR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4c2"/><stop offset=".25" stop-color="#ffcf00"/><stop offset=".48" stop-color="#a86a00"/><stop offset=".66" stop-color="#ffe066"/><stop offset=".84" stop-color="#c98a00"/><stop offset="1" stop-color="#7a4700"/></linearGradient><radialGradient id="rPeg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fffbe6"/><stop offset=".45" stop-color="#ffcf00"/><stop offset="1" stop-color="#8a5200"/></radialGradient>';
  dt.forEach((e,i)=>{a+=`<radialGradient id="rSeg${i}" gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${RR}"><stop offset="0" stop-color="${mix(e.c,"#ffffff",.26)}"/><stop offset=".55" stop-color="${e.c}"/><stop offset="1" stop-color="${mix(e.c,"#000000",.32)}"/></radialGradient>`});
  a+="</defs>";
  dt.forEach((e,i)=>{a+=`<path d="${ut(i)}" fill="url(#rSeg${i})"/>`});
  a+=`<circle cx="${C}" cy="${C}" r="226" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.5"/></svg><svg class="r-hl" viewBox="0 0 500 500" aria-hidden="true"><path id="rWin" d="" fill="#fff6d6"/></svg><svg viewBox="0 0 500 500" aria-hidden="true">`;
  dt.forEach((e,t)=>{const o=t*ft+ft/2,r=(e=>{if(e.length<11)return[e];const t=e.split(" ");let a=[e],o=1e9;for(let e=1;e<t.length;e++){const r=t.slice(0,e).join(" "),n=t.slice(e).join(" "),i=Math.abs(r.length-n.length);i<o&&(o=i,a=[r,n])}return a})(e.t),n=Math.min(r.length>1||e.t.length>9?14:16,92/(.62*Math.max(...r.map(x=>x.length),1))),
    halo=lum(e.f)>lum(e.c)?mix(e.c,"#000000",.4):mix(e.c,"#ffffff",.4);
    a+=`<g transform="rotate(${o} 250 250)" color="${e.f}"><g transform="translate(250 54)">${ico(e)}</g>`;
    a+=`<text transform="translate(250 124) rotate(-90)" text-anchor="middle" fill="${e.f}" stroke="${halo}" stroke-opacity=".5" stroke-width="3" stroke-linejoin="round" paint-order="stroke" font-size="${n}">${r.map((e,t)=>`<tspan x="0" dy="${t?1.1*n:r.length>1?.45*-n:.35*n}">${esc(e)}</tspan>`).join("")}</text></g>`});
  for(let i=0;i<pt;i++){const g=i*ft*Math.PI/180;a+=`<line x1="${C+56*Math.sin(g)}" y1="${C-56*Math.cos(g)}" x2="${C+RR*Math.sin(g)}" y2="${C-RR*Math.cos(g)}" stroke="url(#goldR)" stroke-width="3.5"/>`}
  a+=`<circle cx="${C}" cy="${C}" r="241" fill="none" stroke="url(#goldR)" stroke-width="11"/><circle cx="${C}" cy="${C}" r="235.5" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="1.5"/><circle cx="${C}" cy="${C}" r="56" fill="none" stroke="url(#goldR)" stroke-width="6"/>`;
  for(let i=0;i<pt;i++){const g=i*ft*Math.PI/180;a+=`<circle cx="${C+241*Math.sin(g)}" cy="${C-241*Math.cos(g)}" r="6.5" fill="url(#rPeg)" stroke="#6b3d00" stroke-width="1.2"/>`}
  const blurBg=`conic-gradient(${dt[pt-1].c} ${(-ft/2).toFixed(2)}deg,${dt.map((x,i)=>`${x.c} ${((i+.5)*ft).toFixed(2)}deg`).join(",")},${dt[0].c} ${(360+ft/2).toFixed(2)}deg)`;
  e("#rWheel").innerHTML=a+"</svg>"+`<div class="r-blur" aria-hidden="true" style="background:${blurBg}"></div>`;
  e("#rFrame").innerHTML=Array.from({length:28},(x,i)=>{const g=i/28*Math.PI*2;return`<i style="left:${50+46.6*Math.sin(g)}%;top:${50-46.6*Math.cos(g)}%;--i:${i}"></i>`}).join("");
  // brillo fijo encima de las casillas, destello de premio y aguja con gema
  const W=e("#rWrap"),wh=e("#rWheel"),P=e("#rPointer");
  if(W&&wh&&!W.querySelector(".r-gloss"))wh.insertAdjacentHTML("afterend",'<div class="r-gloss" aria-hidden="true"></div><div class="r-burst" aria-hidden="true"></div>');
  if(P)P.innerHTML='<svg viewBox="0 0 60 84"><defs><linearGradient id="pinG2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4c2"/><stop offset=".45" stop-color="#ffcf00"/><stop offset="1" stop-color="#9a5a00"/></linearGradient><radialGradient id="pinR" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#ff7a6b"/><stop offset=".55" stop-color="#e21b1b"/><stop offset="1" stop-color="#8f0c0c"/></radialGradient></defs><path d="M30 82 6 34a26 26 0 1 1 48 0Z" fill="url(#pinG2)" stroke="#3e1f1f" stroke-width="3.5" stroke-linejoin="round"/><path d="M30 71 12.5 35a19.5 19.5 0 1 1 35 0Z" fill="url(#pinR)"/><circle cx="30" cy="28" r="8" fill="url(#pinG2)" stroke="#3e1f1f" stroke-width="2"/><ellipse cx="21" cy="21" rx="6" ry="3.2" fill="#fff" opacity=".6" transform="rotate(-35 21 21)"/></svg>';
  e("#rPrizes").innerHTML=dt.filter(e=>e.win).map(e=>`<li><svg viewBox="-24 -24 48 48" aria-hidden="true">${ico(e)}</svg>${esc(e.t)}</li>`).join("");
})();

  /* ───────────── Ajustes de movimiento y sonido (todo aquí, sin números sueltos) ───────────── */
  const M = {
    windup: 0.45,      // s: tirón hacia atrás antes de girar
    windupDeg: 16,     // grados del tirón
    spin: 6.6,         // s: giro principal (power4.out)
    settle: 0.7,       // s: vuelta atrás tras pasarse un poco
    overshoot: 0.07,   // fracción de casilla que se pasa antes de volver
    tension: 1.9,      // s finales con redoble y luces en tensión
    vMax: 1500,        // grados/s que cuentan como "velocidad máxima"
    sway: 3.5,         // grados del balanceo en reposo
    swayDur: 3.2,      // s de un balanceo completo
    toWin: 1000,       // ms entre que para y sale el premio
    toLose: 850,       // ms entre que para y sale "¡Casi!"
    codeLock: 230,     // ms entre letras del código al rodar
    prewarm: 300,      // ms tras parar: se pinta la ventana (aún invisible) para que abra sin tirones
  };
  const VOL = 0.5;     // volumen general (bajo a propósito)
  const MUS = 0.7;     // volumen de la música dentro del general

  const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (x) {} };
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /* ───────────── Animaciones en el compositor (WAAPI) ─────────────
     El momento del premio (aterrizaje + ventana) se anima con element.animate() sobre transform/opacity:
     el navegador las corre en el compositor y siguen a 60 fps aunque el hilo principal vaya cargado
     (cubo 3D, físicas, scroll...). Las curvas son las mismas de GSAP, muestreadas en linear(). */
  const LIN = !!(window.CSS && CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)'));
  const EZ_OLD = { back: 'cubic-bezier(.34,1.56,.64,1)', elastic: 'cubic-bezier(.34,1.56,.64,1)', bounce: 'ease-out', power1: 'cubic-bezier(.5,1,.89,1)', power2: 'cubic-bezier(.33,1,.68,1)', power3: 'cubic-bezier(.22,1,.36,1)', sine: 'cubic-bezier(.37,0,.63,1)' };
  const EZ = {};
  function ez(n) {
    if (EZ[n]) return EZ[n];
    if (!LIN) return (EZ[n] = /\.in\b/.test(n) ? 'cubic-bezier(.32,0,.67,0)' : EZ_OLD[n.split('.')[0]] || 'ease-out');
    const fn = gsap.parseEase(n), N = /elastic|bounce/.test(n) ? 90 : 36, p = [];
    for (let i = 0; i <= N; i++) p.push(+fn(i / N).toFixed(4));
    return (EZ[n] = `linear(${p.join(',')})`);
  }
  // kf: fotogramas; d/at en segundos; devuelve la animación (o null si el navegador no tiene WAAPI)
  const wa = (el, kf, d, at, e, fill) => (el && el.animate ? el.animate(kf, { duration: d * 1000, delay: (at || 0) * 1000, easing: ez(e || 'power1.out'), fill: fill || 'none' }) : null);

  /* ───────────── Sonido: solo Web Audio, arranca con el toque del usuario ───────────── */
  const SFX = (() => {
    let ac = null, out = null, nz = null, bus = null, seq = null, dr = null, lastTick = 0, bpm = 96;
    let on = s.get('cube_sound', true) !== false;
    function ctx() {
      if (!ac) {
        const A = window.AudioContext || window.webkitAudioContext;
        if (!A) return null;
        try { ac = new A(); } catch (x) { return null; }
        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 4;
        out = ac.createGain(); out.gain.value = on ? VOL : 0;
        out.connect(comp).connect(ac.destination);
        nz = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = nz.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      return ac;
    }
    const ok = () => on && ac && ac.state !== 'closed';
    const now = () => (ac ? ac.currentTime : 0);
    // nota con envolvente; o = { to: deslizar a Hz, gl: tiempo del deslizado, lp: filtro, det: desafinar, a: ataque, dest }
    function tone(fq, t, d, v, tp, o) {
      if (!ok()) return null;
      o = o || {};
      const os = ac.createOscillator(), g = ac.createGain();
      os.type = tp || 'sine';
      os.frequency.setValueAtTime(fq, t);
      if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + (o.gl || d));
      if (o.det) os.detune.value = o.det;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + (o.a || 0.004));
      g.gain.exponentialRampToValueAtTime(1e-4, t + d);
      let n = os;
      if (o.lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; fl.Q.value = o.q || 0.7; os.connect(fl); n = fl; }
      n.connect(g).connect(o.dest || out);
      os.start(t); os.stop(t + d + 0.05);
      return os;
    }
    function noise(t, d, v, type, fq, o) {
      if (!ok()) return;
      o = o || {};
      const src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = nz; src.loop = d > 0.4;
      fl.type = type || 'highpass'; fl.frequency.setValueAtTime(fq || 6000, t); fl.Q.value = o.q || 1;
      if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + d);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + (o.a || 0.002));
      g.gain.exponentialRampToValueAtTime(1e-4, t + d);
      src.connect(fl).connect(g).connect(o.dest || out);
      src.start(t, Math.random() * 0.4); src.stop(t + d + 0.05);
    }
    // Música de fiesta en Do (I–IV–V–IV): bombo, bajo de cumbia, montuno, melodía de tragaperras, clave 3-2 y maraca.
    const PROG = [[48, 60, 64, 67], [53, 60, 65, 69], [55, 62, 67, 71], [53, 60, 65, 69]];
    const MONT = [1, -1, 3, -1, 2, -1, 3, 2, -1, 1, -1, 3, -1, 2, 3, -1];
    const BASS = { 0: 0, 6: 0, 8: 7, 12: 12, 14: 7 };
    const LEAD = [
      [79, -1, -1, 76, -1, -1, 79, -1, 84, -1, -1, -1, 79, -1, 76, -1],
      [81, -1, -1, 77, -1, -1, 81, -1, 84, -1, -1, -1, 81, -1, 77, -1],
      [83, -1, -1, 79, -1, -1, 83, -1, 86, -1, -1, -1, 83, -1, 79, -1],
      [81, -1, -1, 77, -1, -1, 72, -1, 77, -1, 79, -1, 81, -1, -1, -1],
    ];
    const CLAVE = [0, 6, 12, 20, 24];
    function step(i, t) {
      const bar = Math.floor(i / 16) % 4, k = i % 16, ch = PROG[bar], sp = 60 / bpm / 4, dest = bus;
      if (k === 0 || k === 8) tone(120, t, 0.16, 0.3, 'sine', { to: 45, gl: 0.12, dest });
      if (BASS[k] !== undefined) tone(midi(ch[0] + BASS[k]), t, sp * 1.7, 0.08, 'square', { lp: 650, dest });
      if (MONT[k] >= 0) tone(midi(ch[MONT[k]] + 12), t, 0.13, 0.05, 'triangle', { dest });
      if (LEAD[bar][k] >= 0) tone(midi(LEAD[bar][k]), t, Math.min(0.16, sp * 1.8), 0.022, 'square', { lp: 3200, dest });
      if (CLAVE.includes(i % 32)) { tone(2500, t, 0.05, 0.05, 'sine', { dest }); tone(1650, t, 0.04, 0.025, 'sine', { dest }); }
      if (k % 2 === 0) noise(t, 0.035, k % 4 === 2 ? 0.045 : 0.02, 'highpass', 7000, { dest });
    }
    function sched() {
      if (!seq || !ac) return;
      const n = ac.currentTime;
      if (seq.t < n - 0.2) seq.t = n + 0.02; // pestaña en segundo plano: no recuperar notas atrasadas
      while (seq.t < n + 0.12) { step(seq.i++, seq.t); seq.t += 60 / bpm / 4; }
    }
    return {
      unlock: ctx,
      get on() { return on; },
      time: now,
      toggle() {
        on = !on; s.set('cube_sound', on);
        if (on) { ctx(); if (out) out.gain.setTargetAtTime(VOL, now(), 0.05); this.coin(); }
        else if (out) out.gain.setTargetAtTime(0, now(), 0.03);
        return on;
      },
      // tempo según la velocidad de la rueda (0..1)
      tempo(v) { bpm = 84 + 104 * Math.sqrt(Math.max(0, Math.min(1, v))); },
      musicStart() {
        if (r || seq || !ctx()) return;
        const t = now();
        bus = ac.createGain(); bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(MUS, t + 0.35); bus.connect(out);
        seq = { i: 0, t: t + 0.04, id: setInterval(sched, 25) };
        sched();
      },
      musicStop(fade) {
        if (!seq) return;
        clearInterval(seq.id); seq = null;
        const g = bus, t = now(); fade = fade || 0.3;
        g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade);
        setTimeout(() => { try { g.disconnect(); } catch (x) {} }, fade * 1000 + 600);
      },
      // redoble de suspense para el último segundo largo
      droneStart(d) {
        if (r || dr || !ok()) return;
        const t = now(); d = d || M.tension;
        const g = ac.createGain(), fl = ac.createBiquadFilter(), trem = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.5);
        fl.type = 'lowpass'; fl.Q.value = 5; fl.frequency.setValueAtTime(240, t); fl.frequency.exponentialRampToValueAtTime(1500, t + d);
        lfo.frequency.setValueAtTime(6, t); lfo.frequency.linearRampToValueAtTime(14, t + d); lg.gain.value = 0.45;
        lfo.connect(lg).connect(trem.gain);
        const os = [55, 55.5, 110.4].map((fq) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fq; o.connect(fl); o.start(t); return o; });
        const rs = ac.createOscillator(), rg = ac.createGain(); rs.frequency.setValueAtTime(330, t); rs.frequency.exponentialRampToValueAtTime(880, t + d); rg.gain.value = 0.25; rs.connect(rg).connect(trem); rs.start(t);
        fl.connect(trem).connect(g).connect(out); lfo.start(t);
        dr = { g, os: os.concat([rs, lfo]) };
      },
      droneStop() {
        if (!dr) return;
        const t = now(), x = dr; dr = null;
        x.g.gain.cancelScheduledValues(t); x.g.gain.setValueAtTime(x.g.gain.value, t); x.g.gain.linearRampToValueAtTime(0, t + 0.08);
        x.os.forEach((o) => { try { o.stop(t + 0.12); } catch (y) {} });
      },
      // clic de cada clavija; x = 0 rápido … 1 lento (más presente al final)
      tick(x) {
        if (!ok()) return;
        const t = now();
        if (t - lastTick < 0.028) return;
        lastTick = t;
        noise(t, 0.018, 0.04 + 0.08 * x, 'bandpass', 3200, { q: 2 });
        tone(1500 - 300 * x, t, 0.045, 0.04 + 0.07 * x, 'triangle', { to: 650, gl: 0.04 });
      },
      whoosh() { if (!ok()) return; noise(now(), 0.6, 0.09, 'bandpass', 300, { to: 2600, q: 1.4, a: 0.3 }); },
      land() { if (!ok()) return; const t = now(); tone(150, t, 0.3, 0.28, 'sine', { to: 42 }); noise(t, 0.14, 0.08, 'lowpass', 900); },
      coin(t0) {
        if (!ok()) return;
        const t = t0 || now();
        tone(988, t, 0.08, 0.045, 'square', { lp: 5000 }); tone(1319, t + 0.075, 0.35, 0.045, 'square', { lp: 5000 });
      },
      roll() { if (!ok()) return; tone(1800 + Math.random() * 600, now(), 0.025, 0.018, 'square', { lp: 4000 }); },
      lock(i) { if (!ok()) return; const t = now(); tone(midi(79 + [0, 2, 4, 7, 9, 12][i % 6]), t, 0.22, 0.06, 'triangle'); tone(midi(91 + [0, 2, 4, 7, 9, 12][i % 6]), t, 0.12, 0.02, 'sine'); },
      // gran premio: arpegio de metales + acorde + platillo + lluvia de campanitas.
      // at = instante (reloj de audio) en que suena; part = 'brass' | 'bells' para crear los nodos en dos tandas
      // y programarlos por adelantado (así el fotograma del premio no paga ~130 nodos de golpe).
      fanfare(at, part) {
        if (!ok()) return;
        const t = Math.max(at || 0, now() + 0.02);
        if (part !== 'bells') {
          const brass = (m, t0, d, v) => [-8, 8].forEach((det) => tone(midi(m), t0, d, v, 'sawtooth', { lp: 2600, det, a: 0.02 }));
          [72, 76, 79, 84].forEach((m, i) => brass(m, t + i * 0.11, i < 3 ? 0.2 : 1.2, 0.045));
          [60, 64, 67, 72].forEach((m) => brass(m, t + 0.33, 1.2, 0.022));
          tone(95, t + 0.33, 0.4, 0.3, 'sine', { to: 40 });
          noise(t + 0.33, 1.5, 0.06, 'highpass', 5200);
        }
        if (part === 'brass') return;
        const pent = [84, 86, 88, 91, 93, 96, 98, 100];
        for (let i = 0; i < 20; i++) {
          const tt = t + 0.45 + Math.random() * 1.8, m = pent[Math.floor(Math.random() * pent.length)];
          tone(midi(m), tt, 0.55, 0.022, 'sine'); tone(midi(m) * 2.76, tt, 0.25, 0.007, 'sine');
        }
      },
      // "oh…" suave (voz sintetizada con dos formantes) y un "ta-dán" que invita a volver
      sting() {
        if (!ok()) return;
        const t = now() + 0.02, src = ac.createOscillator(), g = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain();
        src.type = 'sawtooth'; src.frequency.setValueAtTime(300, t); src.frequency.exponentialRampToValueAtTime(205, t + 0.6);
        vib.frequency.value = 5.5; vg.gain.value = 5; vib.connect(vg).connect(src.frequency);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.06); g.gain.exponentialRampToValueAtTime(1e-4, t + 0.75);
        [[480, 7, 1], [820, 9, 0.5]].forEach(([fq, q, v]) => {
          const b = ac.createBiquadFilter(), bg = ac.createGain();
          b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = q; bg.gain.value = v;
          src.connect(b).connect(bg).connect(g);
        });
        g.connect(out); src.start(t); vib.start(t); src.stop(t + 0.8); vib.stop(t + 0.8);
        tone(midi(72), t + 0.85, 0.25, 0.05, 'triangle'); tone(midi(79), t + 1.0, 0.45, 0.05, 'triangle');
      },
    };
  })();

  /* ───────────── Estado y piezas ───────────── */
  const mt = 864e5 * CFG.dias; /* días entre tiradas (panel; 3 por defecto) */
  if (location.hash === '#reset-ruleta') { s.del('cube_spin'); s.del('cube_review'); s.del('cube_prize'); }
  const yt = e('#rs1'), bt = e('#rs2'), wt = e('#rSpin'), vt = e('#rLock'), hub = e('#rHub');
  const W = e('#rWrap'), wheel = e('#rWheel'), ptr = e('#rPointer'), hlPath = e('#rWin'), hl = wheel.querySelector('.r-hl'), frame = e('#rFrame');
  const blur = wheel.querySelector('.r-blur'), bulbs = Array.from(frame.children);
  let xt, Mt = 0, $t = false, sway = null, vis = false, landFx = [];

  // Botón de sonido junto a la rueda y "Ver mi premio" bajo el aviso de espera
  W.insertAdjacentHTML('beforeend', '<button class="r-mute" id="rMute" type="button"></button><div class="r-callout" aria-hidden="true"></div>');
  vt.insertAdjacentHTML('afterend', '<button class="r-mine" id="rMine" type="button" hidden>Ver mi premio</button>');
  const mute = e('#rMute'), mine = e('#rMine'), callout = W.querySelector('.r-callout');
  const ICON_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const ICON_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function paintMute() {
    mute.innerHTML = SFX.on ? ICON_ON : ICON_OFF;
    mute.setAttribute('aria-pressed', String(!SFX.on));
    mute.setAttribute('aria-label', SFX.on ? 'Silenciar la ruleta' : 'Activar el sonido de la ruleta');
    mute.title = SFX.on ? 'Sonido activado' : 'Sonido desactivado';
  }
  paintMute();
  mute.addEventListener('click', () => { SFX.toggle(); paintMute(); if (!r) gsap.fromTo(mute, { scale: 0.8 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' }); });

  /* Tiempo hasta la próxima tirada */
  const left = () => s.get('cube_spin', 0) + mt - Date.now();
  function fmt(ms) {
    const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4), x = Math.floor(ms % 6e4 / 1e3), p = (n) => String(n).padStart(2, '0');
    return d ? `${d} d ${h} h ${p(m)} min` : h ? `${h} h ${p(m)} min ${p(x)} s` : `${m} min ${p(x)} s`;
  }
  const prize = () => { const p = s.get('cube_prize', null); return p && p.at === s.get('cube_spin', 0) && left() > 0 ? p : null; };

  function kt() {
    if (CFG.pausa) { clearInterval(xt); bt.classList.remove('done'); wt.disabled = !0; vt.hidden = !1; vt.textContent = CFG.pausa; mine.hidden = true; return; }
    const rev = s.get('cube_review', !1), t = left();
    yt.classList.toggle('done', !!rev); clearInterval(xt);
    if (t > 0) {
      bt.classList.add('done'); wt.disabled = !0; vt.hidden = !1;
      const u = () => { const t = left(); if (t <= 0) return kt(); vt.innerHTML = `Vuelve en <b>${fmt(t)}</b> para otra tirada.`; };
      u(); xt = setInterval(u, 1e3);
      mine.hidden = !prize();
    } else { bt.classList.remove('done'); vt.hidden = !0; wt.disabled = !rev; mine.hidden = true; }
  }
  e('#rReview').addEventListener('click', () => setTimeout(() => { s.set('cube_review', !0); kt(); f('Gracias por la reseña. Ya puedes girar.'); }, 900));
  mine.addEventListener('click', () => { const p = prize(); if (p && dt[p.i]) show(dt[p.i], p.c, true); });

  /* Reposo: la rueda se balancea mientras se ve (anima a tocarla) */
  function idle(go) {
    if (sway) { sway.kill(); sway = null; }
    if (!go || r || $t || !vis || e('#rModal').classList.contains('open')) return;
    sway = gsap.to(wheel, {
      rotation: Mt + M.sway, duration: M.swayDur / 2, ease: 'sine.inOut',
      onComplete() { sway = gsap.fromTo(wheel, { rotation: Mt + M.sway }, { rotation: Mt - M.sway, duration: M.swayDur, ease: 'sine.inOut', yoyo: true, repeat: -1 }); },
    });
  }
  if ('IntersectionObserver' in window) new IntersectionObserver((en) => { vis = en[0].isIntersecting; idle(vis); }, { threshold: 0.2 }).observe(W);

  /* Luces del aro movidas por la propia rueda: aceleran y frenan con ella */
  let lph = 0, lon = -1;
  function lights(adv) {
    lph += adv;
    const k = Math.floor(lph) % 4;
    if (k === lon) return;
    lon = k;
    bulbs.forEach((b, i) => { const d = (i - k + 400) % 4; b.classList.toggle('on', d === 0); b.classList.toggle('tr', d === 3); });
  }
  function lightsOff() { frame.classList.remove('drive'); bulbs.forEach((b) => b.classList.remove('on', 'tr')); lon = -1; }

  function pop(txt) {
    if (r) return;
    callout.textContent = txt;
    // entra (0,45 s back.out), se queda 0,55 s y sale (0,35 s power2.in)
    const T = 1.35;
    wa(callout, [
      { offset: 0, opacity: 0, transform: 'rotate(-12deg) scale(.3)', easing: ez('back.out(3)') },
      { offset: 0.45 / T, opacity: 1, transform: 'rotate(-6deg) scale(1)' },
      { offset: 1 / T, opacity: 1, transform: 'rotate(-6deg) scale(1)', easing: ez('power2.in') },
      { offset: 1, opacity: 0, transform: 'rotate(-6deg) scale(1.25)' },
    ], T, 0, 'none');
  }

  // "¡Casi!": si la casilla de al lado es un premio, se para pegada a ese borde. El resultado no cambia.
  const nm = (x) => { const n = dt.length; if (!dt[x].win && Math.random() < 0.7) { if (dt[(x - 1 + n) % n].win) return 0.4 * ft; if (dt[(x + 1) % n].win) return -0.4 * ft; } return gsap.utils.random(-0.32 * ft, 0.32 * ft); };
  const nearPrize = (x) => { const n = dt.length, a = dt[(x - 1 + n) % n], b = dt[(x + 1) % n]; return a.win ? a : b.win ? b : null; };

  /* ───────────── Tirada ───────────── */
  function Et() {
    if ($t) return;
    if (wt.disabled) {
      if (!s.get('cube_review', !1) && !CFG.pausa) { f('Primero deja tu reseña en Google'); gsap.fromTo(yt, { x: -10 }, { x: 0, duration: 0.6, ease: 'elastic.out(1,.3)' }); }
      else if (left() > 0 && !CFG.pausa) { f(`Vuelve en ${fmt(left())} para otra tirada`); if (!r) gsap.fromTo(ptr, { rotation: -18 }, { rotation: 0, duration: 0.7, ease: 'elastic.out(1,.3)' }); }
      return;
    }
    $t = !0; wt.disabled = !0;
    SFX.unlock(); SFX.whoosh(); buzz(15);
    idle(false); gsap.killTweensOf(wheel);
    const from = gsap.getProperty(wheel, 'rotation');
    landFx.forEach((x) => x && x.cancel()); landFx = [];
    W.classList.remove('won', 'near', 'tension');
    W.classList.add('spinning');
    // Anticipación: la rueda se carga hacia atrás y el conjunto se encoge un poco
    const wind = new Promise((ok) => {
      if (r) return ok();
      gsap.fromTo(W, { scale: 1 }, { scale: 0.95, duration: M.windup * 0.6, yoyo: true, repeat: 1, ease: 'power2.inOut' });
      gsap.to(wheel, { rotation: from - M.windupDeg, duration: M.windup, ease: 'power2.out', onComplete: ok });
      gsap.to(ptr, { rotation: 14, duration: M.windup, ease: 'power2.out' });
    });
    Promise.all([elegir(), wind]).then(([a]) => {
      if (a < 0) { $t = !1; W.classList.remove('spinning'); gsap.to(wheel, { rotation: Mt, duration: 0.5 }); gsap.to(ptr, { rotation: 0, duration: 0.3 }); kt(); idle(true); return; }
      spin(a);
    });
  }

  function spin(a) {
    const start = gsap.getProperty(wheel, 'rotation');
    const o = Mt - Mt % 360 + 3240 + (360 - (a * ft + ft / 2)) + nm(a);
    const ov = r ? 0 : M.overshoot * ft, dist = o + ov - start, dur = r ? 0.2 : M.spin;
    const win = !!dt[a].win, code = win ? CODIGO || Tt() : null;
    prepare(dt[a], code, false, a); // la ventana del resultado se monta en ratos libres mientras gira
    let seg = Math.floor(start / ft), last = performance.now(), tense = false;
    if (!r) { frame.classList.add('drive'); SFX.musicStart(); }
    gsap.to(ptr, { rotation: 0, duration: 0.25, ease: 'back.out(3)' });
    gsap.to(wheel, {
      rotation: o + ov, duration: dur, ease: 'power4.out',
      onUpdate() {
        const p = this.progress(), t = performance.now(), dts = Math.min(0.1, (t - last) / 1000);
        last = t;
        // velocidad exacta de power4.out: d/dp (1-(1-p)^4) = 4(1-p)^3
        const v = Math.min(1, Math.abs(dist) * 4 * Math.pow(1 - p, 3) / dur / M.vMax);
        if (!r) {
          blur.style.opacity = v > 0.3 ? Math.min(0.85, (v - 0.3) * 1.7).toFixed(3) : '0';
          lights(dts * (3 + 30 * v));
          SFX.tempo(v);
          if (!tense && dur * (1 - p) < M.tension) { tense = true; W.classList.add('tension'); SFX.musicStop(0.9); SFX.droneStart(M.tension); }
        }
        const rot = gsap.getProperty(wheel, 'rotation'), sg = Math.floor(rot / ft);
        if (sg !== seg) {
          seg = sg;
          SFX.tick(1 - v);
          if (v < 0.3) buzz(8);
          if (!r) gsap.fromTo(ptr, { rotation: -(8 + 22 * (1 - v)) }, { rotation: 0, duration: 0.1 + 0.3 * (1 - v), ease: 'back.out(3)', overwrite: true });
        }
      },
      onComplete() { gsap.to(wheel, { rotation: o, duration: r ? 0 : M.settle, ease: 'power2.inOut', onComplete: land }); },
    });

    function land() {
      Mt = o; $t = !1;
      blur.style.opacity = '0'; lightsOff();
      W.classList.remove('tension', 'spinning');
      SFX.musicStop(0.2); SFX.droneStop(); SFX.land();
      hlPath.setAttribute('d', ut(a));
      const hla = hl.animate ? hl.animate([{ opacity: 0 }, { opacity: 0.35 }], { duration: 300, iterations: 8, direction: 'alternate', easing: ez('sine.inOut') }) : null;
      landFx = [hla];
      if (!r) {
        // pequeño terremoto al aterrizar + la aguja da un latigazo
        landFx.push(wa(W, [{ transform: 'translate(-9px,4px)' }, { transform: 'translate(0px,0px)' }], 0.8, 0, 'elastic.out(1.2,.22)'));
        landFx.push(wa(ptr, [{ transform: 'rotate(-26deg)' }, { transform: 'rotate(0deg)' }], 0.9, 0, 'elastic.out(1.1,.3)'));
      }
      W.classList.add(win ? 'won' : 'near');
      const at = Date.now();
      s.set('cube_spin', at);
      if (win) { s.set('cube_prize', { i: a, t: dt[a].t, c: code, at }); SFX.coin(); buzz([40, 60, 40, 60, 140]); pop('¡Premio!'); }
      else { buzz(35); pop(nearPrize(a) ? '¡Casi!' : '¡Uy!'); }
      kt();
      const wait = win ? M.toWin : M.toLose;
      landed(win, wait);
      setTimeout(() => show(dt[a], code, false, a), wait);
    }
  }
  wt.addEventListener('click', Et);
  hub.addEventListener('click', Et);
  const Tt = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let t = ''; for (let i = 0; i < 5; i++) t += A[Math.floor(32 * Math.random())]; return 'CUBE-' + t; };

  /* ───────────── Ventana del resultado ───────────── */
  // Rendimiento: en cuanto se sabe el resultado (al empezar a girar) se monta la ventana, se mide, se pintan
  // rayos/destello, se preparan las formas del confeti y la línea de tiempo en pausa, todo en ratos libres.
  // Al aterrizar se programa la fanfarria y se pinta la ventana invisible; al ganar solo queda darle a play.
  const MD = e('#rModal'), card = e('#rmCard'), kick = e('#rmKicker'), ttl = e('#rmTitle'), txt = e('#rmText'), codeEl = e('#rmCode'), fine = e('#rmFine'), closeB = e('#rmClose');
  MD.insertAdjacentHTML('afterbegin', '<div class="rm-rays" aria-hidden="true"><canvas></canvas></div><canvas class="rm-flash" aria-hidden="true"></canvas><canvas class="rm-fx" aria-hidden="true"></canvas>');
  card.insertAdjacentHTML('afterbegin', '<i class="rm-shine" aria-hidden="true"></i>');
  card.querySelector('.rm-logo').insertAdjacentHTML('afterend', '<div class="rm-prize" id="rmPrize" aria-hidden="true" hidden></div>');
  codeEl.insertAdjacentHTML('afterend', '<button class="rm-copy" id="rmCopy" type="button" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>Copiar código</span></button><p class="rm-staff" id="rmStaff" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm-7 17c0-3.6 3.1-6 7-6s7 2.4 7 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>Enséñaselo al personal</p><div class="rm-next" id="rmNext" hidden></div>');
  const prizeEl = e('#rmPrize'), copyB = e('#rmCopy'), staff = e('#rmStaff'), next = e('#rmNext');
  const rays = MD.querySelector('.rm-rays'), raysCv = rays.firstChild, flash = MD.querySelector('.rm-flash');
  let tl = null, rollId = 0, nextId = 0, shownCode = '', PR = null, codeRl = [], codeFin = [], anims = [];

  // Gama del aparato: en móviles se recortan algo las partículas y la resolución del canvas (a la vista, igual)
  const TIER = (() => {
    const hc = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4, dpr = window.devicePixelRatio || 1;
    const touch = matchMedia('(pointer: coarse)').matches;
    const k = hc <= 2 || mem <= 2 ? 0.6 : touch || hc <= 4 ? 0.8 : 1;
    return { k, dpr: Math.min(k < 0.7 ? 1.25 : touch ? 1.5 : 2, dpr) };
  })();
  const nP = (n) => Math.max(4, Math.round(n * TIER.k));

  // Cola de trabajo en ratos libres (una tarea corta por hueco; flush() lo termina todo si hace falta ya)
  const idleQ = [];
  let idleId = 0;
  const ric = window.requestIdleCallback ? (fn) => requestIdleCallback(fn, { timeout: 200 }) : (fn) => setTimeout(fn, 34);
  function drain() { idleId = 0; const fn = idleQ.shift(); if (fn) fn(); if (idleQ.length) idleId = ric(drain); }
  function later(fn) { idleQ.push(fn); if (!idleId) idleId = ric(drain); }
  function flush() { while (idleQ.length) idleQ.shift()(); }

  // Monedas y destellos en canvas: sprites pintados una vez, un solo bucle rAF, partículas reutilizadas (sin basura por fotograma)
  const FX = (() => {
    const cv = MD.querySelector('.rm-fx'), cx = cv.getContext('2d'), RS = 13; // RS: radio máximo de una partícula
    const P = []; // reserva de partículas; las vivas son P[0..cnt)
    let cnt = 0, raf = 0, w = 0, h = 0, d = 1, prev = 0, half = 0, coinS = null, sparkS = null, sparkS2 = null;
    function sprite(draw) {
      const c = document.createElement('canvas'), n = Math.ceil(2 * RS * d) + 2, g = c.getContext('2d');
      c.width = c.height = n; half = n / 2; g.setTransform(d, 0, 0, d, half, half); draw(g); return c;
    }
    function sprites() {
      coinS = sprite((g) => {
        g.fillStyle = '#a86a00'; g.beginPath(); g.arc(0, 0, RS, 0, 6.283); g.fill();
        g.fillStyle = '#ffcf00'; g.beginPath(); g.arc(0, 0, RS * 0.78, 0, 6.283); g.fill();
        g.fillStyle = '#fff4c2'; g.beginPath(); g.arc(-RS * 0.25, -RS * 0.3, RS * 0.25, 0, 6.283); g.fill();
      });
      const star = (col) => sprite((g) => {
        const k = RS; g.fillStyle = col;
        g.beginPath(); g.moveTo(0, -k); g.lineTo(k * 0.22, -k * 0.22); g.lineTo(k, 0); g.lineTo(k * 0.22, k * 0.22); g.lineTo(0, k); g.lineTo(-k * 0.22, k * 0.22); g.lineTo(-k, 0); g.lineTo(-k * 0.22, -k * 0.22); g.closePath(); g.fill();
      });
      sparkS = star('#fff6d6'); sparkS2 = star('#ffd94d');
    }
    function size() {
      const nd = TIER.dpr;
      if (w === innerWidth && h === innerHeight && d === nd && coinS) return;
      if (d !== nd || !coinS) { d = nd; sprites(); }
      w = innerWidth; h = innerHeight; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    }
    function add(x, y, n, ang, spread, pow) {
      if (!coinS) size();
      for (let i = 0; i < n; i++) {
        const p = P[cnt] || (P[cnt] = {}), a = ang + (Math.random() - 0.5) * spread, sp = pow * (0.55 + Math.random() * 0.6);
        p.c = Math.random() < 0.68; p.x = x; p.y = y; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
        p.rad = 6 + Math.random() * 7; p.ph = Math.random() * 6; p.spn = 0.12 + Math.random() * 0.22; p.life = 0; p.max = 150 + Math.random() * 90;
        cnt++;
      }
      if (!raf) { prev = 0; cv.style.visibility = 'visible'; raf = requestAnimationFrame(loop); }
    }
    // sin partículas el canvas (pantalla completa) se oculta: una capa menos que componer en cada fotograma
    function off() { cv.style.visibility = 'hidden'; cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); }
    function loop(ts) {
      const k = prev ? Math.min(3, (ts - prev) / 16.67) : 1, dmp = Math.pow(0.99, k); // igual de rápido a 60 y a 120 Hz
      prev = ts;
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1;
      cx.clearRect(0, 0, cv.width, cv.height);
      let n = 0;
      for (let i = 0; i < cnt; i++) {
        const p = P[i];
        p.life += k; p.vy += 0.3 * k; p.vx *= dmp; p.x += p.vx * k; p.y += p.vy * k; p.ph += p.spn * k;
        if (p.c) { // moneda que da vueltas (se estrecha en X)
          const s = p.rad / RS; // el sprite ya está a la densidad del canvas
          cx.globalAlpha = 1;
          cx.setTransform(s * (Math.abs(Math.cos(p.ph)) * 0.9 + 0.1), 0, 0, s, p.x * d, p.y * d);
          cx.drawImage(coinS, -half, -half);
        } else { // destello que late
          const s = Math.max(0.01, p.rad * (0.6 + 0.4 * Math.sin(p.ph * 3)) / RS);
          cx.globalAlpha = 0.55 + 0.45 * Math.sin(p.ph * 2);
          cx.setTransform(s, 0, 0, s, p.x * d, p.y * d);
          cx.drawImage(p.rad > 9 ? sparkS : sparkS2, -half, -half);
        }
        if (p.y < h + 40 && p.life < p.max) { if (n !== i) { P[i] = P[n]; P[n] = p; } n++; }
      }
      cnt = n;
      raf = cnt ? requestAnimationFrame(loop) : 0;
      if (!raf) off();
    }
    return {
      size,
      burst(x, y) { add(x, y, nP(40), -Math.PI / 2, Math.PI * 1.5, 15); },
      cannons() { add(0, h, nP(18), -Math.PI / 3, 0.5, 21); add(w, h, nP(18), -Math.PI * 2 / 3, 0.5, 21); },
      stop() { cancelAnimationFrame(raf); raf = 0; cnt = 0; off(); },
    };
  })();

  // Rayos y destello del fondo pintados una vez en canvas pequeños que el compositor escala y gira
  // (antes: conic-gradient con máscara de 150vmax, ~3600 px de textura en un móvil, rasterizada al ganar).
  let bgKey = '';
  function paintBg() {
    const vw = innerWidth, vh = innerHeight, key = vw + 'x' + vh;
    if (key === bgKey) return;
    bgKey = key;
    // rayos: 24 cuñas de 6° cada 15° (empezando arriba) con la máscara radial horneada (opaco al 10 %, nada en el borde)
    const S = Math.min(TIER.k < 1 ? 1024 : 1400, Math.round(1.0607 * Math.max(vw, vh) * (window.devicePixelRatio || 1)));
    if (raysCv.width !== S) {
      raysCv.width = raysCv.height = S;
      const g = raysCv.getContext('2d'), R = S / 2, D = Math.PI / 180;
      g.fillStyle = 'rgba(255,207,0,.24)'; g.beginPath();
      for (let i = 0; i < 24; i++) { const a0 = (-90 + i * 15) * D; g.moveTo(R, R); g.arc(R, R, R * 1.5, a0, a0 + 6 * D); g.closePath(); }
      g.fill();
      const m = g.createRadialGradient(R, R, 0, R, R, R);
      m.addColorStop(0.1, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalCompositeOperation = 'destination-in'; g.fillStyle = m; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'source-over';
    }
    // destello: degradado suave, basta 1/3 de resolución
    const fw = Math.ceil(vw / 3), fh = Math.ceil(vh / 3), g = flash.getContext('2d'), rr = Math.hypot(fw, fh) / 2;
    flash.width = fw; flash.height = fh;
    const f = g.createRadialGradient(fw / 2, fh / 2, 0, fw / 2, fh / 2, rr);
    f.addColorStop(0, '#fff'); f.addColorStop(0.35, '#fff6d6'); f.addColorStop(0.75, 'rgba(255,246,214,0)');
    g.fillStyle = f; g.fillRect(0, 0, fw, fh);
  }

  // Confeti: el mismo que el de la portada ($e), con las formas de emoji creadas de antemano
  // y el worker de canvas-confetti ya arrancado; así el disparo no bloquea el fotograma del premio.
  const EMO = ['🫓', '🧀', '🥑', '🌽', '🍹', '🥟'], CCOL = ['#ffcf00', '#0033ff', '#e21b1b', '#fbeee0', '#ff9500'];
  let shapes = null, shapesN = 0, cWarm = false;
  function warmShape() {
    const C = window.confetti;
    if (!C || !C.shapeFromText || shapesN >= EMO.length) return;
    shapes = shapes || [];
    try { shapes.push(C.shapeFromText({ text: EMO[shapesN], scalar: 2.4 })); } catch (x) {}
    shapesN++;
  }
  function warmCannon() { if (cWarm || r || !window.confetti) return; cWarm = true; try { window.confetti({ particleCount: 0, zIndex: 300 }); } catch (x) {} }
  function confettiEmoji(o, n) {
    const C = window.confetti;
    if (!C) return $e(o, n);
    if (r) return;
    while (shapesN < EMO.length) warmShape();
    if (shapes && shapes.length) C({ shapes, scalar: 2.4, particleCount: nP(n), spread: 100, startVelocity: 45, origin: o, zIndex: 300, ticks: 220, gravity: 1 });
  }
  function confettiColor(o) { if (window.confetti && !r) window.confetti({ particleCount: nP(90), spread: 120, startVelocity: 50, origin: o, colors: CCOL, zIndex: 300 }); }

  const letters = (t) => `<span class="rm-sr">${esc(t)}</span><span aria-hidden="true">${Array.from(t).map((c) => `<span class="rm-l">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('')}</span>`;
  const RA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  // Código con las letras finales escondidas detrás de letras al azar (se monta al preparar)
  function codeMarkup(code) {
    const cut = code.lastIndexOf('-');
    codeEl.innerHTML = `<i class="rm-ping" aria-hidden="true"></i><span class="rm-sr">${esc(code)}</span><span class="rm-chs" aria-hidden="true">${Array.from(code).map((c, i) => `<span class="rm-ch${i > cut ? ' rl' : ''}">${esc(c)}</span>`).join('')}</span>`;
    codeRl = Array.from(codeEl.querySelectorAll('.rl')); codeFin = codeRl.map((x) => x.textContent);
    if (!r) codeRl.forEach((x) => { x.textContent = RA[Math.floor(Math.random() * 32)]; x.classList.add('spin'); });
  }

  // El código cae como una tragaperras: cada letra gira y se clava de izquierda a derecha
  function rollCode(done) {
    if (r) return done();
    const rl = codeRl, fin = codeFin, t0 = performance.now(), lk = new Array(rl.length).fill(false);
    let n = 0, fr = 0;
    clearInterval(rollId);
    rollId = setInterval(() => {
      const el = performance.now() - t0;
      if (++fr % 2) SFX.roll();
      for (let j = 0; j < rl.length; j++) {
        if (lk[j]) continue;
        const x = rl[j];
        if (el > 380 + j * M.codeLock) {
          lk[j] = true; x.textContent = fin[j]; x.classList.remove('spin'); n++;
          SFX.lock(j); buzz(10);
          anims.push(wa(x, [{ transform: 'translateY(-8px) scale(1.7)' }, { transform: 'translateY(0px) scale(1)' }], 0.45, 0, 'back.out(3)'));
        } else x.textContent = RA[Math.floor(Math.random() * 32)];
      }
      if (n === rl.length) { clearInterval(rollId); done(); }
    }, 55);
  }

  function copy() {
    const c = shownCode;
    const ok = () => { f('Código copiado'); copyB.querySelector('span').textContent = '¡Copiado!'; setTimeout(() => (copyB.querySelector('span').textContent = 'Copiar código'), 1800); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(c).then(ok, () => f(c));
    else { const ta = document.createElement('textarea'); ta.value = c; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (x) { f(c); } ta.remove(); }
  }
  copyB.addEventListener('click', copy);

  function unprep() { MD.classList.remove('prep'); MD.inert = false; }
  // keep: al cerrar, las animaciones ya hechas se dejan (sostienen el estado final mientras la ventana se desvanece)
  function cleanup(keep) {
    clearInterval(rollId); clearInterval(nextId); FX.stop();
    if (tl) { tl.kill(); tl = null; }
    if (!keep) { anims.forEach((a) => a && a.cancel()); anims = []; }
    flash.style.visibility = ''; // (si se cierra a mitad del destello, que no siga visible fuera de la ventana)
    gsap.killTweensOf([card, rays, flash, prizeEl, kick, ttl, txt, codeEl, copyB, staff, next]);
  }

  // Monta la ventana del resultado sin abrirla, en tareas cortas. p: casilla; code: código; replay: "Ver mi premio"; a: índice
  function prepare(p, code, replay, a) {
    idleQ.length = 0;
    const win = !!p.win, st = PR = { p, code, replay: !!replay, a, win, tl: null, fan: false, bx: innerWidth / 2, by: innerHeight * 0.4, sx: 1, sy: 1 };
    later(() => { // 1. contenido (solo escrituras)
      cleanup(); unprep();
      MD.classList.toggle('win', win); MD.classList.toggle('lose', !win);
      card.classList.toggle('ticket', win); card.classList.remove('notched');
      prizeEl.hidden = !win; codeEl.hidden = !win; copyB.hidden = !win; staff.hidden = !win; fine.hidden = !win; next.hidden = win;
      if (win) {
        shownCode = code || '';
        kick.innerHTML = letters(replay ? 'Tu premio' : '¡Premio!');
        ttl.textContent = p.t;
        txt.textContent = 'Tu código para canjearlo:';
        prizeEl.innerHTML = `<svg viewBox="-24 -24 48 48">${ico(p)}</svg>`;
        closeB.textContent = 'Cerrar';
        codeMarkup(shownCode);
      } else {
        const np = a !== undefined ? nearPrize(a) : null;
        kick.innerHTML = letters('¡Casi!');
        ttl.textContent = 'Esta vez no';
        txt.textContent = np ? `Te has quedado a un pelo de «${np.t}». La próxima es la buena.` : 'La suerte ha pasado de largo… pero vuelve a por ella.';
        closeB.textContent = '¡Hasta la próxima!';
        nextText();
      }
      MD.scrollTop = 0;
    });
    later(() => { // 2. medidas: todas las lecturas juntas y luego la escritura
      if (win) {
        const ot = codeEl.offsetTop, cw = codeEl.offsetWidth || 1, ch = codeEl.offsetHeight || 1, b = card.getBoundingClientRect();
        st.sx = (cw + 28) / cw; st.sy = (ch + 28) / ch; st.bx = b.left + b.width / 2; st.by = b.top + b.height * 0.35;
        card.style.setProperty('--nt', Math.max(40, ot - 12) + 'px'); // posición de las muescas del ticket justo encima del código
      }
    });
    if (r) return;
    if (win) later(() => { FX.size(); paintBg(); });
    later(() => { st.tl = build(st); }); // GSAP lee estilos ahora y no en el fotograma del premio
    if (win && !replay) { for (let i = shapesN; i < EMO.length; i++) later(warmShape); later(warmCannon); }
  }

  // Entrada: animaciones WAAPI creadas en pausa (ya muestran su estado inicial) y una línea de tiempo
  // de GSAP solo con los disparos (monedas, confeti, vibración) repartidos en fotogramas distintos.
  function build(st) {
    const ls = Array.from(kick.querySelectorAll('.rm-l')), A = [];
    let end = 0;
    const add = (el, kf, d, at, e) => { const a = wa(el, kf, d, at, e, 'both'); if (a) { a.pause(); A.push(a); } end = Math.max(end, at + d); };
    if (!st.win) {
      add(card, [{ opacity: 0, transform: 'translateY(-90px) rotate(4deg)' }, { opacity: 1, transform: 'translateY(0px) rotate(0deg)' }], 0.9, 0, 'bounce.out');
      ls.forEach((x, i) => add(x, [{ opacity: 0, transform: `translateY(-24px) rotate(${gsap.utils.random(-25, 25)}deg)` }, { opacity: 1, transform: 'translateY(0px) rotate(0deg)' }], 0.5, 0.35 + i * 0.06, 'back.out(3)'));
      [ttl, txt].forEach((x, i) => add(x, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0px)' }], 0.45, 0.5 + i * 0.08, 'power1.out'));
      add(next, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(1)' }], 0.6, 0.8, 'back.out(2.4)');
      st.anims = A;
      return gsap.timeline({ paused: true }).add(() => {}, end);
    }
    add(rays, [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1)' }], 1, 0, 'power3.out');
    if (!st.replay) {
      // el destello solo existe mientras dura (luego no se compone una capa de pantalla completa a opacidad 0)
      flash.style.visibility = 'visible';
      add(flash, [{ opacity: 0.85 }, { opacity: 0 }], 0.7, 0.08, 'power2.out');
      A[A.length - 1] && (A[A.length - 1].onfinish = () => { flash.style.visibility = ''; });
    }
    add(card, [{ opacity: 0, transform: 'translateY(160px) rotate(-20deg) scale(.15)' }, { opacity: 1, transform: 'translateY(0px) rotate(-1.5deg) scale(1)' }], 0.9, 0.1, 'back.out(1.5)');
    add(prizeEl, [{ transform: 'rotate(-220deg) scale(0)' }, { transform: 'rotate(0deg) scale(1)' }], 0.85, 0.42, 'back.out(2.2)');
    ls.forEach((x, i) => add(x, [{ opacity: 0, transform: 'translateY(-36px) scale(1.8)' }, { opacity: 1, transform: 'translateY(0px) scale(1)' }], 0.5, 0.5 + i * 0.045, 'back.out(3)'));
    [ttl, txt].forEach((x, i) => add(x, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0px)' }], 0.5, 0.7 + i * 0.08, 'power3.out'));
    // botones bajo el código: escondidos hasta que el código termina de rodar
    st.after = [copyB, staff].map((x) => { const a = wa(x, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0px)' }], 0.4, 0, 'power2.out', 'both'); if (a) a.pause(); return a; });
    st.anims = A;
    const t = gsap.timeline({ paused: true, onComplete: () => card.classList.add('notched') });
    if (!st.replay) {
      t.add(() => { FX.burst(st.bx, st.by); buzz([30, 50, 30]); }, 0.3)
        .add(() => confettiEmoji({ x: 0.5, y: 0.42 }, 60), 0.36)
        .add(() => confettiColor({ x: 0.5, y: 0.42 }), 0.42)
        .add(() => FX.cannons(), 1.1)
        .add(() => confettiEmoji({ x: 0.5, y: 0.6 }, 40), 1.6)
        .add(() => confettiColor({ x: 0.5, y: 0.6 }), 1.66);
    }
    return t.add(() => {}, end);
  }

  function nextText() {
    const t = left();
    next.innerHTML = t > 0 && mt ? `<small>Vuelve en</small><b>${fmt(t)}</b><small>para otra tirada</small>` : '<b>¡Ya puedes volver a girar!</b>';
  }

  // Tras aterrizar: fanfarria programada en el reloj de audio y ventana pintada (invisible) para que el
  // navegador tenga capas y texturas listas antes de abrirla.
  function landed(win, delay) {
    if (!PR || r) return;
    const st = PR;
    if (win && !st.replay) { const at = SFX.time() + delay / 1000 + 0.02; st.fan = true; later(() => SFX.fanfare(at, 'brass')); later(() => SFX.fanfare(at, 'bells')); }
    setTimeout(() => { if (PR === st && !MD.classList.contains('open')) { flush(); MD.inert = true; MD.classList.add('prep'); } }, M.prewarm);
  }

  function show(p, code, replay, a) {
    const st0 = PR;
    if (!st0 || st0.p !== p || st0.code !== code || st0.replay !== !!replay || st0.a !== a) prepare(p, code, replay, a);
    flush();
    const st = PR, win = st.win;
    PR = null; tl = st.tl; anims = (st.anims || []).concat(st.after || []);
    unprep();
    MD.classList.add('open'); MD.setAttribute('aria-hidden', 'false');
    if (win) {
      rollCode(() => {
        if (!r) {
          (st.after || []).forEach((a, i) => { if (a) { a.effect.updateTiming({ delay: i * 80 }); a.play(); } });
          // aro que se expande alrededor del código (transform + opacity; antes se animaba box-shadow)
          anims.push(wa(codeEl.querySelector('.rm-ping'), [{ opacity: 0.9, transform: 'scale(1,1)' }, { opacity: 0, transform: `scale(${st.sx.toFixed(3)},${st.sy.toFixed(3)})` }], 0.9, 0, 'power2.out'));
        }
        SFX.coin();
      });
    } else {
      nextText(); if (mt) nextId = setInterval(nextText, 1e3);
    }
    if (r) { gsap.set(card, { clearProps: 'transform,opacity' }); card.classList.add('notched'); if (win) SFX.fanfare(); else SFX.sting(); }
    else {
      if (!win) SFX.sting();
      else if (replay) SFX.coin();
      else if (!st.fan) SFX.fanfare();
      anims.forEach((a) => a && a.playState === 'paused' && !(st.after || []).includes(a) && a.play());
      if (tl) tl.play(0);
    }
    setTimeout(() => closeB.focus({ preventScroll: !0 }), 300);
  }

  function Lt() {
    const back = MD.contains(document.activeElement);
    idleQ.length = 0; PR = null; unprep();
    MD.classList.remove('open'); MD.setAttribute('aria-hidden', 'true');
    cleanup(true);
    kt(); idle(true);
    if (back) (!wt.disabled ? wt : mine.hidden ? hub : mine).focus({ preventScroll: !0 });
  }
  closeB.addEventListener('click', Lt);
  MD.addEventListener('click', (x) => { if (x.target === MD) Lt(); });
  kt();
  return { close: Lt };
};
