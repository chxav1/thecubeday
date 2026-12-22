/*
 * Catatumbo · escena
 * ------------------
 * El lago de Maracaibo visto desde detrás del peñero. El agua y la tormenta son un sombreador; lo demás, sprites de SpriteKiln.
 * Mundo: x = izquierda/derecha, rel = distancia por delante del barco (el barco está en rel = 1).
 */
(function () {
  'use strict';
  const V = 1, TAU = Math.PI * 2, PX = 0.0208;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const mez = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const azar = (n) => { let t = (n * 374761393 + 668265263) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

  // s = cielo arriba/medio/horizonte · n = nube en sombra/iluminada · a = agua honda/clara
  const FASES = [
    { nombre: 'Cae la tarde', s: ['#24205e', '#a03c78', '#ff9c54'], n: ['#3c2458', '#f08a72'], a: ['#1a2a5c', '#c8627a'], amb: [0.62, 0.52, 0.64], sol: [0.5, 0.32, 0.22], noche: 0.35, lluvia: 0 },
    { nombre: 'Noche cerrada', s: ['#050a26', '#10205c', '#3c58a8'], n: ['#0e1540', '#5870c4'], a: ['#061232', '#2c56a0'], amb: [0.36, 0.40, 0.62], sol: [0.24, 0.28, 0.42], noche: 1, lluvia: 0 },
    { nombre: 'El Catatumbo', s: ['#0c0524', '#2e125e', '#8440c0'], n: ['#180a38', '#9c64ea'], a: ['#0e0830', '#5c34a4'], amb: [0.38, 0.32, 0.62], sol: [0.28, 0.2, 0.44], noche: 1, lluvia: 0.5 },
    { nombre: 'Tormenta', s: ['#02120f', '#0a3a40', '#2ca892'], n: ['#07231f', '#58c4a8'], a: ['#03201e', '#1f8478'], amb: [0.32, 0.46, 0.50], sol: [0.18, 0.32, 0.3], noche: 1, lluvia: 1 },
    { nombre: 'Amanece', s: ['#27408c', '#d8708c', '#ffd68c'], n: ['#6a4a86', '#ffc0a0'], a: ['#25508c', '#f0a48c'], amb: [0.70, 0.62, 0.68], sol: [0.46, 0.36, 0.24], noche: 0.15, lluvia: 0 },
  ].map((f) => Object.assign(f, { s: f.s.map(hex), n: f.n.map(hex), a: f.a.map(hex) }));

  const FONDO = `
uniform vec3 uS0,uS1,uS2,uN0,uN1,uA0,uA1; uniform float uHor,uBY,uF,uCx,uD,uBx,uVel,uElec,uNch; uniform vec4 uR0,uR1,uR2;
float rb(vec2 p){ return ruido(p)*.55+ruido(p*2.)*.3+ruido(p*4.)*.15; }
vec3 cielo(float u){ return u<.55?mix(uS0,uS1,u/.55):mix(uS1,uS2,(u-.55)/.45); }
float luzR(vec2 p,vec4 r){ return r.z*exp(-length((p-r.xy)*vec2(1.,1.3))/r.w); }
void main(){
  vec2 p=floor(vec2(vUv.x,1.-vUv.y)*uRes)+.5; float b=bayer(p);
  if(p.y<uHor){
    float u=p.y/uHor, al=uHor-p.y; vec3 c=cielo(clamp(floor(u*30.+b)/30.,0.,1.));
    vec2 g=floor(p/6.); vec4 h=texture(uRuido,(g+.5)/256.); if(h.r>.87&&floor(fract(p/6.)*6.)==floor(h.gb*5.)) c+=vec3(.9,.9,1.1)*uNch*(.5+.5*sin(uT*(1.+h.a*3.)+h.g*30.))*(1.-u);
    float f=luzR(p,uR0)+luzR(p,uR1)+luzR(p,uR2);
    c+=vec3(.55,.5,.95)*f*.35;
    // techo de nubes en perspectiva, corre hacia nosotros
    float k=1./(al/uHor+.10); vec2 q=vec2((p.x-uRes.x*.5)*k*.55+uCx*14.,k*46.+uD*.9+uT*1.6)*.034;
    float d=fbm(q), um=mix(.40,.60,smoothstep(.15,.85,u));
    float m=smoothstep(um,um+.05,d)*smoothstep(.95,.7,u); m=floor(m*3.+b)/3.;
    if(m>0.){ float l=clamp(.35+(d-fbm(q+vec2(.0,.42)))*3.6+f*1.3,0.,1.); l=floor(l*5.+b)/5.; c=mix(c,mix(uN0,uN1,l)+vec3(.6,.55,1.)*f*.5,m*.9); }
    // torres de tormenta en el horizonte: ahí nace el Relámpago
    for(int i=0;i<2;i++){
      float fi=float(i), hx=p.x+uCx*(3.+4.*fi)+fi*431.; float cen=exp(-pow((p.x-uRes.x*(.62-.34*fi)+uCx*(3.+4.*fi))/(uRes.x*(.30-.06*fi)),2.));
      if(al>uHor*((.10+.62*cen)*(i==0?1.:.62)+.28)+20.) continue; // por encima de lo que puede subir la torre
      float alt=uHor*((.10+.62*cen)*(i==0?1.:.62)+(fbm(vec2(hx*.022,fi*9.+uT*.012))-.45)*.5);
      vec2 w=vec2(hx,al*1.15-uT*1.1)*(i==0?.040:.055); float n=fbm(w); float dd=alt-al+(n-.5)*(38.-fi*8.);
      if(dd>0.){
        float li=clamp(.30+(n-fbm(w+vec2(-.25,.55)))*3.4+smoothstep(26.,0.,dd)*.34-smoothstep(20.,140.,dd)*.14,0.,1.);
        float fl=f*(.55+n*1.2); li=floor(clamp(li+fl*.7,0.,1.)*5.+b)/5.;
        c=mix(mix(uN0,uN1,li),uS2,smoothstep(uHor*.28,0.,al)*.45)+vec3(.62,.55,1.)*fl*.75;
      }
    }
    // orilla lejana con luces de pueblo
    float hx=floor((p.x+uCx*9.)/1.); float mo=2.+fbm(vec2(hx*.05,7.))*13.;
    if(al<mo){ c=mix(uN0,uS1,.25); vec4 z=texture(uRuido,vec2(floor(hx/3.)+.5,floor(al/2.)+40.5)/256.); if(z.r>.90&&al<mo-2.&&al>1.) c=mix(c,vec3(1.,.8,.4),.4+uNch*.6); }
    o0=vec4(c,1.); o1=vec4(.5,.5,1.,1.); return;
  }
  // ------------ agua
  float dy=p.y-uHor, rel=(uBY-uHor)/dy, wx=(p.x-uRes.x*.5)*rel/uF+uCx, wz=rel+uD;
  float cerca=clamp(1.3-rel*.09,0.,1.); vec2 wq=vec2(wx*1.7,wz*4.4);
  float o=rb(wq+vec2(uT*.35,uT*.55)), o2=rb(wq*1.9+vec2(-uT*.5,uT*.3)+31.); float n=o*.6+o2*.4;
  float nx=rb(wq+vec2(uT*.35+.2,uT*.55))*.6+rb(wq*1.9+vec2(-uT*.5+.38,uT*.3)+31.)*.4;
  float pro=clamp(dy/(uRes.y-uHor),0.,1.);
  vec3 ref=cielo(clamp(1.-dy/(uHor*1.15),0.,1.));
  vec3 c=mix(mix(uA1,ref,.45),uA0,pow(pro,.55)*.86);
  float cr=clamp((n-.5)*5.*(.35+.65*cerca)+.5,0.,1.); cr=floor(cr*5.+b)/5.;
  c*=.72+cr*.52; c+=mix(uA1,uS2,.5)*smoothstep(.66,.70,n)*.30*cerca;
  // reflejo de los relámpagos: columnas rotas por las olas
  float mv=(n-.5)*70.*(.2+cerca);
  for(int i=0;i<3;i++){ vec4 r=i==0?uR0:i==1?uR1:uR2; if(r.z<=0.) continue; float w=8.+dy*.16; c+=vec3(.66,.6,1.)*r.z*exp(-pow((p.x-r.x+mv)/w,2.))*(.25+.9*step(.5,n))*(1.-pro*.6)*.8; c+=vec3(.4,.36,.7)*r.z*.10; }
  // brillo del horizonte
  c+=uS2*exp(-dy/14.)*.35;
  // espuma y estela del barco
  float da=p.y-uBY; vec2 e=vec2(p.x-uBx,da); float es=0.;
  if(da>-6.){ float t=(da+6.)/60.; float br=abs(abs(e.x)-(uF*.36+da*.62)); es=smoothstep(9.+da*.22,0.,br)*(1.25-t*.5); es+=smoothstep(uF*.34+da*.16,0.,abs(e.x))*1.15*(1.-t*.45)*step(2.,da); es*=clamp(uVel*.16,0.,1.4)*(.35+n*1.25); }
  float ec=step(.60,es+b*.12); c=mix(c,mix(vec3(.80,.90,1.)*(.55+.45*(1.-uNch)),vec3(.75,.7,1.4),uElec),ec*.8); c+=vec3(.5,.4,1.)*uElec*es*.7;
  vec2 no=vec2((n-nx)*4.5,(n-rb(wq+vec2(uT*.35,uT*.55+.25)))*2.)*cerca;
  o0=vec4(c,1.); o1=vec4(clamp(.5+no.x,0.,1.),clamp(.62+no.y,0.,1.),.42,1.);
}`;

  function crear(canvas, op) {
    const m = window.Motor.crear(canvas, { fondo: FONDO, captura: op.captura });
    if (!m) return Promise.reject(new Error('sin webgl2'));
    const tHalo = m.halo(64, 2), tSombra = m.halo(32, 0.7);
    let W = 0, H = 0, HOR = 0, BY = 0, F = 84, hoja = null;
    const S = (n) => hoja.s[n];

    function tam(bw, bh, pw, ph) {
      if (bw / bh < 0.8) { W = 240; H = Math.round(W * bh / bw); F = 84; HOR = Math.round(H * 0.34); BY = Math.round(H * 0.80); }
      else { H = 300; W = Math.round(H * bw / bh); F = 66; HOR = Math.round(H * 0.37); BY = Math.round(H * 0.83); }
      m.tam(W, H, pw, ph);
    }
    // sprite con su punto de apoyo en (x,y); esp = además su reflejo en el agua
    function fr(n, f, x, y, e, flip, esp) {
      const l = S(n).f, q = l[((f % l.length) + l.length) % l.length], w = q[2] * e, h = q[3] * e, x0 = flip ? x - (q[4] + q[2]) * e : x + q[4] * e;
      if (esp) {
        const a = m.a, r = m.r; m.a = a * esp; m.mo = 2; const abajo = q[5] + q[3]; // reflejo: de cabeza bajo la línea de agua
        m.quad(hoja.tx, q[0], q[1] + q[3], q[2], -q[3], x0, y - abajo * e * 0.7, flip ? -w : w, h * 0.7); m.a = a; m.r = r; m.mo = 0;
      }
      m.quad(hoja.tx, q[0], q[1], q[2], q[3], x0, y + q[5] * e, flip ? -w : w, h);
    }
    const halo = (x, y, r, c, a) => { m.color(c, a); m.quad(tHalo, 0, 0, 64, 64, x - r, y - r, r * 2, r * 2); };
    const elipse = (x, y, rx, ry, c, a) => { m.color(c, a); m.quad(tSombra, 0, 0, 32, 32, x - rx, y - ry, rx * 2, ry * 2); };
    function anillo(x, y, r, ap, n, c, a, giro, s) { m.color(c, a); for (let i = 0; i < n; i++) { const t = giro + i * TAU / n; m.caja(Math.round(x + Math.cos(t) * r), Math.round(y + Math.sin(t) * r * ap), s, s); } }
    function linea(x0, y0, x1, y1, w0, w1) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; m.trapo(x0 - nx * w0, y0 - ny * w0, x0 + nx * w0, y0 + ny * w0, x1 + nx * w1, y1 + ny * w1, x1 - nx * w1, y1 - ny * w1); }

    // rayo: quebrado con ramas. Devuelve segmentos [x0,y0,x1,y1,grosor]
    function hazRayo(x0, y0, x1, y1, ramas) {
      const seg = [];
      (function parte(ax, ay, bx, by, des, g, niv) {
        let pts = [[ax, ay], [bx, by]];
        for (let k = 0; k < 5; k++) { const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i]; o.push([(p[0] + q[0]) / 2 + (Math.random() - 0.5) * des, (p[1] + q[1]) / 2 + (Math.random() - 0.5) * des * 0.3], q); } pts = o; des *= 0.55; }
        const cada = niv ? 2 : 1; // las ramas son cortas: con la mitad de tramos se ven igual
        for (let i = cada; i < pts.length; i += cada) seg.push([pts[i - cada][0], pts[i - cada][1], pts[i][0], pts[i][1], g * (niv ? 1 - i / pts.length : 1)]);
        if (niv < 2) for (let r = 0; r < ramas - niv * 2; r++) { const p = pts[4 + Math.floor(Math.random() * (pts.length - 12))], l = (by - ay) * (0.18 + Math.random() * 0.25); parte(p[0], p[1], p[0] + (Math.random() - 0.5) * l * 2.2, p[1] + l, l * 0.4, g * 0.5, niv + 1); }
      })(x0, y0, x1, y1, Math.abs(y1 - y0) * 0.38, 1, 0);
      return seg;
    }

    const pal = { s: FASES[0].s, n: FASES[0].n, a: FASES[0].a, amb: FASES[0].amb, sol: FASES[0].sol, noche: 0.35, lluvia: 0 };
    function mezclaFase(i, j, t) {
      const A = FASES[i], B = FASES[j];
      ['s', 'n', 'a'].forEach((k) => { pal[k] = A[k].map((c, z) => mez(c, B[k][z], t)); });
      pal.amb = mez(A.amb, B.amb, t); pal.sol = mez(A.sol, B.sol, t); pal.noche = lerp(A.noche, B.noche, t); pal.lluvia = lerp(A.lluvia, B.lluvia, t);
    }

    const P = { x: 0, y: 0, e: 0 }; // proyección
    let cam = 0;
    function pro(x, rel) { const s = F / rel; P.x = W / 2 + (x - cam) * s; P.y = HOR + (BY - HOR) / rel; P.e = s * PX; return P; }

    const VOLT = [[0.75, 0.66, 1], [0.45, 0.35, 1], [1, 0.95, 0.6]]; let empuje = 0, tAnt = 0; // empuje: 0 normal, 1 en pleno relámpago
    // e: estado del juego (ver catatumbo.js)
    function pinta(e) {
      const t = e.t, red = op.quieto(); mezclaFase(e.fa, e.fb, e.ft); cam = e.x * 0.72;
      const meta = e.turbo > 0 ? Math.min(1, e.turbo / 0.8) : 0; empuje += (meta - empuje) * Math.min(1, Math.max(0, t - tAnt) * 9); tAnt = t;
      const noche = pal.noche, lum = [], br = mez(pal.s[2], pal.s[1], 0.35);
      // destellos → sombreador
      const R = [[0, 0, 0, 50], [0, 0, 0, 50], [0, 0, 0, 50]];
      e.rayos.filter((r) => r.on).sort((a, b) => b.vida - a.vida).slice(0, 3).forEach((r, i) => { R[i] = [r.sx, r.sy, r.fuerza * Math.max(0, r.vida / r.max) * (red ? 0.4 : 1), r.radio]; });
      pro(e.x, 1); const bx = P.x, by = P.y;
      m.empieza(t, { uS0: pal.s[0], uS1: pal.s[1], uS2: pal.s[2], uN0: pal.n[0], uN1: pal.n[1], uA0: pal.a[0], uA1: pal.a[1], uHor: HOR, uBY: BY, uF: F, uCx: cam, uD: e.D % 512, uBx: bx, uVel: e.v, uElec: e.turbo > 0 ? 1 : 0, uNch: noche, uR0: R[0], uR1: R[1], uR2: R[2] }, br, Math.max(noche, 0.5));
      m.limpia();

      // garzas
      for (let i = 0; i < 3; i++) { const L = W + 160, x = ((i * 97 - t * 17 - cam * 6) % L + L) % L - 60, y = HOR * (0.55 + i * 0.1) + Math.sin(t + i * 2) * 5; m.hz = 0.2; fr('garza_vuela', Math.floor(t * 11 + i * 3), x, y, 0.45); }
      m.limpia();

      // decorado de las orillas: manglares y palafitos lejanos
      const orden = [];
      for (let n = Math.ceil((e.D + 0.6) / 3.1); n * 3.1 < e.D + 40; n++) for (let l = -1; l <= 1; l += 2) {
        const q = azar(n * 2 + (l > 0 ? 1 : 0)); if (q < 0.30) continue;
        orden.push({ k: q > 0.86 ? 'casa' : 'manglar', x: l * (4.9 + azar(n * 5 + l) * 4.5 + (q > 0.86 ? 2 : 0)), rel: n * 3.1 - e.D, q, l });
      }
      for (const o of e.objs) if (o.on) { const rel = o.z - e.D; if (rel > 0.42 && rel < 41) orden.push({ k: 'o', o, rel, x: o.x }); }
      orden.push({ k: 'barco', rel: 1.001, x: e.x });
      orden.sort((a, b) => b.rel - a.rel);

      for (const d of orden) {
        const rel = d.rel, hz = clamp((rel - 5) / 34, 0, 0.86); m.limpia(); m.hz = hz;
        if (d.k === 'barco') { barco(e, bx, by, lum); continue; }
        pro(d.x, rel); const x = P.x, y = P.y, s = P.e; if (x < -190 * s - 20 || x > W + 190 * s + 20) continue;
        if (d.k === 'manglar') { fr('manglar_viento', Math.floor(t * 4 + d.q * 9), x, y, s * 1.35, d.q > 0.6, 0.35); continue; }
        if (d.k === 'casa') { fr(d.q > 0.93 ? 'palafito_fijo' : 'palafito2_fijo', 0, x, y, s, d.l > 0, 0.35); continue; }
        objeto(e, d.o, x, y, s, rel, hz, lum);
      }
      m.limpia();
      for (const g of e.vuelos) if (g.on) { const k = g.k, x = lerp(g.x0, g.x1, k), y = lerp(g.y0, g.y1, k) - Math.sin(k * Math.PI) * 60; m.em = 0.4; fr('arepa_gira', Math.floor(t * 18), x, y + 16 * lerp(1, g.e, k), lerp(1, g.e, k)); m.limpia(); lum.push(['punto', x, y, 14, [1, 0.8, 0.4], 0.5]); }

      if (e.turbo > 0) m.luz(bx, by - 40, 40, 170, [0.7, 0.55, 1], 1.1);
      const f = R[0][2] + R[1][2] + R[2][2], am = pal.amb.map((v, i) => v + [0.20, 0.18, 0.32][i] * Math.min(1.2, f) * 0.8);
      m.ilumina({ amb: am, sol: pal.sol, dir: [0.35, 0.62, 0.70] });

      // ---------------- luz añadida
      m.suma();
      for (const l of lum) {
        if (l[0] === 'punto') halo(l[1], l[2], l[3], l[4], l[5]);
        else if (l[0] === 'farol') { halo(l[1], l[2], l[3], [1, 0.62, 0.25], 0.5 * l[4]); halo(l[1], l[2], l[3] * 0.3, [1, 0.9, 0.65], 0.8 * l[4]); m.color([1, 0.62, 0.28], 0.13 * l[4]); for (let i = 0; i < 6; i++) { const w = l[3] * (0.35 - i * 0.03) * (0.7 + 0.3 * Math.sin(t * 6 + i * 2 + l[1])); m.caja(l[1] - w + Math.sin(t * 4 + i) * 2, l[5] + i * l[3] * 0.16, w * 2, Math.max(1, l[3] * 0.05)); } }
        else if (l[0] === 'zona') zona(l, t, 0);
        else if (l[0] === 'marca') marca(l, t, 0);
        else if (l[0] === 'mol') molino(l, t);
      }
      for (const r of e.rayos) {
        if (!r.on || !r.seg) continue; const k = r.vida / r.max, p = k > 0.7 || (k > 0.35 && k < 0.55) ? 1 : k * 0.8;
        for (const s of r.seg) { m.color([0.5, 0.38, 1], 0.30 * p); linea(s[0], s[1], s[2], s[3], s[4] * r.g * 3.2, s[4] * r.g * 3.2); }
        for (const s of r.seg) { m.color([0.94, 0.92, 1], p); linea(s[0], s[1], s[2], s[3], Math.max(0.45, s[4] * r.g), Math.max(0.45, s[4] * r.g)); }
        if (r.golpe) { halo(r.sx, r.y1, 60 * r.g, [0.6, 0.5, 1], 0.8 * p); halo(r.sx, r.y1, 20 * r.g, [1, 1, 1], p); anillo(r.sx, r.y1, (1 - k) * 90 * r.g, 0.3, 30, [0.75, 0.7, 1], k, 0, 2); }
      }
      if (e.turbo > 0) { halo(bx, by - 40, 88 + Math.sin(t * 40) * 6, [0.45, 0.3, 1], 0.45); if (!red) chispazos(t, bx, by); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + 0.12, r = ((t * 1.7 + azar(i)) % 1), x = W / 2 + Math.cos(a) * r * W * 0.9, y = HOR + Math.sin(a) * r * H * 0.7; m.color([0.7, 0.6, 1], r * 0.35); linea(x, y, W / 2 + Math.cos(a) * (r + 0.09) * W * 0.9, HOR + Math.sin(a) * (r + 0.09) * H * 0.7, 0.4, 0.9); } }
      for (const q of e.parts) { if (!q.on || q.k === 0) continue; const k = q.vida / q.max; m.color(q.c, Math.min(1, k * 1.8)); m.caja(Math.round(q.x), Math.round(q.y), q.s, q.s); halo(q.x + 1, q.y + 1, 7, q.c, k * 0.45); }

      // ---------------- encima
      m.encima(); m.limpia();
      for (const l of lum) if (l[0] === 'zona') zona(l, t, 1); else if (l[0] === 'marca') marca(l, t, 1);
      for (const q of e.parts) { if (!q.on || q.k !== 0) continue; const k = q.vida / q.max; m.color(mez([0.86, 0.93, 1], pal.a[1], noche * 0.35), Math.min(1, k * 1.6) * 0.85); m.caja(Math.round(q.x), Math.round(q.y), q.s, q.s); }
      const ll = pal.lluvia; if (ll > 0.02 && !red) for (let i = 0; i < 120 * ll; i++) { const z = 0.5 + azar(i + 9) * 0.9, y = (azar(i) * H + t * 640 * z) % (H + 20) - 10, x = ((azar(i + 200) * W * 1.3 - y * 0.12 - e.x * 20 * z) % W + W) % W; m.color([0.78, 0.84, 1], 0.26 * z); m.trapo(x, y, x + 0.8, y, x - 1.2, y + 13 * z, x - 2, y + 13 * z); }
      m.limpia();
      m.termina({ halo: 0.34 + noche * 0.42, umbral: 0.86 - noche * 0.2, rayos: 0, vin: 0.55, off: [e.ox, e.oy], golpe: red ? 0 : e.golpe, gris: e.gris, flash: [0.86, 0.84, 1, red ? 0 : e.flash], vel: red ? 0 : empuje, velC: [lerp(W / 2, bx, 0.6), lerp(HOR, by, 0.45)], velT: VOLT });
    }

    // chispas alrededor del barco en turbo: cambian de forma 30 veces por segundo, no en cada fotograma
    let arcos = [], arcoT = -1;
    function chispazos(t, bx, by) {
      const n = Math.floor(t * 30);
      if (n !== arcoT) { arcoT = n; arcos = []; for (let i = 0; i < 3; i++) { const a = Math.random() * TAU; arcos.push(...hazRayo(Math.cos(a) * 20, -40 + Math.sin(a) * 30, Math.cos(a) * 62, -36 + Math.sin(a) * 56, 0)); } }
      m.color([0.8, 0.75, 1], 0.8); for (const q of arcos) linea(bx + q[0], by + q[1], bx + q[2], by + q[3], 0.6, 0.6);
    }

    function barco(e, bx, by, lum) {
      const f = clamp(Math.round(2 - e.incl * 2), 0, 4), y = by + Math.sin(e.t * 5.2) * 1.4 - (e.turbo > 0 ? 3 : 0), k = F / 84;
      m.limpia(); if (e.inv > 0 && Math.floor(e.t * 15) % 2 === 0) return;
      m.color([0, 0, 0.05], 0.4); m.quad(tSombra, 0, 0, 32, 32, bx - 50 * k, by - 16 * k, 100 * k, 34 * k); m.limpia();
      m.em = 0.10 + pal.noche * 0.08; fr('lancha_gira', f, bx, y, k); m.limpia();
      const q = S('lancha_gira').f[f], fx = bx + [48, 26, 0, -26, -48][f] * k, fy = y + (q[5] + 8) * k; e.farolX = fx; e.farolY = fy;
      m.luz(fx, fy - 6, 60, 170 * k, [1, 0.74, 0.44], 0.20 + pal.noche * 0.34); m.luz(bx, by - 40 * k, 90, 90 * k, [0.9, 0.85, 1], 0.16 * pal.noche);
      lum.push(['punto', fx, fy, 26 * k, [1, 0.6, 0.25], 0.42]); lum.push(['punto', fx, fy, 9 * k, [1, 0.95, 0.75], 0.9]);
    }

    function objeto(e, o, x, y, s, rel, hz, lum) {
      const t = e.t, f = Math.floor(t * 8 + o.ph), v = 1 - hz, esp = 0.3 * v; if (rel < 0.8) m.a = clamp((rel - 0.42) / 0.38, 0, 1);
      const a = m.a;
      if (o.k === 'palafito') {
        const izq = o.lado < 0, rx = pro(o.lado * 3.55, rel).x; fr(o.v ? 'palafito2_fijo' : 'palafito_fijo', 0, rx, y, s, !izq, 0.4);
        const px = 1 / PX, cx = pro(o.lado * 1.92, rel).x, cy = y - 0.52 * px * s; m.em = 0.12; fr((o.v ? 'clienta_' : 'cliente_') + (o.hecho ? 'feliz' : 'saluda'), Math.floor(t * (o.hecho ? 12 : 8)), cx, cy, s, izq); m.em = 0; o.cx = cx; o.cy = cy - 40 * s; o.ce = s;
        const lx = rx + (izq ? 1 : -1) * 0.8 * px * s, ly = y - 1.66 * px * s; if (rel < 16) m.luz(lx, ly, 20, 90 * s, [1, 0.74, 0.4], 0.9 * a);
        lum.push(['farol', lx, ly, 30 * s, v * a, y]); lum.push(['farol', cx + (izq ? 1 : -1) * 0.27 * px * s, cy - 0.22 * px * s, 16 * s, v * a, y]);
        if (!o.hecho && !o.falla) lum.push(['zona', pro(o.zx, rel).x, y, F / rel, clamp(v * 1.3, 0, 1) * a, o.cerca]);
        return;
      }
      if (o.k === 'moneda') { m.em = 0.5; fr('moneda_gira', Math.floor(t * 12 + o.ph), x, y - 6 * s, s * 0.8); if (rel < 14) lum.push(['punto', x, y - 22 * s, 18 * s, [1, 0.75, 0.25], 0.4 * v]); return; }
      if (o.k === 'brasa') { fr('brasa_arde', Math.floor(t * 12), x, y, s * 1.15, false, esp); if (rel < 16) m.luz(x, y - 26 * s, 18, 90 * s, [1, 0.5, 0.18], 1); lum.push(['punto', x, y - 26 * s, 40 * s, [1, 0.45, 0.12], 0.6 * v]); return; }
      if (o.k === 'marca') { lum.push(['marca', x, y, F / rel, o.t0, a]); return; }
      if (o.k === 'remolino') { elipse(x, y, F / rel * 0.95, F / rel * 0.30, [0.01, 0.02, 0.08], 0.75 * a); m.limpia(); lum.push(['mol', x, y, F / rel, v * a]); return; }
      if (o.k === 'tronco') fr('tronco_flota', Math.floor(t * 4 + o.ph), x, y, s, o.ph > 4, esp);
      else if (o.k === 'caiman') { fr(rel < 5.5 ? 'caiman_muerde' : 'caiman_nada', f, x, y, s * 1.15); if (rel < 20) lum.push(['punto', x, y - 9 * s, 16 * s, [1, 0.8, 0.2], 0.3 * v]); }
      else if (o.k === 'boya') { fr('boya_flota', f, x, y, s, false, esp); if (Math.floor(t * 2.5 + o.ph) % 2 === 0) { if (rel < 14) m.luz(x, y - 44 * s, 12, 60 * s, [1, 0.2, 0.15], 1); lum.push(['punto', x, y - 46 * s, 26 * s, [1, 0.2, 0.15], 0.8 * v]); } }
      else if (o.k === 'bidon') fr('bidon_flota', f, x, y, s, false, esp);
      else if (o.k === 'lancha2') { fr('lancha2_va', Math.floor(t * 7), x, y, s * 0.75, false, esp); if (rel < 20) m.luz(x, y - 24 * s, 24, 90 * s, [1, 0.86, 0.6], 0.9); lum.push(['farol', x, y - 20 * s, 34 * s, v * a, y]); }
    }
    function zona(l, t, paso) { // dónde pasar para entregar: aro de luz y columna suave
      const x = l[1], y = l[2], r = l[3] * 0.52, a = l[4], c = l[5] ? [0.55, 1, 0.45] : [1, 0.76, 0.12], q = 0.75 + 0.25 * Math.sin(t * 7), g = r > 26 ? 3 : r > 11 ? 2 : 1;
      if (!paso) { halo(x, y, r * 1.6, c, 0.32 * a); m.color(c, 0.16 * a * q); for (let i = 0; i < 4; i++) m.trapo(x - r * (1 - i * 0.2), y, x + r * (1 - i * 0.2), y, x + r * (0.9 - i * 0.2), y - r * (3 - i * 0.5), x - r * (0.9 - i * 0.2), y - r * (3 - i * 0.5)); return; }
      elipse(x, y, r * 1.15, r * 0.38, c, 0.30 * a);
      const n = clamp(Math.round(r * 0.9), 10, 36); anillo(x, y + g, r, 0.32, n, [0.12, 0.05, 0.1], 0.6 * a, t * 1.2, g); anillo(x, y, r, 0.32, n, c, a, t * 1.2, g); anillo(x, y, r * 0.33, 0.32, n >> 1, [1, 1, 0.9], 0.9 * a * q, -t * 2, Math.max(1, g - 1));
      const f = y - r * 1.5 - Math.abs(Math.sin(t * 5)) * r * 0.5, h = r * 0.34; if (r > 7) { m.color([0.12, 0.05, 0.1], 0.7 * a); m.trapo(x - h * 1.35, f - h * 0.3, x + h * 1.35, f - h * 0.3, x, f + h * 1.5, x, f + h * 1.5); m.color(c, a); m.trapo(x - h, f, x + h, f, x, f + h, x, f + h); }
    }
    function marca(l, t, paso) { // aviso de rayo: se cierra hasta que cae
      const x = l[1], y = l[2], k = clamp(l[4], 0, 1), r = l[3] * (0.42 + 0.75 * (1 - k)), a = l[5], c = k > 0.7 ? [1, 0.35, 0.65] : [0.78, 0.62, 1], p = Math.floor(t * (6 + k * 16)) % 2 ? 1 : 0.55, g = l[3] > 40 ? 3 : l[3] > 20 ? 2 : 1;
      if (!paso) { halo(x, y, l[3] * 0.9, c, (0.3 + k * 0.5) * a); m.color(c, 0.06 + 0.16 * k * p); m.trapo(x - 2, 0, x + 2, 0, x + l[3] * 0.36, y, x - l[3] * 0.36, y); return; }
      elipse(x, y, l[3] * 0.46, l[3] * 0.15, c, (0.25 + 0.45 * k * p) * a); anillo(x, y, r, 0.32, 30, c, a * p, t * 3, g); anillo(x, y, l[3] * 0.42, 0.32, 22, [1, 1, 1], a * (0.4 + k * 0.6), -t * 2, g);
    }
    function molino(l, t) { for (let b = 0; b < 3; b++) for (let i = 0; i < 22; i++) { const k = i / 22, a = b * TAU / 3 + k * 4.4 - t * 3.4, r = l[3] * (0.10 + 0.82 * k); m.color([0.7, 0.9, 1], (0.75 - k * 0.55) * l[4]); const s = l[3] > 40 ? 2 : 1; m.caja(Math.round(l[1] + Math.cos(a) * r), Math.round(l[2] + Math.sin(a) * r * 0.32), s + 1, s); } }

    function icono(n, cv) { const q = S(n).f[0]; cv.width = q[2]; cv.height = q[3]; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(hoja.img, q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]); }
    return window.Motor.hoja(m, '/games/catatumbo/sprites/catatumbo', V).then((h) => {
      hoja = h;
      return { tam, pinta, motor: m, icono, hazRayo, FASES, pro(x, rel, x0) { cam = x0 * 0.72; const q = pro(x, rel); return { x: q.x, y: q.y, e: q.e }; }, get W() { return W; }, get H() { return H; }, get HOR() { return HOR; }, get BY() { return BY; }, get F() { return F; } };
    });
  }
  window.CatatumboEscena = { crear, FASES };
})();
