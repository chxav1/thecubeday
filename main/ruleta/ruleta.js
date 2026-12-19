/*
 * Ruleta de la portada (sección #ruleta de main/body.html).
 * Separada de app.js para poder trabajar en ella sin tocar el resto de la portada.
 * app.js la arranca con window.CubeRuleta(e, s, f, r, $e):
 *   e  = querySelector       s = almacenamiento local (get/set/del)
 *   f  = aviso (toast)       r = el usuario prefiere menos movimiento
 *   $e = confeti
 * Premios: array dt (t: texto, ic: icono, win: 1 si es premio, c: color de fondo, f: color del texto, w: probabilidad).
 * Tiempo entre tiradas: mt (en milisegundos).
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
const o=(e,t)=>[a+t*Math.sin(e*Math.PI/180),a-t*Math.cos(e*Math.PI/180)],[r,n]=o(e*ft,t),[i,s]=o((e+1)*ft,t);return`M${a} ${a}L${r} ${n}A${t} ${t} 0 0 1 ${i} ${s}Z`};let ht;function gt(e=1500,t=.03,a=.06,o="triangle"){try{ht=ht||new(window.AudioContext||window.webkitAudioContext);const r=ht.createOscillator(),n=ht.createGain();r.type=o,r.frequency.value=e,n.gain.setValueAtTime(a,ht.currentTime),
n.gain.exponentialRampToValueAtTime(1e-4,ht.currentTime+t),r.connect(n).connect(ht.destination),r.start(),r.stop(ht.currentTime+t)}catch(e){}}(()=>{
  // Dibujo: casillas con brillo y volumen, aro dorado con remaches, bombillas que corren alrededor.
  const C=250,RR=238,
    rgb=(h)=>{let x=String(h).replace("#","");if(x.length===3)x=x.split("").map((c)=>c+c).join("");const n=parseInt(x.slice(0,6),16)||0;return[n>>16&255,n>>8&255,n&255]},
    mix=(h,t,k)=>{const a=rgb(h),b=rgb(t);return"#"+a.map((v,i)=>Math.round(v+(b[i]-v)*k).toString(16).padStart(2,"0")).join("")},
    lum=(h)=>{const x=rgb(h);return(.2126*x[0]+.7152*x[1]+.0722*x[2])/255};
  let a='<svg viewBox="0 0 500 500"><defs><linearGradient id="goldR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4c2"/><stop offset=".25" stop-color="#ffcf00"/><stop offset=".48" stop-color="#a86a00"/><stop offset=".66" stop-color="#ffe066"/><stop offset=".84" stop-color="#c98a00"/><stop offset="1" stop-color="#7a4700"/></linearGradient><radialGradient id="rPeg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fffbe6"/><stop offset=".45" stop-color="#ffcf00"/><stop offset="1" stop-color="#8a5200"/></radialGradient>';
  dt.forEach((e,i)=>{a+=`<radialGradient id="rSeg${i}" gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${RR}"><stop offset="0" stop-color="${mix(e.c,"#ffffff",.26)}"/><stop offset=".55" stop-color="${e.c}"/><stop offset="1" stop-color="${mix(e.c,"#000000",.32)}"/></radialGradient>`});
  a+="</defs>";
  dt.forEach((e,i)=>{a+=`<path d="${ut(i)}" fill="url(#rSeg${i})"/>`});
  a+=`<circle cx="${C}" cy="${C}" r="226" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.5"/><path id="rWin" d="" fill="#fff6d6" opacity="0"/>`;
  dt.forEach((e,t)=>{const o=t*ft+ft/2,r=(e=>{if(e.length<11)return[e];const t=e.split(" ");let a=[e],o=1e9;for(let e=1;e<t.length;e++){const r=t.slice(0,e).join(" "),n=t.slice(e).join(" "),i=Math.abs(r.length-n.length);i<o&&(o=i,a=[r,n])}return a})(e.t),n=Math.min(r.length>1||e.t.length>9?14:16,92/(.62*Math.max(...r.map(x=>x.length),1))),
    halo=lum(e.f)>lum(e.c)?mix(e.c,"#000000",.4):mix(e.c,"#ffffff",.4);
    a+=`<g transform="rotate(${o} 250 250)" color="${e.f}"><g transform="translate(250 54)">${ico(e)}</g>`;
    a+=`<text transform="translate(250 124) rotate(-90)" text-anchor="middle" fill="${e.f}" stroke="${halo}" stroke-opacity=".5" stroke-width="3" stroke-linejoin="round" paint-order="stroke" font-size="${n}">${r.map((e,t)=>`<tspan x="0" dy="${t?1.1*n:r.length>1?.45*-n:.35*n}">${esc(e)}</tspan>`).join("")}</text></g>`});
  for(let i=0;i<pt;i++){const g=i*ft*Math.PI/180;a+=`<line x1="${C+56*Math.sin(g)}" y1="${C-56*Math.cos(g)}" x2="${C+RR*Math.sin(g)}" y2="${C-RR*Math.cos(g)}" stroke="url(#goldR)" stroke-width="3.5"/>`}
  a+=`<circle cx="${C}" cy="${C}" r="241" fill="none" stroke="url(#goldR)" stroke-width="11"/><circle cx="${C}" cy="${C}" r="235.5" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="1.5"/><circle cx="${C}" cy="${C}" r="56" fill="none" stroke="url(#goldR)" stroke-width="6"/>`;
  for(let i=0;i<pt;i++){const g=i*ft*Math.PI/180;a+=`<circle cx="${C+241*Math.sin(g)}" cy="${C-241*Math.cos(g)}" r="6.5" fill="url(#rPeg)" stroke="#6b3d00" stroke-width="1.2"/>`}
  e("#rWheel").innerHTML=a+"</svg>";
  e("#rFrame").innerHTML=Array.from({length:28},(x,i)=>{const g=i/28*Math.PI*2;return`<i style="left:${50+46.6*Math.sin(g)}%;top:${50-46.6*Math.cos(g)}%;--i:${i}"></i>`}).join("");
  // brillo fijo encima de las casillas, destello de premio y aguja con gema
  const W=e("#rWrap"),wh=e("#rWheel"),P=e("#rPointer");
  if(W&&wh&&!W.querySelector(".r-gloss"))wh.insertAdjacentHTML("afterend",'<div class="r-gloss" aria-hidden="true"></div><div class="r-burst" aria-hidden="true"></div>');
  if(P)P.innerHTML='<svg viewBox="0 0 60 84"><defs><linearGradient id="pinG2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4c2"/><stop offset=".45" stop-color="#ffcf00"/><stop offset="1" stop-color="#9a5a00"/></linearGradient><radialGradient id="pinR" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#ff7a6b"/><stop offset=".55" stop-color="#e21b1b"/><stop offset="1" stop-color="#8f0c0c"/></radialGradient></defs><path d="M30 82 6 34a26 26 0 1 1 48 0Z" fill="url(#pinG2)" stroke="#3e1f1f" stroke-width="3.5" stroke-linejoin="round"/><path d="M30 71 12.5 35a19.5 19.5 0 1 1 35 0Z" fill="url(#pinR)"/><circle cx="30" cy="28" r="8" fill="url(#pinG2)" stroke="#3e1f1f" stroke-width="2"/><ellipse cx="21" cy="21" rx="6" ry="3.2" fill="#fff" opacity=".6" transform="rotate(-35 21 21)"/></svg>';
  e("#rPrizes").innerHTML=dt.filter(e=>e.win).map(e=>`<li><svg viewBox="-24 -24 48 48" aria-hidden="true">${ico(e)}</svg>${esc(e.t)}</li>`).join("");
})();const mt=864e5*CFG.dias;/* días entre tiradas (panel; 3 por defecto) */"#reset-ruleta"===location.hash&&(s.del("cube_spin"),s.del("cube_review"));const yt=e("#rs1"),bt=e("#rs2"),wt=e("#rSpin"),vt=e("#rLock");let xt;function kt(){if(CFG.pausa){clearInterval(xt),bt.classList.remove("done"),wt.disabled=!0,vt.hidden=!1,vt.textContent=CFG.pausa;return}const e=s.get("cube_review",!1),t=s.get("cube_spin",0)+mt-Date.now()
;if(yt.classList.toggle("done",!!e),clearInterval(xt),t>0){bt.classList.add("done"),wt.disabled=!0,vt.hidden=!1;const e=()=>{const e=s.get("cube_spin",0)+mt-Date.now();if(e<=0)return kt();const t=e=>String(e).padStart(2,"0");vt.textContent=`Ya has girado. Podrás volver a girar en ${Math.floor(e/864e5)?Math.floor(e/864e5)+" d ":""}${t(Math.floor(e%864e5/36e5))}:${t(Math.floor(e%36e5/6e4))}:${t(Math.floor(e%6e4/1e3))}.`};e(),xt=setInterval(e,1e3)
}else bt.classList.remove("done"),vt.hidden=!0,wt.disabled=!e}e("#rReview").addEventListener("click",()=>setTimeout(()=>{s.set("cube_review",!0),kt(),f("Gracias por la reseña. Ya puedes girar.")},900));let Mt=0,$t=!1;// "¡Casi!": si la casilla de al lado es un premio, se para pegada a ese borde. El resultado no cambia.
const nm=x=>{const n=dt.length;if(!dt[x].win&&Math.random()<.7){if(dt[(x-1+n)%n].win)return .4*ft;if(dt[(x+1)%n].win)return-.4*ft}return gsap.utils.random(.32*-ft,.32*ft)};function Et(){if($t)return;if(wt.disabled)return void(s.get("cube_review",!1)||(f("Primero deja tu reseña en Google"),gsap.fromTo(yt,{x:-10},{x:0,duration:.6,ease:"elastic.out(1,.3)"
})));$t=!0,wt.disabled=!0;elegir().then(a=>{if(a<0){$t=!1,kt();return}const o=Mt-Mt%360+3240+(360-(a*ft+ft/2))+nm(a),n=e("#rWheel"),i=n.querySelector("svg"),c=e("#rPointer"),l=e("#rWrap"),d=e("#rWin");let p=Math.floor(Mt/ft);gsap.killTweensOf(d),gsap.set(d,{opacity:0}),l.classList.remove("won","near","tension"),l.classList.add("spinning"),
gsap.fromTo(l,{scale:1},{scale:.96,duration:.25,yoyo:!0,repeat:1,ease:"power2.inOut"});const u={v:0};r||!matchMedia("(pointer:fine)").matches||gsap.timeline({onUpdate:()=>{i.style.filter=u.v>.05?`blur(${u.v}px)`:""}}).to(u,{v:3.2,duration:.9,ease:"power2.in"}).to(u,{v:0,duration:3.2,ease:"power2.out"},"+=.6"),p=Math.floor(Mt/ft);const ov=r?0:.07*ft;r||gsap.to(n,{rotation:Mt-8,duration:.3,ease:"power2.out"});gsap.to(n,{rotation:o+ov,delay:r?0:.3,duration:r?.2:6.6,ease:"power4.out",onUpdate(){
const e=gsap.getProperty(n,"rotation"),t=Math.floor(e/ft),q=this.progress();q>.8&&l.classList.add("tension");t!==p&&(p=t,gt(1250+450*(1-q)),gsap.fromTo(c,{rotation:-(12+14*q)},{rotation:0,duration:.16+.24*q,ease:"back.out(3)",overwrite:!0}))},onComplete(){gsap.to(n,{rotation:o,duration:r?0:.7,ease:"power2.inOut",onComplete:Z})}});function Z(){Mt=o,l.classList.remove("tension"),$t=!1,i.style.filter="",l.classList.remove("spinning"),d.setAttribute("d",ut(a)),gsap.fromTo(d,{opacity:0},{opacity:.35,duration:.3,yoyo:!0,repeat:7,ease:"sine.inOut"}),gsap.fromTo(l,{x:-8},{x:0,duration:.8,
ease:"elastic.out(1.2,.25)"}),l.classList.add(dt[a].win?"won":"near"),s.set("cube_spin",Date.now()),kt(),setTimeout(()=>function(t){const a=e("#rModal"),o=e("#rmCard");o.classList.toggle("ticket",!!t.win),t.win?(e("#rmKicker").textContent="Premio The Cube",e("#rmTitle").textContent=t.t,e("#rmText").textContent="Entra en el restaurante y enséñale este código a nuestro personal:",
e("#rmCode").textContent=CODIGO||Tt(),e("#rmCode").hidden=!1,e("#rmFine").hidden=!1,[0,4,7,12].forEach((e,t)=>setTimeout(()=>gt(523*Math.pow(2,e/12),.2,.06,"sine"),110*t)),$e({x:.5,y:.5},70)):(e("#rmKicker").textContent="Ruleta The Cube",e("#rmTitle").textContent="Esta vez no",e("#rmText").textContent=CFG.dias?`No ha habido suerte. Vuelve dentro de ${CFG.dias===1?"1 día":CFG.dias+" días"} y prueba otra vez.`:"No ha habido suerte. ¡Prueba otra vez!",e("#rmCode").hidden=!0,e("#rmFine").hidden=!0,
gt(200,.3,.06,"sine"));a.classList.add("open"),a.setAttribute("aria-hidden","false"),gsap.fromTo(o,{scale:.6,rotate:-8,y:60},{scale:1,rotate:t.win?-2:0,y:0,duration:.9,ease:"elastic.out(1,.55)"}),setTimeout(()=>e("#rmClose").focus({preventScroll:!0}),300)}(dt[a]),900)}})}wt.addEventListener("click",Et),e("#rHub").addEventListener("click",Et);const Tt=()=>{const e="ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
;let t="";for(let a=0;a<5;a++)t+=e[Math.floor(32*Math.random())];return"CUBE-"+t};function Lt(){const t=e("#rModal");t.classList.remove("open"),t.setAttribute("aria-hidden","true")}e("#rmClose").addEventListener("click",Lt),e("#rModal").addEventListener("click",e=>{"rModal"===e.target.id&&Lt()}),kt();
return { close: Lt };
};
