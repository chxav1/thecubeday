/*
 * The Cube Games · motor gráfico
 * ------------------------------
 * Pixel art con luz de verdad. Todo se pinta a baja resolución ("píxeles de arte") y se escala al final:
 *   1. fondo      un sombreador propio de cada juego (cielo, nubes, agua)
 *   2. sprites    color + relieve (mapa de normales de SpriteKiln) + brillo propio
 *   3. luz        ambiente + sol o luna + hasta 24 focos (farolas, rayos, monedas) sobre el relieve
 *   4. encima     resplandores que suman luz y textos sin iluminar
 *   5. final      halo alrededor de lo que brilla, rayos de sol, viñeta, destello y escalado nítido
 *
 *   const m = Motor.crear(canvas, { fondo: 'código GLSL', uniformes: {...} });
 *   m.tam(anchoArte, altoArte, anchoPx, altoPx)
 *   m.empieza(); m.spr(...); m.luz(...); m.ilumina({...}); m.suma(); ...; m.encima(); ...; m.termina({...});
 */
(function () {
  'use strict';
  const MAXQ = 5000, FL = 12, MAXL = 24;

  const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos; layout(location=1) in vec2 aUv; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aPar;
uniform vec2 uRes, uTs; out vec2 vUv; out vec4 vCol; out vec2 vPos; flat out vec4 vPar;
void main(){ vUv=aUv/uTs; vCol=aCol; vPar=aPar; vPos=aPos; vec2 c=aPos/uRes*2.-1.; gl_Position=vec4(c.x,-c.y,0.,1.); }`;
  // aPar: x = bruma, y = brillo propio, z = modo (0 normal, 1 silueta de color, 2 reflejo en el agua, 3 mece con el viento), w = -1 si va volteado
  const FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec4 vCol; in vec2 vPos; flat in vec4 vPar;
uniform sampler2D uTex, uNrm; uniform vec3 uBruma; uniform float uNoche, uT; uniform vec2 uTs;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  vec2 uv=vUv;
  if(vPar.z>1.5&&vPar.z<2.5){ uv.x+=floor(sin(vPos.y*.9+uT*5.)*1.6+sin(vPos.y*.37-uT*3.)*1.4+.5)/uTs.x; }
  vec4 t=texture(uTex,uv); if(t.a*vCol.a<.02) discard;
  vec4 n=texture(uNrm,uv);
  float em=n.b;
  vec3 c=t.rgb*mix(mix(1.,.42,em),1.,max(uNoche,vPar.y))*vCol.rgb;
  float e=max(vPar.y,em*uNoche);
  if(vPar.z>.5&&vPar.z<1.5){ c=vCol.rgb; e=1.; }
  c=mix(c,uBruma,vPar.x); e=mix(e,1.,vPar.x);
  float a=t.a*vCol.a;
  o0=vec4(c,a); o1=vec4(vPar.w<0.?1.-n.r:n.r,n.g,e,a);
}`;
  const VF = `#version 300 es
precision highp float; layout(location=0) in vec2 aPos; out vec2 vUv; void main(){ vUv=aPos*.5+.5; gl_Position=vec4(aPos,0.,1.); }`;
  const CAB = `#version 300 es
precision highp float; in vec2 vUv; uniform vec2 uRes; uniform float uT; uniform sampler2D uRuido;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float ruido(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return texture(uRuido,(i+f+.5)/256.).r; }
float fbm(vec2 p){ return ruido(p)*.5+ruido(p*2.03+7.3)*.26+ruido(p*4.1+3.1)*.15+ruido(p*8.3+1.7)*.09; }
float bayer(vec2 p){ ivec2 i=ivec2(mod(p,4.)); int k=i.x+i.y*4; float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[k]+.5)/16.; }
`;
  const FS_LUZ = `#version 300 es
precision highp float; in vec2 vUv; uniform vec2 uRes; uniform sampler2D uA,uN; uniform vec3 uAmb,uSol,uSolDir; uniform int uNL; uniform vec4 uL[${MAXL}]; uniform vec4 uLc[${MAXL}];
out vec4 o;
void main(){
  vec4 a=texture(uA,vUv), n=texture(uN,vUv);
  if(n.b>.995){ o=vec4(a.rgb,1.); return; }
  vec2 p=vec2(vUv.x,1.-vUv.y)*uRes;
  vec2 xy=n.rg*2.-1.; vec3 N=normalize(vec3(xy,sqrt(max(.04,1.-dot(xy,xy)))));
  vec3 L=uAmb+uSol*max(dot(N,uSolDir),0.);
  for(int i=0;i<uNL;i++){
    vec2 d=uL[i].xy-p; d.y=-d.y; float r=uL[i].w, q=dot(d,d); if(q>r*r) continue;
    float at=1.-sqrt(q)/r; at*=at; float nd=max(dot(N,normalize(vec3(d,uL[i].z))),0.)*.85+.15;
    L+=uLc[i].rgb*uLc[i].a*at*nd;
  }
  o=vec4(a.rgb*mix(L,vec3(1.),n.b),1.);
}`;
  const FS_BRILLO = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uA; uniform float uUmb; out vec4 o;
void main(){ vec3 c=texture(uA,vUv).rgb; float l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(uUmb,1.,l),1.); }`;
  const FS_DIFU = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uA; uniform vec2 uD; out vec4 o;
void main(){ vec3 c=texture(uA,vUv).rgb*.227; c+=(texture(uA,vUv+uD*1.385).rgb+texture(uA,vUv-uD*1.385).rgb)*.316; c+=(texture(uA,vUv+uD*3.23).rgb+texture(uA,vUv-uD*3.23).rgb)*.0703; o=vec4(c,1.); }`;
  const FS_RAYOS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uA,uN; uniform vec2 uSolP; out vec4 o;
void main(){ vec2 d=(uSolP-vUv)/22.; vec2 p=vUv; vec3 s=vec3(0.); float w=1.;
  for(int i=0;i<22;i++){ p+=d; vec2 q=clamp(p,0.,1.); vec3 c=texture(uA,q).rgb; float e=step(.99,texture(uN,q).b); s+=c*e*smoothstep(.55,1.,max(c.r,c.g))*w; w*=.94; }
  o=vec4(s/14.*smoothstep(1.1,.0,length((uSolP-vUv)*vec2(.8,1.))),1.); }`;
  const FS_FIN = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uA,uB1,uB2,uR; uniform vec2 uRes,uPx,uOff; uniform float uHalo,uRayos,uVin,uGolpe,uGris; uniform vec4 uFlash; uniform vec3 uTinte; out vec4 o;
vec3 nitido(vec2 p){ vec2 e=uPx/uRes, s=floor(p+.5); p=s+clamp((p-s)*e,-.5,.5); return texture(uA,clamp(p/uRes,.5/uRes,1.-.5/uRes)).rgb; }
void main(){
  vec2 p=vUv*uRes+uOff; vec3 c=nitido(p);
  if(uGolpe>0.){ float k=uGolpe*3.; c.r=nitido(p+vec2(k,0.)).r; c.b=nitido(p-vec2(k,0.)).b; }
  vec2 u=clamp(p/uRes,0.,1.);
  c+=(texture(uB1,u).rgb*.55+texture(uB2,u).rgb*.75)*uHalo;
  c+=texture(uR,u).rgb*uRayos;
  vec2 v=vUv-.5; c*=1.-dot(v,v)*uVin;
  c*=uTinte; c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),uGris);
  c=mix(c,uFlash.rgb,uFlash.a); o=vec4(c,1.);
}`;

  function crear(canvas, op) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!op.captura });
    if (!gl) return null;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (op.alPerder) op.alPerder(); });
    canvas.addEventListener('webglcontextrestored', () => location.reload());

    function programa(vs, fs) {
      const p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(t);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('sombreador: ' + gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('programa: ' + gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nom = a.name.replace('[0]', ''); u[nom] = { l: gl.getUniformLocation(p, a.name), t: a.type }; }
      return { p, u };
    }
    const S2D = gl.SAMPLER_2D;
    function pon(pr, nom, v) {
      const u = pr.u[nom]; if (!u) return;
      if (u.t === gl.FLOAT) gl.uniform1f(u.l, v);
      else if (u.t === gl.FLOAT_VEC2) gl.uniform2fv(u.l, v);
      else if (u.t === gl.FLOAT_VEC3) gl.uniform3fv(u.l, v);
      else if (u.t === gl.FLOAT_VEC4) gl.uniform4fv(u.l, v);
      else if (u.t === gl.INT || u.t === S2D) gl.uniform1i(u.l, v);
    }

    const pSpr = programa(VS, FS), pFondo = programa(VF, CAB + op.fondo), pLuz = programa(VF, FS_LUZ), pBri = programa(VF, FS_BRILLO), pDif = programa(VF, FS_DIFU), pRay = programa(VF, FS_RAYOS), pFin = programa(VF, FS_FIN);

    // cuadrado de pantalla completa
    const vaoF = gl.createVertexArray(); gl.bindVertexArray(vaoF);
    const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // lote de sprites
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const datos = new Float32Array(MAXQ * 4 * FL), vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, datos.byteLength, gl.DYNAMIC_DRAW);
    [[0, 2, 0], [1, 2, 2], [2, 4, 4], [3, 4, 8]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, FL * 4, o * 4); });
    const idx = new Uint16Array(MAXQ * 6);
    for (let i = 0; i < MAXQ; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    function texVacia(w, h, filtro, px, rep) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px || null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtro); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtro);
      const w2 = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w2); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w2);
      return t;
    }
    // ruido de 256×256 que se repite, para nubes y agua
    let sem = 7; const al = () => { sem = (sem * 1103515245 + 12345) & 0x7fffffff; return (sem >> 8) & 255; };
    const rpx = new Uint8Array(256 * 256 * 4); for (let i = 0; i < rpx.length; i++) rpx[i] = al();
    const tRuido = texVacia(256, 256, gl.LINEAR, rpx, true);
    const tPlana = texVacia(1, 1, gl.NEAREST, new Uint8Array([128, 128, 0, 255]));
    const tBlanca = texVacia(1, 1, gl.NEAREST, new Uint8Array([255, 255, 255, 255]));

    function deImagen(im, filtro) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtro); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtro);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    // superficies de dibujo
    let W = 0, H = 0, PW = 0, PH = 0, F = {};
    function sup(w, h, n, filtro) {
      const f = gl.createFramebuffer(), ts = [];
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      for (let i = 0; i < n; i++) { const t = texVacia(w, h, filtro); ts.push(t); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); }
      gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      return { f, t: ts, w, h };
    }
    function tam(w, h, pw, ph) {
      if (w === W && h === H && pw === PW && ph === PH) return;
      canvas.width = pw; canvas.height = ph;
      if (w !== W || h !== H) {
        for (const k in F) { F[k].t.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(F[k].f); }
        const q = (d) => [Math.max(4, w >> d), Math.max(4, h >> d)];
        F = { g: sup(w, h, 2, gl.LINEAR), l: sup(w, h, 1, gl.LINEAR), b1: sup(...q(1), 1, gl.LINEAR), b2: sup(...q(1), 1, gl.LINEAR), c1: sup(...q(3), 1, gl.LINEAR), c2: sup(...q(3), 1, gl.LINEAR), r: sup(...q(2), 1, gl.LINEAR) };
      }
      W = w; H = h; PW = pw; PH = ph;
    }

    let nq = 0, tA = null, fase = 0, bruma = [0, 0, 0], noche = 0, tiempo = 0, nL = 0;
    const L = new Float32Array(MAXL * 4), Lc = new Float32Array(MAXL * 4);
    const usa = (s) => { gl.bindFramebuffer(gl.FRAMEBUFFER, s ? s.f : null); gl.viewport(0, 0, s ? s.w : PW, s ? s.h : PH); };
    const ata = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
    const cubre = () => { gl.bindVertexArray(vaoF); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    function vacia() {
      if (!nq) return;
      gl.useProgram(pSpr.p); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, datos, 0, nq * 4 * FL);
      ata(0, tA.t); ata(1, tA.n || tPlana);
      pon(pSpr, 'uTex', 0); pon(pSpr, 'uNrm', 1); pon(pSpr, 'uRes', [W, H]); pon(pSpr, 'uTs', [tA.w, tA.h]); pon(pSpr, 'uBruma', bruma); pon(pSpr, 'uNoche', noche); pon(pSpr, 'uT', tiempo);
      gl.drawElements(gl.TRIANGLES, nq * 6, gl.UNSIGNED_SHORT, 0);
      nq = 0;
    }

    const blanca = { t: tBlanca, n: null, w: 1, h: 1 };
    const m = {
      gl, tam,
      get W() { return W; }, get H() { return H; },
      // estado de la "pluma": color, bruma, brillo propio y modo del siguiente sprite
      r: 1, g: 1, b: 1, a: 1, hz: 0, em: 0, mo: 0,
      limpia() { m.r = m.g = m.b = m.a = 1; m.hz = m.em = m.mo = 0; },
      color(c, a) { m.r = c[0]; m.g = c[1]; m.b = c[2]; m.a = a === undefined ? 1 : a; },
      textura(im, nrm, suave) { const f = suave ? gl.LINEAR : gl.NEAREST; return { t: deImagen(im, f), n: nrm ? deImagen(nrm, f) : null, w: im.width, h: im.height }; },
      borra(tx) { gl.deleteTexture(tx.t); if (tx.n) gl.deleteTexture(tx.n); },
      // trozo (sx,sy,sw,sh) de una textura en (x,y,w,h); w negativo = volteado; rot en radianes alrededor del centro
      quad(tx, sx, sy, sw, sh, x, y, w, h, rot) {
        if (tA !== tx || nq >= MAXQ) { vacia(); tA = tx; }
        let fl = 1, u0 = sx, u1 = sx + sw;
        if (w < 0) { fl = -1; w = -w; u0 = sx + sw; u1 = sx; }
        let x0 = x, y0 = y, x1 = x + w, y1 = y, x2 = x + w, y2 = y + h, x3 = x, y3 = y + h;
        if (rot) {
          const cx = x + w / 2, cy = y + h / 2, c = Math.cos(rot), s = Math.sin(rot), a = w / 2, b = h / 2;
          x0 = cx - a * c + b * s; y0 = cy - a * s - b * c; x1 = cx + a * c + b * s; y1 = cy + a * s - b * c;
          x2 = cx + a * c - b * s; y2 = cy + a * s + b * c; x3 = cx - a * c - b * s; y3 = cy - a * s + b * c;
        } else if (y0 > H || y2 < 0 || x0 > W || x1 < 0) return;
        let o = nq * 4 * FL; const d = datos, v0 = sy, v1 = sy + sh;
        const V = (px, py, u, v) => { d[o] = px; d[o + 1] = py; d[o + 2] = u; d[o + 3] = v; d[o + 4] = m.r; d[o + 5] = m.g; d[o + 6] = m.b; d[o + 7] = m.a; d[o + 8] = m.hz; d[o + 9] = m.em; d[o + 10] = m.mo; d[o + 11] = fl; o += FL; };
        V(x0, y0, u0, v0); V(x1, y1, u1, v0); V(x2, y2, u1, v1); V(x3, y3, u0, v1);
        nq++;
      },
      // cuadrilátero libre (rayos, estelas): cuatro esquinas de color liso
      trapo(x0, y0, x1, y1, x2, y2, x3, y3) {
        if (tA !== blanca || nq >= MAXQ) { vacia(); tA = blanca; }
        let o = nq * 4 * FL; const d = datos;
        for (let k = 0; k < 4; k++) {
          d[o] = k === 0 ? x0 : k === 1 ? x1 : k === 2 ? x2 : x3; d[o + 1] = k === 0 ? y0 : k === 1 ? y1 : k === 2 ? y2 : y3; d[o + 2] = 0.5; d[o + 3] = 0.5;
          d[o + 4] = m.r; d[o + 5] = m.g; d[o + 6] = m.b; d[o + 7] = m.a; d[o + 8] = m.hz; d[o + 9] = m.em; d[o + 10] = m.mo; d[o + 11] = 1; o += FL;
        }
        nq++;
      },
      caja(x, y, w, h) { m.quad(blanca, 0, 0, 1, 1, x, y, w, h); },
      luz(x, y, z, radio, c, fuerza) {
        if (nL >= MAXL || x < -radio || x > W + radio || y < -radio || y > H + radio) return;
        L.set([x, y, z, radio], nL * 4); Lc.set([c[0], c[1], c[2], fuerza], nL * 4); nL++;
      },
      empieza(t, vals, br, nch) {
        tiempo = t; bruma = br; noche = nch; nL = 0; fase = 0; nq = 0;
        usa(F.g); gl.disable(gl.BLEND);
        gl.useProgram(pFondo.p); ata(0, tRuido); pon(pFondo, 'uRuido', 0); pon(pFondo, 'uRes', [W, H]); pon(pFondo, 'uT', t);
        for (const k in vals) pon(pFondo, k, vals[k]);
        cubre();
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      },
      corta() { vacia(); },
      ilumina(o) {
        vacia(); usa(F.l); gl.disable(gl.BLEND); gl.useProgram(pLuz.p);
        ata(0, F.g.t[0]); ata(1, F.g.t[1]); pon(pLuz, 'uA', 0); pon(pLuz, 'uN', 1); pon(pLuz, 'uRes', [W, H]);
        pon(pLuz, 'uAmb', o.amb); pon(pLuz, 'uSol', o.sol); pon(pLuz, 'uSolDir', o.dir); pon(pLuz, 'uNL', nL);
        if (nL) { gl.uniform4fv(pLuz.u.uL.l, L); gl.uniform4fv(pLuz.u.uLc.l, Lc); }
        cubre(); gl.enable(gl.BLEND);
      },
      suma() { vacia(); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); },
      encima() { vacia(); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); },
      termina(o) {
        vacia(); gl.disable(gl.BLEND);
        const pasa = (dst, pr, src, extra) => { usa(dst); gl.useProgram(pr.p); ata(0, src); pon(pr, 'uA', 0); for (const k in extra) pon(pr, k, extra[k]); cubre(); };
        pasa(F.b1, pBri, F.l.t[0], { uUmb: o.umbral === undefined ? 0.72 : o.umbral });
        pasa(F.c1, pDif, F.b1.t[0], { uD: [2 / F.b1.w, 0] });
        pasa(F.c2, pDif, F.c1.t[0], { uD: [0, 1 / F.c1.h] });
        pasa(F.c1, pDif, F.c2.t[0], { uD: [1.6 / F.c1.w, 0] });
        pasa(F.c2, pDif, F.c1.t[0], { uD: [0, 1.6 / F.c1.h] });
        pasa(F.b2, pDif, F.b1.t[0], { uD: [1 / F.b1.w, 0] });
        pasa(F.b1, pDif, F.b2.t[0], { uD: [0, 1 / F.b1.h] });
        const rayos = o.rayos || 0;
        if (rayos > 0.01) { ata(1, F.g.t[1]); usa(F.r); gl.useProgram(pRay.p); pon(pRay, 'uN', 1); pasa(F.r, pRay, F.g.t[0], { uSolP: [o.solX / W, 1 - o.solY / H] }); }
        ata(1, F.b1.t[0]); ata(2, F.c2.t[0]); ata(3, F.r.t[0]);
        pasa(null, pFin, F.l.t[0], { uB1: 1, uB2: 2, uR: 3, uRes: [W, H], uPx: [PW, PH], uOff: o.off || [0, 0], uHalo: o.halo === undefined ? 0.8 : o.halo, uRayos: rayos, uVin: o.vin === undefined ? 0.5 : o.vin, uGolpe: o.golpe || 0, uGris: o.gris || 0, uFlash: o.flash || [1, 1, 1, 0], uTinte: o.tinte || [1, 1, 1] });
        gl.enable(gl.BLEND);
      },
    };
    return m;
  }

  // hoja de sprites hecha con scripts/juegos/empaqueta.py: { nombre: { f: [[x,y,w,h,ox,oy],...], ms } }
  function imagen(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no carga ' + src)); i.src = src; }); }
  function hoja(m, base, v) {
    const q = v ? '?v=' + v : '';
    return Promise.all([imagen(base + '.png' + q), imagen(base + '_n.png' + q), fetch(base + '.json' + q).then((r) => { if (!r.ok) throw new Error('no carga ' + base); return r.json(); })])
      .then(([a, n, j]) => ({ tx: m.textura(a, n), s: j, img: a }));
  }
  window.Motor = { crear, imagen, hoja };
})();
