/*
 * Carrera de arepas · escena
 * --------------------------
 * Todo lo que se ve: cielo con nubes, cinco paisajes de Venezuela, luz según la hora, clima, personajes y efectos.
 * El juego (carrera.js) trabaja en unidades de mundo; aquí 1 unidad = 2 píxeles de arte (K).
 * Los sprites salen de SpriteKiln (scripts/juegos/modelos) y los paisajes de scripts/juegos/paisajes.py.
 */
(function () {
  'use strict';
  const K = 2, TAU = Math.PI * 2, V = 1;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), suave = (t) => t * t * (3 - 2 * t);
  const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const azar = (n) => { let t = (n * 374761393 + 668265263) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

  // ---------------------------------------------------------------- paisajes
  // par = cuánto se mueve cada capa; off = px desde el suelo hasta el pie de la capa; hunde = cuánto baja en pantallas apaisadas
  const BIOMAS = [
    { id: 'caracas', nombre: 'Caracas', sub: 'A los pies del Ávila', off: [70, 48, 22], hunde: 1, calle: true, clima: 'petalos', props: ['farola_fijo', 'palma2_viento', 'perrero_fijo', 'palma_viento'], paso: 118 },
    { id: 'playa', nombre: 'Morrocoy', sub: 'Arena, cayos y mar', off: [104, 28, -2], hunde: 0, clima: 'brisa', props: ['palma_viento', 'palma2_viento', 'palma_viento'], paso: 150, barcas: true },
    { id: 'llanos', nombre: 'Los Llanos', sub: 'Tierra de moriches', off: [66, 34, -2], hunde: 0, clima: 'semillas', props: ['moriche_viento', 'cebu_pasta', 'cebu_pasta', 'moriche_viento'], paso: 132, aves: true },
    { id: 'sabana', nombre: 'Gran Sabana', sub: 'El Salto Ángel, al fondo', off: [58, 34, -2], hunde: 1, clima: 'lluvia', props: ['moriche_viento', 'palma2_viento', 'moriche_viento'], paso: 170, aves: true },
    { id: 'andes', nombre: 'Mérida', sub: 'Páramo y nieve', off: [70, 40, -2], hunde: 1, clima: 'nieve', props: ['frailejon_fijo', 'frailejon_fijo', 'farola_fijo', 'frailejon_fijo'], paso: 84 },
  ];
  const PAR = [0.05, 0.13, 0.28, 0.5], BRUMA = [0.42, 0.2, 0.06];

  // ---------------------------------------------------------------- hora del día: 0 día, 1 ocaso, 2 noche
  const HORA = [
    { c: ['#1f74d2', '#5fb2ee', '#b4e0f4', '#ffeecb'], amb: [0.70, 0.74, 0.84], sol: [0.40, 0.36, 0.24], nub: ['#8fb4d8', '#ffffff'] },
    { c: ['#2d2a78', '#8c3f8c', '#f2694e', '#ffcb68'], amb: [0.66, 0.48, 0.62], sol: [0.72, 0.40, 0.18], nub: ['#7a3a80', '#ffb27a'] },
    { c: ['#050920', '#0f1a4c', '#25366f', '#46549a'], amb: [0.27, 0.31, 0.56], sol: [0.24, 0.29, 0.46], nub: ['#141c48', '#5a6bb0'] },
  ].map((h) => ({ c: h.c.map(hex), amb: h.amb, sol: h.sol, nub: h.nub.map(hex) }));
  const mez = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  const CIELO = `
uniform vec3 uC0,uC1,uC2,uC3,uNa,uNb; uniform vec2 uSolP,uLunaP; uniform float uNch,uOca,uCam,uHor,uNub;
vec3 grad(float u){ return u<.45?mix(uC0,uC1,u/.45):u<.8?mix(uC1,uC2,(u-.45)/.35):mix(uC2,uC3,(u-.8)/.2); }
void main(){
  vec2 p=floor(vec2(vUv.x,1.-vUv.y)*uRes)+.5; float b=bayer(p);
  float u=clamp(p.y/uHor,0.,1.); vec3 c=grad(clamp(floor(u*34.+b)/34.,0.,1.));
  float ds=length(p-uSolP);
  c+=vec3(1.,.72,.38)*(exp(-ds/40.)*.45+exp(-ds/150.)*.16)*(.35+uOca*.45)*(1.-uNch);
  // estrellas y luna
  if(uNch>.02){
    vec2 g=floor(p/7.); vec4 h=texture(uRuido,(g+.5)/256.); vec2 f=floor(fract(p/7.)*7.);
    if(h.r>.84&&f==floor(h.gb*6.)) c+=vec3(1.,1.,1.15)*uNch*(.45+.55*sin(uT*(1.+h.a*3.)+h.g*30.))*(1.-u*.7);
    float via=fbm(vec2(p.x+p.y*.7,p.y*1.6-p.x*.5)*.016); c+=vec3(.10,.12,.24)*smoothstep(.45,.75,via)*(.6+.4*b)*uNch*(1.-u);
    vec2 l=p-uLunaP; float dl=length(l); c+=vec3(.45,.55,1.)*exp(-dl/60.)*.3*uNch*step(19.,dl);
    if(dl<19.){ float cr=smoothstep(6.,4.,length(l-vec2(-6.,-4.)))+smoothstep(4.,2.5,length(l-vec2(7.,5.)))+smoothstep(3.,2.,length(l-vec2(3.,-9.))); vec3 m=mix(vec3(.90,.90,.84),vec3(.66,.68,.74),clamp(cr+smoothstep(4.,20.,l.x+l.y*.6)*.5,0.,1.)); c=mix(c,m,uNch); }
  }
  if(ds<21.) c=mix(c,ds<17.?vec3(1.,.94,.62):vec3(1.,.80,.32),1.-uNch);
  // tres capas de nubes: altas y finas, cúmulos medios y un banco bajo
  if(p.y<uHor*1.4) for(int k=0;k<3;k++){ // más abajo siempre lo tapa el suelo
    float fk=float(k), esc=k==0?.012:k==1?.019:.026; vec2 pq=vec2(p.x+uCam*(.02+.03*fk)+uT*(3.-fk*.8)+fk*700.,p.y*(k==0?3.4:1.9)-fk*300.);
    float banda=k==0?smoothstep(.02,.15,u)*smoothstep(.6,.3,u):k==1?smoothstep(.10,.35,u)*smoothstep(.95,.62,u):smoothstep(.5,.85,u);
    float d=fbm(pq*esc); float um=mix(.86,.55-uNub*.09,banda)+.16*exp(-min(ds+uNch*999.,length(p-uLunaP)+(1.-uNch)*999.)/46.);
    if(d>um-.03){
      vec2 dir=vec2(clamp((mix(uSolP.x,uLunaP.x,uNch)-p.x)/uRes.x,-.7,.7),-1.5); float d2=fbm((pq+dir*9.)*esc);
      float l=clamp(.62+(d-d2)*7.-(d-um)*1.6,0.,1.); l=floor(l*4.+b)/4.;
      float al=smoothstep(um-.03,um+(k==0?.10:.02),d); al=floor(al*3.+b)/3.;
      vec3 nc=mix(uNa,uNb,l); nc+=vec3(1.,.55,.25)*exp(-ds/90.)*.3*(1.-uNch);
      c=mix(c,mix(nc,grad(u),k==0?.45:.22-.06*fk),clamp(al,0.,1.)*(k==0?.65:1.));
    }
  }
  o0=vec4(c,1.); o1=vec4(.5,.5,1.,1.);
}`;

  // ---------------------------------------------------------------- fuente pixelada para los "+25"
  const LETRAS = {
    0: 'www w.w w.w w.w www', 1: '.w. ww. .w. .w. www', 2: 'www ..w www w.. www', 3: 'www ..w .ww ..w www', 4: 'w.w w.w www ..w ..w', 5: 'www w.. www ..w www',
    6: 'www w.. www w.w www', 7: 'www ..w .w. .w. .w.', 8: 'www w.w www w.w www', 9: 'www w.w www ..w www', '+': '... .w. www .w. ...', x: '... w.w .w. w.w ...', '!': '.w. .w. .w. ... .w.',
  };
  function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function hazLetras() {
    const ks = Object.keys(LETRAS), c = lienzo(ks.length * 10, 14), x = c.getContext('2d'), donde = {};
    ks.forEach((k, i) => {
      donde[k] = i * 10;
      const f = LETRAS[k].split(' ');
      for (const [col, exp] of [['#2a1510', 1], ['#ffffff', 0]]) {
        x.fillStyle = col;
        f.forEach((fila, y) => [...fila].forEach((ch, q) => { if (ch === 'w') x.fillRect(i * 10 + 1 + q * 2 - exp + 1, 2 + y * 2 - exp, 2 + exp * 2, 2 + exp * 2); }));
      }
    });
    return { c, donde };
  }
  function crear(canvas, op) {
    const m = window.Motor.crear(canvas, { fondo: CIELO, fondoLento: true, captura: op.captura });
    if (!m) return Promise.reject(new Error('sin webgl2'));
    const letras = hazLetras(), tLetras = m.textura(letras.c), tHalo = m.halo(64, 2), tSombra = m.halo(32, 0.8);
    const capas = {}; // bioma → [capa0, capa1, capa2, suelo]
    let W = 0, H = 0, GY = 0, hoja = null;

    function cargaBioma(i) {
      const b = BIOMAS[i % BIOMAS.length];
      if (capas[b.id]) return capas[b.id].p;
      const o = capas[b.id] = { t: null };
      const M = window.Motor, ruta = `/games/carrera/paisajes/${b.id}_`, enJuego = !!hoja, espera = () => new Promise((r) => setTimeout(r, enJuego ? 24 : 0));
      const ims = ['0', '1', '2', 's'].map((n) => Promise.all([M.mapa(`${ruta}${n}.png?v=${V}`), M.mapa(`${ruta}${n}_n.png?v=${V}`)]));
      // en plena carrera, las texturas suben a la gráfica de una en una, en fotogramas distintos
      o.p = Promise.all(ims).then(async (pares) => {
        const t = []; for (const [a, z] of pares) { t.push(m.textura(a, z)); if (a.close) { a.close(); z.close(); } await espera(); }
        o.t = t;
      }).catch((e) => { delete capas[b.id]; throw e; });
      return o.p;
    }

    const S = (n) => hoja.s[n];
    // conjunto de fotogramas para el juego: medidas en unidades de mundo
    function conj(n, caja) {
      const f = S(n).f; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      f.forEach((q) => { x0 = Math.min(x0, q[4]); y0 = Math.min(y0, q[5]); x1 = Math.max(x1, q[4] + q[2]); y1 = Math.max(y1, q[5] + q[3]); });
      const w = (x1 - x0) / K, h = (y1 - y0) / K;
      return { n, w, h, pad: y1 / K, px: -x0 / K, py: -y0 / K, box: caja ? caja(w, h) : null };
    }
    function conjuntos() {
      const suelo = (w, h) => [3, 4, w - 6, h - 4];
      const ave = (n) => ({ n, w: 20, h: 14, pad: 0, px: 13, py: 31, box: [1, 4, 18, 6], ave: true });
      const chi = (n, box) => ({ n: 'chiguire_' + n, w: 46, h: 33, pad: 1, px: 18, py: 32, box });
      const pie = [8, 11, 28, 20];
      return {
        chiguireRun: chi('run', pie), chiguireJump: chi('jump', pie), chiguireDuck: chi('duck', [6, 19, 34, 12]), chiguireHit: chi('hit', pie), chiguireIdle: chi('idle', pie),
        iguana: conj('iguana_walk', (w, h) => [4, h - 14, w - 14, 12]), iguanaAplastada: conj('iguana_flat'),
        empanadas2: conj('empanadas2_fijo', suelo), empanadas4: conj('empanadas4_fijo', suelo), tequenos: conj('tequenos_fijo', suelo), tequenos2: conj('tequenos2_fijo', suelo),
        sacos2: conj('sacos2_fijo', suelo), sacos3: conj('sacos3_fijo', suelo), budare: conj('budare_arde', (w, h) => [2, 2, w - 10, h - 3]),
        coco: conj('coco_rueda', (w, h) => [1, 1, w - 2, h - 2]), zamuro: ave('zamuro_fly'), guacamaya: ave('guacamaya_fly'),
      };
    }

    function tam(w, h, pw, ph, suelo) { W = Math.round(w * K); H = Math.round(h * K); GY = Math.round(suelo * K); m.tam(W, H, pw, ph); }

    // fotograma f de la animación n con el punto de apoyo en (x, y), en px de arte
    function fr(n, f, x, y, flip, esc, rot) {
      const l = S(n).f, q = l[((f % l.length) + l.length) % l.length], e = esc || 1;
      if (flip) m.quad(hoja.tx, q[0], q[1], q[2], q[3], Math.round(x - (q[4] + q[2]) * e), Math.round(y + q[5] * e), -q[2] * e, q[3] * e, rot);
      else m.quad(hoja.tx, q[0], q[1], q[2], q[3], Math.round(x + q[4] * e), Math.round(y + q[5] * e), q[2] * e, q[3] * e, rot);
    }
    const halo = (x, y, r, c, a) => { m.color(c, a); m.quad(tHalo, 0, 0, 64, 64, x - r, y - r, r * 2, r * 2); };
    const sombra = (x, y, w, a) => { m.color([0.08, 0.03, 0.05], a); m.quad(tSombra, 0, 0, 32, 32, x - w / 2, y - 3, w, 7); m.limpia(); };
    function texto(s, x, y, c, a, e) { m.color(c, a); for (const ch of s) { const d = letras.donde[ch]; if (d !== undefined) m.quad(tLetras, d, 0, 9, 14, x, y, 9 * e, 14 * e); x += 8 * e; } }
    function tira(tx, y, camX, hz) {
      m.hz = hz; const L = tx.w, off = Math.round(((camX % L) + L) % L);
      for (let x = -off; x < W; x += L) m.quad(tx, 0, 0, L, tx.h, x, y, L, tx.h);
      m.hz = 0;
    }

    const hora = { noche: 0, ocaso: 0 };
    function pideHora(MIX) {
      const A = HORA[MIX.a], B = HORA[MIX.b], t = MIX.t;
      hora.c = A.c.map((c, i) => mez(c, B.c[i], t)); hora.amb = mez(A.amb, B.amb, t); hora.sol = mez(A.sol, B.sol, t); hora.nub = A.nub.map((c, i) => mez(c, B.nub[i], t)); hora.noche = MIX.night; hora.ocaso = MIX.dusk;
    }

    // un paisaje completo (menos el suelo). sube: 0 = escondido bajo tierra, 1 = en su sitio
    function paisaje(e, i, entra) {
      const b = BIOMAS[i], t = capas[b.id] && capas[b.id].t; if (!t) return;
      const alto = b.hunde ? clamp(350 - GY * 0.78, 0, 175) : 0, hunde = [alto, alto * 0.42, alto * 0.3];
      const pop = (k) => { const q = clamp(entra * 1.7 - k * 0.22, 0, 1); return 1 - Math.pow(1 - q, 3); };
      for (let k = 0; k < 3; k++) {
        const s = pop(k), h = t[k].h; if (s <= 0) continue;
        tira(t[k], Math.round(GY - b.off[k] - h + hunde[k] + (1 - s) * (h + 40)), e.camX * K * PAR[k], BRUMA[k] * (k ? 1 : 1 - e.noche * 0.4));
        if (k === 0 && b.id === 'caracas') teleferico(e, s, hunde[0]);
        if (k === 0 && b.id === 'sabana') m.limpia();
        if (k === 1 && b.barcas) barcas(e, s);
      }
      const s3 = pop(3), dy = (1 - s3) * 120;
      if (b.calle) calle(e, dy);
      props(e, b, dy);
    }
    function teleferico(e, s, hun) {
      const L = 1024, off = ((e.camX * K * PAR[0]) % L + L) % L; m.hz = 0.25;
      for (let i = 0; i < 3; i++) {
        const u = ((e.time * 0.012 + i / 3) % 1), x = ((560 + u * 380 - off) % L + L) % L, y = GY - 140 - u * 150 + hun + (1 - s) * 400;
        m.color([0.2, 0.22, 0.28], 0.9); m.caja(Math.round(x), Math.round(y) - 5, 1, 5); m.color([0.95, 0.25, 0.2], 1); m.caja(Math.round(x) - 3, Math.round(y), 7, 5); m.color([1, 0.9, 0.6], 1); m.caja(Math.round(x) - 2, Math.round(y) + 1, 5, 2);
      }
      m.limpia();
    }
    function barcas(e, s) {
      for (let i = 0; i < 2; i++) { const L = W + 260, x = ((i * 330 + 80 - e.camX * K * 0.18 - e.time * 5) % L + L) % L - 130; m.hz = 0.06; fr('penero_flota', Math.floor(e.time * 6) + i * 3, x, GY - 84 + i * 20 + (1 - s) * 160); }
      m.limpia();
    }
    const COCHES = ['buseta_va', 'carro1_va', 'carro3_va', 'carro2_va', 'buseta_va'];
    function calle(e, dy) {
      const y = GY - 30 + dy;
      m.color([0.80, 0.74, 0.64]); m.caja(0, y, W, 4); m.color([0.5, 0.45, 0.4]); m.caja(0, y + 4, W, 1); m.color([0.27, 0.26, 0.32]); m.caja(0, y + 5, W, 30);
      m.color([0.95, 0.85, 0.5]); const o = Math.round((e.camX * K * 0.5) % 40); for (let x = -o; x < W; x += 40) m.caja(x, y + 15, 18, 2);
      m.limpia();
      for (let i = 0; i < 5; i++) {
        const v = i % 2 ? 46 + i * 6 : -34 - i * 5, L = W + 700, x = ((i * 283 + e.time * v - e.camX * K * 0.5) % L + L) % L - 250; if (x < -110 || x > W + 110) continue;
        const der = i % 2 === 1, cy = y + (der ? 24 : 13); fr(COCHES[i], Math.floor(e.time * 7 + i), x, cy, !der);
        if (e.noche > 0.2) { const lx = x + (der ? 1 : -1) * (COCHES[i][0] === 'b' ? 52 : 40); m.luz(lx + (der ? 26 : -26), cy - 8, 14, 70, [1, 0.88, 0.6], e.noche * 0.9); e.faros.push(lx, cy - (COCHES[i][0] === 'b' ? 15 : 14)); }
      }
    }
    function props(e, b, dy) {
      const p0 = 0.62, cx = e.camX * K * p0, n0 = Math.floor((cx - 160) / b.paso), n1 = Math.ceil((cx + W + 160) / b.paso);
      for (let n = n0; n <= n1; n++) {
        const q = azar(n * 7 + 3), an = b.props[((n % b.props.length) + b.props.length) % b.props.length], x = n * b.paso + (q - 0.5) * b.paso * 0.5 - cx, y = GY + 3 + dy + (azar(n + 91) * 4 | 0);
        const flip = q > 0.5 && an[0] !== 'p' ? true : an[0] === 'c' && q > 0.4;
        m.hz = 0.16; m.r = m.g = 0.92; fr(an, Math.floor(e.time * (an[0] === 'c' ? 5 : 6) + n * 2), x, y, flip); m.limpia();
        if (an[0] === 'f' && an[1] === 'a' && e.noche + e.ocaso > 0.1) { const lx = x + (flip ? -16 : 16), a = clamp(e.noche + e.ocaso * 0.5, 0, 1); m.luz(lx, y - 84, 26, 110, [1, 0.72, 0.36], a * 0.8); e.focos.push(lx, y - 89, a); }
        if (an === 'perrero_fijo' && e.noche > 0.1) { m.luz(x + 8, y - 66, 20, 70, [1, 0.75, 0.42], e.noche * 0.6); e.focos.push(x + 10, y - 68, e.noche * 0.4); }
      }
    }

    function clima(e, b, a) {
      if (a <= 0.02 || op.quieto()) return;
      const N = b.clima === 'lluvia' ? 90 : b.clima === 'nieve' ? 80 : 34, t = e.time;
      for (let i = 0; i < N; i++) {
        const r = azar(i + 5), s = azar(i + 77), z = 0.6 + azar(i + 131) * 0.9;
        if (b.clima === 'lluvia') { const y = ((r * H + t * 620 * z) % (GY + 30)), x = ((s * W * 1.3 - e.camX * K * 0.9 * z - y * 0.18) % W + W) % W; m.color([0.78, 0.88, 1], 0.28 * a * z); m.quad(tHalo, 28, 28, 8, 8, x, y, 1, 11 * z, 0); }
        else if (b.clima === 'nieve') { const y = ((r * H + t * 38 * z) % (GY + 10)), x = ((s * W * 1.4 - e.camX * K * 0.5 * z + Math.sin(t + i) * 9) % W + W) % W; m.color([1, 1, 1], 0.9 * a); m.caja(Math.round(x), Math.round(y), z > 1.1 ? 3 : 2, z > 1.1 ? 3 : 2); }
        else if (b.clima === 'petalos') { const y = ((r * H + t * 30 * z) % (GY + 4)), x = ((s * W * 1.4 - e.camX * K * 0.7 * z + Math.sin(t * 1.6 + i) * 14) % W + W) % W; m.color([1, 0.82, 0.15], 0.95 * a); m.caja(Math.round(x), Math.round(y), (Math.sin(t * 5 + i) > 0 ? 3 : 2), 2); }
        else { const y = GY - 6 - r * 170 + Math.sin(t * 0.8 + i) * 12, x = ((s * W * 1.4 - e.camX * K * 0.55 * z - t * 14 * z) % W + W) % W; m.color(b.clima === 'brisa' ? [1, 1, 0.92] : [1, 0.95, 0.7], (0.35 + 0.35 * Math.sin(t * 2 + i)) * a); m.caja(Math.round(x), Math.round(y), 2, 1); }
      }
      m.limpia();
    }

    // ---------------------------------------------------------------- fotograma completo
    const TRI = [[1, 0.83, 0.1], [0.2, 0.45, 1], [1, 0.22, 0.2]]; let empuje = 0, tAnt = 0; // amarillo, azul y rojo; empuje: 0 normal, 1 en pleno turbo
    function pinta(e) {
      pideHora(e.MIX); e.noche = hora.noche; e.ocaso = hora.ocaso; e.focos = []; e.faros = [];
      const t = e.time, cam = e.camX, hor = GY - 40, p = e.hora, red = op.quieto();
      const arco = Math.min(hor * 0.72, 430), su = p / 0.56, lu = ((p - 0.5 + 1) % 1) / 0.56;
      const sol = su < 1 ? [W * (0.1 + su * 0.8), hor - Math.sin(Math.PI * su) * arco + 24] : [W * 0.9, hor + 120], luna = lu < 1 ? [W * (0.1 + lu * 0.8), hor - Math.sin(Math.PI * lu) * arco + 24] : [-90, hor + 200];
      const meta = e.power.turbo > 0 ? Math.min(1, e.power.turbo / 0.8) : 0; empuje += (meta - empuje) * Math.min(1, Math.max(0, t - tAnt) * 9); tAnt = t;
      const aura = mez([1, 0.78, 0.2], [1, 0.36, 0.14], 0.5 + 0.5 * Math.sin(t * 16));
      const br = mez(hora.c[2], hora.c[3], 0.45);
      const B0 = BIOMAS[e.bioma];
      m.empieza(red ? 0 : t, { uC0: hora.c[0], uC1: hora.c[1], uC2: hora.c[2], uC3: hora.c[3], uNa: hora.nub[0], uNb: hora.nub[1], uSolP: sol, uLunaP: luna, uNch: hora.noche, uOca: hora.ocaso, uCam: cam * K, uHor: GY * (B0.hunde ? 0.74 : 0.86), uNub: e.bioma === 3 || e.biomaAnt === 3 ? 0.9 : 0.35 }, br, hora.noche);
      m.limpia();
      const B = BIOMAS[e.bioma];

      // papagayos y aves del fondo
      for (let i = 0; i < 2; i++) { const L = W + 200, x = ((i * 260 + 90 - cam * K * 0.05 + Math.sin(t * 0.4 + i) * 24) % L + L) % L - 100, y = GY * (0.34 + i * 0.12) + Math.sin(t * 0.9 + i * 2) * 14; m.color([1, 1, 1], 0.5); for (let s = 1; s < 26; s++) m.caja(Math.round(x + 2 - s * 4 + s * s * 0.05), Math.round(y - 40 + s * 8), 1, 2); m.limpia(); fr('papagayo_vuela', Math.floor(t * 8) + i * 3, x, y); }
      if (B.aves) for (let i = 0; i < 6; i++) { const L = W + 500, x = ((-t * 26 - cam * K * 0.1) % L + L) % L - 60 + i * 34, y = GY * 0.5 + Math.abs(i - 2.5) * 13 + Math.sin(t * 2 + i) * 4; m.hz = 0.02; fr('corocoro_vuela', Math.floor(t * 12 + i * 2), x, y, false, 0.8); }
      m.limpia();
      if (e.cambio < 1 && e.biomaAnt >= 0) paisaje(e, e.biomaAnt, 1 - clamp(e.cambio * 1.5, 0, 1));
      paisaje(e, e.bioma, e.biomaAnt < 0 ? 1 : clamp((e.cambio - 0.16) / 0.84, 0, 1));

      // suelo: el del paisaje nuevo entra por la derecha
      const sx = Math.round((e.costura - cam) * K);
      const suelo = (i, x0, x1) => {
        const c = capas[BIOMAS[i].id], tx = c && c.t && c.t[3]; if (!tx || x1 <= x0) return;
        const L = tx.w, off = Math.round(((cam * K) % L + L) % L), y = GY - 12;
        for (let x = -off; x < x1; x += L) { const a = Math.max(x, x0), b = Math.min(x + L, x1); if (b > a) { m.quad(tx, a - x, 0, b - a, tx.h, a, y, b - a, tx.h); if (y + tx.h < H) m.quad(tx, a - x, tx.h - 1, b - a, 1, a, y + tx.h, b - a, H - y - tx.h); } }
      };
      if (sx > 0 && e.biomaAnt >= 0) { suelo(e.biomaAnt, 0, Math.min(W, sx)); suelo(e.bioma, Math.max(0, sx), W); } else suelo(e.bioma, 0, W);

      // sombras, obstáculos y enemigos
      const brillos = [], f0 = (o) => Math.floor(o.ph);
      for (const o of e.obstaculos) {
        if (!o.on) continue;
        const x = (o.prevX + (o.x - o.prevX) * e.alpha - cam) * K; if (x > W + 60) continue;
        const def = e.OBST[o.type], set = e.setOf(o.type), dive = def.swoop && o.dive >= 0 && o.dive < 1;
        sombra(x + set.w, GY + 1, set.ave ? 40 : set.w * 2.1, set.ave ? 0.28 : 0.4);
        if (o.dead > 0) { // pisado: la iguana queda plana; lo que vuela cae
          m.color([1, 1, 1], Math.min(1, o.dead * 3)); const u = 0.45 - o.dead;
          if (set.ave) fr(set.n === 'zamuro_fly' ? 'zamuro_dive' : set.n, f0(o), x + set.px * K, GY + (o.y + set.py + u * 40 + u * u * 420) * K); else fr('iguana_flat', 0, x + set.px * K, GY);
          m.limpia(); continue;
        }
        const f = Math.floor(t * (def.anim || 8) * 1.5 + o.ph);
        if (set.ave) fr(dive ? 'zamuro_dive' : set.n, f, x + set.px * K, GY + (o.y + set.py) * K);
        else fr(set.n, f, x + set.px * K, GY + (o.y + set.py) * K);
        if (def.swoop && o.dive < 0) brillos.push(['!', x + 16, GY + o.y * K - 26, [1, 0.25, 0.2], Math.floor(t * 9) % 2 ? 1 : 0.35]);
        if (o.type === 'budare') { const q = 0.8 + 0.2 * Math.sin(t * 17 + o.ph); m.luz(x + 24, GY - 8, 16, 74, [1, 0.5, 0.15], (0.5 + hora.noche) * q); brillos.push(['fuego', x + 24, GY - 8, null, q]); }
      }

      // monedas, arepas y potenciadores
      let luces = 0;
      for (const g of e.premios) {
        if (!g.on) continue;
        const x = (g.x - cam) * K + 13; if (x > W + 20 || x < -30) continue;
        const y = GY + g.y * K + 13 + (red ? 0 : Math.sin(t * 4 + g.ph) * 3);
        const n = g.type === 0 ? 'moneda_gira' : g.type === 1 ? 'arepa_gira' : g.type === 2 ? 'arepaoro_gira' : g.kind + '_gira';
        m.em = g.type === 3 ? 0.65 : 0.4 + hora.noche * 0.3; fr(n, Math.floor(t * 12 + g.ph * 2), x, y + 24); m.em = 0;
        if (g.type >= 2 || luces < 5) { luces++; m.luz(x, y, 18, g.type >= 2 ? 70 : 34, g.type === 3 ? [0.6, 0.85, 1] : [1, 0.78, 0.3], (0.2 + hora.noche * 0.3)); }
        brillos.push([g.type === 3 ? 'pot' : g.type === 2 ? 'oro' : 'mon', x, y, null, g.ph]);
      }

      // Chigüi
      const pj = e.pj, px = (e.PLAYER_X + 18) * K, py = GY + pj.y * K;
      sombra(px + 10, GY + 1, 78 - clamp(-pj.y, 0, 60) * 0.5, 0.45 * (1 + clamp(pj.y / 130, -0.8, 0)));
      if (e.power.turbo > 0 || e.rapido > 0.75) for (let i = 3; i > 0; i--) { m.color(e.power.turbo > 0 ? TRI[i - 1] : [1, 1, 1], e.power.turbo > 0 ? 0.62 - i * 0.1 : 0.10); m.mo = 1; fr(pj.n, pj.f - i, px - i * 13, py); m.limpia(); }
      if (e.power.turbo > 0) m.luz(px, py - 26, 30, 150, aura, 0.75);
      if (hora.noche > 0.1) m.luz(px + 30, py - 44, 40, 90, [1, 0.86, 0.66], hora.noche * 0.75);
      if (!pj.parpadea) { m.em = 0.12 + hora.noche * 0.14; fr(pj.n, pj.f, px, py); m.limpia(); }

      // luz
      const dirSol = hora.noche > 0.5 ? luna : sol, dx = clamp((dirSol[0] - W / 2) / W, -0.8, 0.8);
      m.ilumina({ amb: hora.amb, sol: hora.sol, dir: (() => { const v = [dx * 1.1, 0.62, 0.6], l = Math.hypot(...v); return v.map((q) => q / l); })() });

      // ---- resplandores (suman luz)
      m.suma();
      for (let i = 0; i < e.focos.length; i += 3) { const a = e.focos[i + 2]; halo(e.focos[i], e.focos[i + 1], 44, [1, 0.62, 0.25], 0.34 * a); halo(e.focos[i], e.focos[i + 1], 11, [1, 0.9, 0.65], 0.8 * a); m.color([1, 0.75, 0.4], 0.07 * a); const x = e.focos[i], y = e.focos[i + 1]; m.trapo(x - 4, y + 4, x + 4, y + 4, x + 40, GY, x - 40, GY); }
      for (let i = 0; i < e.faros.length; i += 2) halo(e.faros[i], e.faros[i + 1], 18, [1, 0.9, 0.6], 0.75 * hora.noche);
      for (const b of brillos) {
        if (b[0] === 'fuego') halo(b[1], b[2], 30, [1, 0.45, 0.1], 0.5 * b[4]);
        else if (b[0] === 'pot') { const q = 0.5 + 0.5 * Math.sin(t * 5 + b[4]); halo(b[1], b[2], 34 + q * 6, [0.35, 0.75, 1], 0.55); m.color([0.7, 0.92, 1], 0.7); for (let i = 0; i < 10; i++) { const a = t * 2 + i * TAU / 10; m.caja(Math.round(b[1] + Math.cos(a) * 22), Math.round(b[2] + Math.sin(a) * 22), 2, 2); } }
        else if (b[0] === 'oro') halo(b[1], b[2], 32, [1, 0.75, 0.2], 0.6);
        else if (b[0] === 'mon') { const f = (t * 0.9 + b[4]) % 1.6; if (f < 0.25) { const s = Math.sin(f / 0.25 * Math.PI) * 6; m.color([1, 1, 0.85], 0.9); m.caja(b[1] + 5 - s, b[2] - 7, s * 2 + 1, 1); m.caja(b[1] + 5, b[2] - 7 - s, 1, s * 2 + 1); } }
      }
      if (e.power.turbo > 0) { halo(px, py - 24, 66 + Math.sin(t * 30) * 5, aura, 0.38); for (let i = 0; i < 9; i++) { const a = t * 6 + i * TAU / 9, q = 40 + 8 * Math.sin(t * 9 + i * 2), x = Math.round(px + 6 + Math.cos(a) * q), y = Math.round(py - 26 + Math.sin(a) * q * 0.72); m.color(TRI[i % 3], 1); m.caja(x - 2, y, 5, 1); m.caja(x, y - 2, 1, 5); } }
      if (e.power.escudo > 0) { halo(px + 4, py - 24, 54, [0.3, 0.7, 1], 0.32); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, b = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(a * 2 - t * 5), 3); m.color([0.6, 0.9, 1], b); m.caja(Math.round(px + 6 + Math.cos(a) * 50), Math.round(py - 26 + Math.sin(a) * 38), 2, 2); } }
      if (e.power.iman > 0 && !red) for (let i = 0; i < 3; i++) { const u = (t * 1.4 + i / 3) % 1, r = (1 - u) * 90 + 26; m.color([1, 0.35, 0.3], u * 0.4); for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; m.caja(px + 6 + Math.cos(a) * r, py - 26 + Math.sin(a) * r * 0.85, 2, 2); } }
      // líneas de velocidad
      const vel = e.power.turbo > 0 ? 1 : clamp((e.rapido - 0.35) * 1.3, 0, 0.8);
      if (vel > 0.02 && !red && e.corre) for (let i = 0; i < 16; i++) { const z = azar(i * 13), y = GY * (0.35 + 0.63 * azar(i * 29)), L = W + 200, x = L - ((t * (700 + z * 900) + z * 999) % L) - 60; m.color([1, 1, 1], 0.16 * vel); m.caja(x, y, 40 + z * 70, 1); }
      // partículas que brillan
      for (const q of e.parts) {
        if (!q.on || q.kind === 0 || q.kind === 4) continue;
        const k = q.life / q.max, c = q.kind === 3 ? e.FW[q.col] : q.kind === 1 ? [1, 0.97, 0.85] : [1, 0.8, 0.25], s = k > 0.55 ? 3 : 2;
        m.color(c, Math.min(1, k * 1.7)); m.caja(Math.round(q.x * K), Math.round(q.y * K), s, s); halo(q.x * K + 1, q.y * K + 1, q.kind === 3 ? 13 : 8, c, k * 0.5);
        if (q.kind === 3) { m.color(c, k * 0.5); m.caja(q.x * K - q.vx * 0.05, q.y * K - q.vy * 0.05, 2, 2); }
      }
      if (e.MIX.night > 0.2) for (let i = 0; i < 18; i++) { const a = e.MIX.night * (0.5 + 0.5 * Math.sin(t * 3 + i * 1.9)); if (a < 0.1) continue; const x = ((azar(i) * W * 1.4 - cam * K * 0.7 + Math.sin(t * 0.7 + i) * 16) % W + W) % W, y = GY - 14 - azar(i + 40) * 90 + Math.sin(t * 1.1 + i) * 8; halo(x, y, 9, [0.75, 1, 0.35], a * 0.7); m.color([0.9, 1, 0.6], a); m.caja(Math.round(x), Math.round(y), 2, 2); }

      // ---- encima, sin iluminar
      m.encima(); m.limpia();
      for (const q of e.parts) {
        if (!q.on || (q.kind !== 0 && q.kind !== 4)) continue;
        const k = q.life / q.max;
        if (q.kind === 0) { const n = hora.noche, r = 4 + (1 - k) * 9; m.color([lerp(0.95, 0.42, n), lerp(0.87, 0.4, n), lerp(0.74, 0.56, n)], k * 0.55); m.quad(tSombra, 0, 0, 32, 32, q.x * K - r, q.y * K - r, r * 2, r * 2); }
        else { m.color(q.x * 7 % 2 > 1 ? [0.85, 0.6, 0.32] : [0.98, 0.82, 0.5], Math.min(1, k * 2)); m.quad(tSombra, 14, 14, 3, 3, q.x * K, q.y * K, 5, 5, t * 9 + q.vx); }
      }
      clima(e, B, e.biomaAnt < 0 ? 1 : e.cambio);
      for (const b of brillos) if (b[0] === '!') texto('!', b[1], b[2], b[3], b[4], 2);
      for (const q of e.pops) { if (!q.on) continue; const k = 1 - q.life / 0.8, es = k < 0.15 ? 0.6 + k / 0.15 * 0.7 : 1.3 - Math.min(0.3, (k - 0.15) * 2); texto(q.str, q.x * K, q.y * K, q.c, Math.min(1, q.life / 0.25), es * q.g); }

      m.termina({ halo: 0.26 + hora.noche * 0.7 + hora.ocaso * 0.08, umbral: 0.9 - hora.noche * 0.3, rayos: red ? 0 : hora.ocaso * 0.26, solX: sol[0], solY: sol[1], vin: 0.42, off: [e.ox * K, e.oy * K], golpe: e.golpe, gris: e.gris, flash: [1, 0.96, 0.9, e.flash], tinte: hora.ocaso > 0 ? mez([1, 1, 1], [1.05, 0.98, 0.95], hora.ocaso) : [1, 1, 1], vel: red ? 0 : empuje, velC: [px + 20, py - 20], velT: TRI });
    }

    function icono(n, cv, k) {
      const q = S(n).f[0]; cv.width = q[2]; cv.height = q[3];
      const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(hoja.img, q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]);
    }

    return Promise.all([window.Motor.hoja(m, '/games/carrera/sprites/carrera', V), cargaBioma(0)]).then(([h]) => { hoja = h; return { SPR: conjuntos(), motor: m, tam, pinta, icono, cargaBioma, lista: (i) => !!(capas[BIOMAS[i].id] && capas[BIOMAS[i].id].t), BIOMAS, K }; });
  }
  window.CarreraEscena = { crear, BIOMAS };
})();
