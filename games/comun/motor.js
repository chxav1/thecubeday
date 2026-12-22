/*
 * The Cube Games · motor gráfico
 * ------------------------------
 * Pixel art con luz de verdad. Todo se pinta a baja resolución ("píxeles de arte") y se escala al final:
 *   1. fondo      un sombreador propio de cada juego (cielo, nubes, agua)
 *   2. sprites    color + relieve (mapa de normales de SpriteKiln) + brillo propio
 *   3. luz        ambiente + sol o luna + hasta 24 focos (farolas, rayos, monedas) sobre el relieve
 *   4. encima     resplandores que suman luz y textos sin iluminar
 *   5. final      halo alrededor de lo que brilla, rayos de sol, viñeta, destello, velocidad (vel, velC, velT) y escalado nítido
 *
 *   const m = Motor.crear(canvas, { fondo: 'código GLSL', uniformes: {...} });
 *   m.tam(anchoArte, altoArte, anchoPx, altoPx)
 *   m.empieza(); m.spr(...); m.luz(...); m.ilumina({...}); m.suma(); ...; m.encima(); ...; m.termina({...});
 *
 * Rendimiento (importa sobre todo en móviles, que pintan por baldosas):
 *   · Los sprites se apuntan en una lista y en termina() se suben de UNA vez. Subir varias veces por fotograma a un búfer
 *     en uso obliga a la GPU del móvil a copiarlo entero o a cortar la pasada.
 *   · Halos, sombras y cajas comparten una textura de efectos que va siempre puesta: mezclarlos con sprites no corta el lote.
 *   · Cada foco pinta solo su cuadrado, no la pantalla entera.
 *   · Con op.fondoLento el fondo se calcula por franjas, repartido entre varios fotogramas (unas 30 veces por segundo).
 *   · m.toca(ahora) vigila el ritmo y, si el aparato no llega, baja la nitidez del escalado final antes que perder fluidez.
 */
(function () {
  'use strict';
  const MAXQ = 9000, FL = 12, MAXL = 24, FXW = 128, FXH = 80;

  const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos; layout(location=1) in vec2 aUv; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aPar;
uniform vec2 uRes, uTs; out vec2 vUv; out vec4 vCol; out vec2 vPos; flat out vec4 vPar;
void main(){ vUv=aUv/(abs(aPar.w)>1.5?vec2(${FXW}.,${FXH}.):uTs); vCol=aCol; vPar=aPar; vPos=aPos; vec2 c=aPos/uRes*2.-1.; gl_Position=vec4(c.x,-c.y,0.,1.); }`;
  // aPar: x = bruma, y = brillo propio, z = modo (0 normal, 1 silueta de color, 2 reflejo en el agua), w = 1 sprite, 2 efecto (negativo = volteado)
  const FS = (dos) => `#version 300 es
precision highp float;
in vec2 vUv; in vec4 vCol; in vec2 vPos; flat in vec4 vPar;
uniform sampler2D uTex, uNrm, uFx; uniform vec3 uBruma; uniform float uNoche, uT; uniform vec2 uTs;
layout(location=0) out vec4 o0; ${dos ? 'layout(location=1) out vec4 o1;' : ''}
void main(){
  vec4 t, n;
  if(abs(vPar.w)>1.5){ t=textureLod(uFx,vUv,0.); if(t.a*vCol.a<.02) discard; n=vec4(.50196,.50196,0.,1.); }
  else {
    vec2 uv=vUv;
    if(vPar.z>1.5){ uv.x+=floor(sin(vPos.y*.9+uT*5.)*1.6+sin(vPos.y*.37-uT*3.)*1.4+.5)/uTs.x; }
    t=textureLod(uTex,uv,0.); if(t.a*vCol.a<.02) discard;
    n=textureLod(uNrm,uv,0.);
  }
  float em=n.b;
  vec3 c=t.rgb*mix(mix(1.,.42,em),1.,max(uNoche,vPar.y))*vCol.rgb;
  float e=max(vPar.y,em*uNoche);
  if(vPar.z>.5&&vPar.z<1.5){ c=vCol.rgb; e=1.; }
  c=mix(c,uBruma,vPar.x); e=mix(e,1.,vPar.x);
  float a=t.a*vCol.a;
  o0=vec4(c,a); ${dos ? 'o1=vec4(vPar.w<0.?1.-n.r:n.r,n.g,e,a);' : ''}
}`;
  const VF = `#version 300 es
precision highp float; layout(location=0) in vec2 aPos; out vec2 vUv; void main(){ vUv=aPos*.5+.5; gl_Position=vec4(aPos,0.,1.); }`;
  const CAB = `#version 300 es
precision highp float; in vec2 vUv; uniform vec2 uRes; uniform float uT; uniform sampler2D uRuido;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float ruido(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return texture(uRuido,(i+f+.5)/256.).r; }
float fbm(vec2 p){ return ruido(p)*.5+ruido(p*2.03+7.3)*.26+ruido(p*4.1+3.1)*.15+ruido(p*8.3+1.7)*.09; }
float bayer(vec2 p){ ivec2 i=ivec2(p)&3; int x=i.x^i.y; return (float(((x&1)<<3)|((i.y&1)<<2)|(x&2)|(i.y>>1))+.5)/16.; }
`;
  // fondo ya calculado → superficie de dibujo
  const FS_COPIA = `#version 300 es
precision highp float; uniform sampler2D uA; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ o0=vec4(texelFetch(uA,ivec2(gl_FragCoord.xy),0).rgb,1.); o1=vec4(.5,.5,1.,1.); }`;
  const NORMAL = 'vec2 xy=n.rg*2.-1.; vec3 N=normalize(vec3(xy,sqrt(max(.04,1.-dot(xy,xy)))));';
  // luz general: ambiente y sol
  const FS_LUZ = `#version 300 es
precision highp float; uniform sampler2D uA,uN; uniform vec3 uAmb,uSol,uSolDir; out vec4 o;
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(uA,q,0), n=texelFetch(uN,q,0);
  if(n.b>.995){ o=vec4(a.rgb,1.); return; }
  ${NORMAL}
  o=vec4(a.rgb*mix(uAmb+uSol*max(dot(N,uSolDir),0.),vec3(1.),n.b),1.);
}`;
  // focos: cada uno pinta (sumando) solo el cuadrado al que llega
  const VS_FOCO = `#version 300 es
precision highp float; layout(location=0) in vec2 aPos; uniform vec2 uRes; uniform vec4 uL[${MAXL}]; uniform vec4 uLc[${MAXL}]; flat out vec4 vL; flat out vec3 vC;
void main(){ vL=uL[gl_InstanceID]; vC=uLc[gl_InstanceID].rgb*uLc[gl_InstanceID].a; vec2 c=(vL.xy+aPos*vL.w)/uRes*2.-1.; gl_Position=vec4(c.x,-c.y,0.,1.); }`;
  const FS_FOCO = `#version 300 es
precision highp float; flat in vec4 vL; flat in vec3 vC; uniform vec2 uRes; uniform sampler2D uA,uN; out vec4 o;
void main(){
  vec2 d=vec2(vL.x-gl_FragCoord.x,uRes.y-gl_FragCoord.y-vL.y); float q=dot(d,d); if(q>vL.w*vL.w) discard;
  ivec2 i=ivec2(gl_FragCoord.xy); vec4 n=texelFetch(uN,i,0); if(n.b>.995) discard;
  ${NORMAL}
  float at=1.-sqrt(q)/vL.w; at*=at; float nd=max(dot(N,normalize(vec3(d,vL.z))),0.)*.85+.15;
  o=vec4(texelFetch(uA,i,0).rgb*vC*(at*nd*(1.-n.b)),1.);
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
precision highp float; in vec2 vUv; uniform sampler2D uA,uB1,uB2,uR; uniform vec2 uRes,uPx,uOff; uniform float uHalo,uRayos,uVin,uGolpe,uGris; uniform vec4 uFlash; uniform vec3 uTinte; uniform float uVel,uTv,uVelK; uniform vec2 uVelC; uniform vec3 uV1,uV2,uV3; out vec4 o;
vec3 nitido(vec2 p){ vec2 e=uPx/uRes, s=floor(p+.5); p=s+clamp((p-s)*e,-.5,.5); return texture(uA,clamp(p/uRes,.5/uRes,1.-.5/uRes)).rgb; }
void main(){
  vec2 p=vUv*uRes+uOff; if(uVel>.01) p+=(uVelC*uRes-p)*.04*uVel; vec3 c=nitido(p);
  if(uVel>.01){ // modo invencible: el borde se estira hacia fuera y salen rayas de velocidad; alrededor del jugador, nítido
    vec2 q=p/uRes, d=uVelC-q; float l=length(d)*uVelK, r=smoothstep(.26,.85,l); vec3 s=c;
    for(int i=1;i<6;i++) s+=texture(uA,clamp(q+d*(float(i)*.026*uVel),0.,1.)).rgb;
    c=mix(c,s/6.,r); vec2 e=d*vec2(uRes.x/uRes.y,1.); float a=atan(e.y,e.x)*11.2, n=floor(a), h=fract(sin(n*12.99+floor(uTv*11.)*7.23)*4375.5);
    float ln=smoothstep(.0,.12,(l-.3-h*.3)*.55*step(.45,h)-abs(fract(a)-.5)); vec3 t=h<.64?uV1:h<.82?uV2:uV3;
    c=mix(c,t,ln*.75*uVel)+t*r*r*.16*uVel;
  }
  if(uGolpe>0.){ float k=uGolpe*3.; c.r=nitido(p+vec2(k,0.)).r; c.b=nitido(p-vec2(k,0.)).b; }
  vec2 u=clamp(p/uRes,0.,1.);
  c+=(texture(uB1,u).rgb*.55+texture(uB2,u).rgb*.75)*uHalo;
  if(uRayos>.01) c+=texture(uR,u).rgb*uRayos;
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

    const pSpr = programa(VS, FS(true)), pEnc = programa(VS, FS(false)), pFondo = programa(VF, CAB + op.fondo), pCopia = programa(VF, FS_COPIA), pLuz = programa(VF, FS_LUZ), pFoco = programa(VS_FOCO, FS_FOCO), pBri = programa(VF, FS_BRILLO), pDif = programa(VF, FS_DIFU), pRay = programa(VF, FS_RAYOS), pFin = programa(VF, FS_FIN);

    // cuadrado de pantalla completa
    const vaoF = gl.createVertexArray(); gl.bindVertexArray(vaoF);
    const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const vaoQ = gl.createVertexArray(); gl.bindVertexArray(vaoQ);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // lista de sprites del fotograma. Tres búferes en rueda: nunca se escribe en uno que la GPU aún esté leyendo
    const datos = new Float32Array(MAXQ * 4 * FL), idx = new Uint16Array(MAXQ * 6), rueda = []; let turno = 0;
    for (let i = 0; i < MAXQ; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const ibo = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    for (let k = 0; k < 3; k++) {
      const vao = gl.createVertexArray(), vbo = gl.createBuffer(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, datos.byteLength, gl.DYNAMIC_DRAW);
      [[0, 2, 0], [1, 2, 2], [2, 4, 4], [3, 4, 8]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, FL * 4, o * 4); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); rueda.push({ vao, vbo });
    }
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
    // textura de efectos: un cuadro blanco (cajas) y los halos que pida cada juego, con un píxel de margen
    const fxPx = new Uint8Array(FXW * FXH * 4); let fxX = 8;
    for (let y = 0; y < FXH; y++) for (let x = 0; x < FXW; x++) { const i = (y * FXW + x) * 4; fxPx[i] = fxPx[i + 1] = fxPx[i + 2] = 255; fxPx[i + 3] = x < 6 && y < 6 ? 255 : 0; }
    let tFx = texVacia(FXW, FXH, gl.LINEAR, fxPx);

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
      pide = [w, h, pw, ph];
      const k = Math.min(1, NITIDEZ[nivel] * (canvas.clientWidth || pw) / pw);
      pw = Math.round(pw * k); ph = Math.round(ph * k);
      if (w === W && h === H && pw === PW && ph === PH) return;
      canvas.width = pw; canvas.height = ph;
      if (w !== W || h !== H) {
        for (const k in F) { F[k].t.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(F[k].f); }
        const q = (d) => [Math.max(4, w >> d), Math.max(4, h >> d)];
        F = { f: sup(w, h, 1, gl.NEAREST), f2: sup(w, h, 1, gl.NEAREST), g: sup(w, h, 2, gl.LINEAR), l: sup(w, h, 1, gl.LINEAR), b1: sup(...q(1), 1, gl.LINEAR), b2: sup(...q(1), 1, gl.LINEAR), c1: sup(...q(3), 1, gl.LINEAR), c2: sup(...q(3), 1, gl.LINEAR), r: sup(...q(2), 1, gl.LINEAR) };
      }
      if (w !== W || h !== H) franja = -1;
      W = w; H = h; PW = pw; PH = ph;
    }

    // ritmo: cada segundo, más o menos, mira si llegan a tiempo; si no, baja un escalón (y lo deshace si no sirvió).
    // NITIDEZ: píxeles reales por píxel de CSS en el escalado final. A partir de 2 no se nota: el dibujo tiene píxeles más gordos que eso
    const NITIDEZ = [2, 1.6, 1.6, 1.3], CADA = [1, 1, 2, 2], CLAVE = 'cube_ritmo_v1';
    let nivel = 0, pide = null, franja = -1, rUlt = 0, rN = 0, rT = 0, rMal = 0, rAntes = 0, rPrevio = 0, rTope = false, par = 0, medio = 1000 / 60; const rD = new Float32Array(100);
    try { nivel = Math.min(NITIDEZ.length - 1, +sessionStorage.getItem(CLAVE) || 0); } catch (e) { /* nada */ }
    function pasaA(n) { nivel = n; rN = rT = rMal = 0; try { sessionStorage.setItem(CLAVE, String(n)); } catch (e) { /* nada */ } if (pide) tam(...pide); }
    function mide(d) {
      if (d > 250 || d <= 0) { rN = rT = 0; return; }
      rD[rN++] = d; rT += d; if (rN < rD.length && (rT < 1200 || rN < 8)) return;
      const s = rT / rN, base = rD.slice(0, rN).sort()[Math.floor(rN / 10)]; rN = rT = 0; medio = s;
      if (rTope) return;
      if (rAntes) { const ant = rAntes; rAntes = 0; if (s > ant * 0.93) { rTope = true; pasaA(rPrevio); return; } } // no ganamos nada: mejor nítido
      const lento = s > 21 || s > base * 1.3; rMal = lento ? rMal + 1 : 0;
      if (rMal < (s > 30 ? 1 : 2)) return;
      let n = nivel + 1; if (CADA[n] > 1 && CADA[nivel] === 1 && base > 12) n++; // pintar uno de cada dos solo tiene sentido en pantallas rápidas
      if (n < NITIDEZ.length) { rAntes = s; rPrevio = nivel; pasaA(n); }
    }

    let nq = 0, tA = null, bruma = [0, 0, 0], noche = 0, tiempo = 0, nL = 0, vals = null, luzG = null, nLuz = 0;
    // órdenes de dibujo: desde qué sprite, con qué textura y cómo se mezcla
    let no = 0, modo = 0, oLuz = 0; const oIni = new Uint16Array(512), oMod = new Uint8Array(512), oTex = [];
    const L = new Float32Array(MAXL * 4), Lc = new Float32Array(MAXL * 4);
    // nueva: se va a cubrir entera, así que la GPU no tiene que recuperar lo que había
    const ADJ = [[gl.COLOR_ATTACHMENT0], [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT0 + 1]];
    const usa = (s, nueva) => { gl.bindFramebuffer(gl.FRAMEBUFFER, s ? s.f : null); if (s && nueva) gl.invalidateFramebuffer(gl.FRAMEBUFFER, ADJ[s.t.length - 1]); gl.viewport(0, 0, s ? s.w : PW, s ? s.h : PH); };
    const ata = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
    const cubre = () => { gl.bindVertexArray(vaoF); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    function orden(tx) { // tx = null: solo efectos, vale con cualquier textura
      if (no && oMod[no - 1] === modo && no > oLuz && (tx === null || oTex[no - 1] === null || oTex[no - 1] === tx)) { if (tx) oTex[no - 1] = tx; tA = oTex[no - 1]; return; }
      if (no >= 512) return;
      oIni[no] = nq; oMod[no] = modo; oTex[no] = tx; no++; tA = tx;
    }
    function dibuja(pr, a, b) {
      if (a >= b) return;
      gl.useProgram(pr.p); gl.bindVertexArray(rueda[turno].vao); ata(2, tFx);
      pon(pr, 'uTex', 0); pon(pr, 'uNrm', 1); pon(pr, 'uFx', 2); pon(pr, 'uRes', [W, H]); pon(pr, 'uBruma', bruma); pon(pr, 'uNoche', noche); pon(pr, 'uT', tiempo);
      let mo = -1, tx; gl.enable(gl.BLEND);
      for (let i = a; i < b; i++) {
        const n = (i + 1 < no ? oIni[i + 1] : nq) - oIni[i]; if (!n) continue;
        if (oMod[i] !== mo) { mo = oMod[i]; gl.blendFunc(gl.SRC_ALPHA, mo ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); }
        if (tx !== oTex[i]) { tx = oTex[i]; ata(0, tx ? tx.t : tPlana); ata(1, tx && tx.n ? tx.n : tPlana); pon(pr, 'uTs', tx ? [tx.w, tx.h] : [1, 1]); }
        gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, oIni[i] * 12);
      }
    }
    function ponFondo(v, t) {
      gl.useProgram(pFondo.p); ata(0, tRuido); pon(pFondo, 'uRuido', 0); pon(pFondo, 'uRes', [W, H]); pon(pFondo, 'uT', t); for (const k in v) pon(pFondo, k, v[k]); cubre();
    }
    // fondo por franjas: se calcula aparte, un trozo por fotograma, y se enseña cuando está entero
    let foto = null, partes = 2;
    function fondoLento() {
      if (franja < 0 || Motor.entero) { usa(F.f, true); ponFondo(vals, tiempo); franja = 0; } else {
        if (!franja) { foto = { v: vals, t: tiempo }; partes = Math.max(2, Math.min(5, Math.round(1000 / 30 / (medio * CADA[nivel])))); }
        const y0 = Math.floor(H * franja / partes), y1 = Math.floor(H * (franja + 1) / partes);
        usa(F.f2); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, W, y1 - y0); ponFondo(foto.v, foto.t); gl.disable(gl.SCISSOR_TEST);
        if (++franja >= partes) { franja = 0; const x = F.f; F.f = F.f2; F.f2 = x; }
      }
      usa(F.g, true); gl.useProgram(pCopia.p); ata(0, F.f.t[0]); pon(pCopia, 'uA', 0); cubre();
    }

    const m = {
      gl, tam,
      get W() { return W; }, get H() { return H; },
      // estado de la "pluma": color, bruma, brillo propio y modo del siguiente sprite
      r: 1, g: 1, b: 1, a: 1, hz: 0, em: 0, mo: 0,
      limpia() { m.r = m.g = m.b = m.a = 1; m.hz = m.em = m.mo = 0; },
      color(c, a) { m.r = c[0]; m.g = c[1]; m.b = c[2]; m.a = a === undefined ? 1 : a; },
      textura(im, nrm, suave) { const f = suave ? gl.LINEAR : gl.NEAREST; return { t: deImagen(im, f), n: nrm ? deImagen(nrm, f) : null, w: im.width, h: im.height }; },
      // halo redondo de n píxeles que se apaga hacia el borde; va a la textura de efectos
      halo(n, pot) {
        const ox = fxX + 1, oy = 1; fxX += n + 2; if (fxX > FXW) throw new Error('sin sitio para efectos');
        const al = (i, j) => { i = Math.max(0, Math.min(n - 1, i)); j = Math.max(0, Math.min(n - 1, j)); return Math.floor(255 * Math.pow(Math.max(0, 1 - Math.hypot(i - n / 2 + 0.5, j - n / 2 + 0.5) / (n / 2)), pot)); };
        for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) fxPx[((oy + y) * FXW + ox + x) * 4 + 3] = al(x, y);
        gl.deleteTexture(tFx); tFx = texVacia(FXW, FXH, gl.LINEAR, fxPx); return { fx: 1, ox, oy, w: n, h: n };
      },
      // trozo (sx,sy,sw,sh) de una textura en (x,y,w,h); w negativo = volteado; rot en radianes alrededor del centro
      quad(tx, sx, sy, sw, sh, x, y, w, h, rot) {
        if (nq >= MAXQ) return;
        let fl = 1, u0 = sx, u1 = sx + sw, v0 = sy;
        if (tx.fx) { fl = 2; u0 += tx.ox; u1 += tx.ox; v0 += tx.oy; }
        const v1 = v0 + sh; if (w < 0) { fl = -fl; w = -w; const q = u0; u0 = u1; u1 = q; }
        let x0 = x, y0 = y, x1 = x + w, y1 = y, x2 = x + w, y2 = y + h, x3 = x, y3 = y + h;
        if (rot) {
          const cx = x + w / 2, cy = y + h / 2, c = Math.cos(rot), s = Math.sin(rot), a = w / 2, b = h / 2;
          x0 = cx - a * c + b * s; y0 = cy - a * s - b * c; x1 = cx + a * c + b * s; y1 = cy + a * s - b * c;
          x2 = cx + a * c - b * s; y2 = cy + a * s + b * c; x3 = cx - a * c - b * s; y3 = cy - a * s + b * c;
        } else if (y0 > H || y2 < 0 || x0 > W || x1 < 0) return;
        if (tx.fx) { if (!no || modo !== oMod[no - 1] || no <= oLuz) orden(null); } else if (tA !== tx || modo !== oMod[no - 1] || no <= oLuz) orden(tx);
        const o = nq * 4 * FL, d = datos;
        d[o] = x0; d[o + 1] = y0; d[o + 2] = u0; d[o + 3] = v0; d[o + 12] = x1; d[o + 13] = y1; d[o + 14] = u1; d[o + 15] = v0;
        d[o + 24] = x2; d[o + 25] = y2; d[o + 26] = u1; d[o + 27] = v1; d[o + 36] = x3; d[o + 37] = y3; d[o + 38] = u0; d[o + 39] = v1;
        tinta(o, fl); nq++;
      },
      // cuadrilátero libre (rayos, estelas): cuatro esquinas de color liso
      trapo(x0, y0, x1, y1, x2, y2, x3, y3) {
        if (nq >= MAXQ) return;
        if (!no || modo !== oMod[no - 1] || no <= oLuz) orden(null);
        const o = nq * 4 * FL, d = datos;
        d[o] = x0; d[o + 1] = y0; d[o + 12] = x1; d[o + 13] = y1; d[o + 24] = x2; d[o + 25] = y2; d[o + 36] = x3; d[o + 37] = y3;
        d[o + 2] = d[o + 3] = d[o + 14] = d[o + 15] = d[o + 26] = d[o + 27] = d[o + 38] = d[o + 39] = 3; // centro del cuadro blanco
        tinta(o, 2); nq++;
      },
      caja(x, y, w, h) { if (y > H || y + h < 0 || x > W || x + w < 0) return; m.trapo(x, y, x + w, y, x + w, y + h, x, y + h); },
      luz(x, y, z, radio, c, fuerza) {
        if (nL >= MAXL || x < -radio || x > W + radio || y < -radio || y > H + radio) return;
        const i = nL * 4; L[i] = x; L[i + 1] = y; L[i + 2] = z; L[i + 3] = radio; Lc[i] = c[0]; Lc[i + 1] = c[1]; Lc[i + 2] = c[2]; Lc[i + 3] = fuerza; nL++;
      },
      // hay que llamarlo en cada requestAnimationFrame: dice si toca pintar este fotograma
      toca(ahora) {
        const d = rUlt ? ahora - rUlt : 0; rUlt = ahora; mide(d);
        return CADA[nivel] === 1 || (par ^= 1) === 1;
      },
      descansa() { rUlt = rN = rT = 0; }, // tras una pausa, que el parón no cuente
      get ritmo() { return `${Math.round(1000 / medio)} Hz · n${nivel} · ${PW}x${PH}`; },
      empieza(t, v, br, nch) { tiempo = t; vals = v; bruma = br; noche = nch; nL = nLuz = nq = no = modo = oLuz = 0; tA = null; luzG = null; },
      ilumina(o) { luzG = o; nLuz = nL; oLuz = no; tA = null; },
      suma() { modo = 1; },
      encima() { modo = 0; },
      termina(o) {
        // todo lo del fotograma, de una sola subida
        turno = (turno + 1) % 3; if (nq) { gl.bindBuffer(gl.ARRAY_BUFFER, rueda[turno].vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, datos, 0, nq * 4 * FL); }
        // 1 y 2: fondo y sprites
        gl.disable(gl.BLEND); if (op.fondoLento) fondoLento(); else { usa(F.g, true); ponFondo(vals, tiempo); }
        dibuja(pSpr, 0, oLuz);
        // 3: luz general, focos y, encima, resplandores y textos
        usa(F.l, true); gl.disable(gl.BLEND); gl.useProgram(pLuz.p);
        ata(0, F.g.t[0]); ata(1, F.g.t[1]); pon(pLuz, 'uA', 0); pon(pLuz, 'uN', 1); pon(pLuz, 'uAmb', luzG.amb); pon(pLuz, 'uSol', luzG.sol); pon(pLuz, 'uSolDir', luzG.dir); cubre();
        if (nLuz) {
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(pFoco.p); pon(pFoco, 'uA', 0); pon(pFoco, 'uN', 1); pon(pFoco, 'uRes', [W, H]);
          gl.uniform4fv(pFoco.u.uL.l, L, 0, nLuz * 4); gl.uniform4fv(pFoco.u.uLc.l, Lc, 0, nLuz * 4); gl.bindVertexArray(vaoQ); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nLuz);
        }
        dibuja(pEnc, oLuz, no);
        // 5: halo y escalado
        gl.disable(gl.BLEND);
        const pasa = (dst, pr, src, extra) => { usa(dst, true); gl.useProgram(pr.p); ata(0, src); pon(pr, 'uA', 0); for (const k in extra) pon(pr, k, extra[k]); cubre(); };
        pasa(F.b1, pBri, F.l.t[0], { uUmb: o.umbral === undefined ? 0.72 : o.umbral });
        pasa(F.c1, pDif, F.b1.t[0], { uD: [2 / F.b1.w, 0] });
        pasa(F.c2, pDif, F.c1.t[0], { uD: [0, 1 / F.c1.h] });
        pasa(F.c1, pDif, F.c2.t[0], { uD: [1.6 / F.c1.w, 0] });
        pasa(F.c2, pDif, F.c1.t[0], { uD: [0, 1.6 / F.c1.h] });
        pasa(F.b2, pDif, F.b1.t[0], { uD: [1 / F.b1.w, 0] });
        pasa(F.b1, pDif, F.b2.t[0], { uD: [0, 1 / F.b1.h] });
        const rayos = o.rayos || 0;
        if (rayos > 0.01) { ata(1, F.g.t[1]); gl.useProgram(pRay.p); pon(pRay, 'uN', 1); pasa(F.r, pRay, F.g.t[0], { uSolP: [o.solX / W, 1 - o.solY / H] }); }
        const vc = o.velC ? [o.velC[0] / W, 1 - o.velC[1] / H] : [0.5, 0.5]; // centro del efecto de velocidad
        ata(1, F.b1.t[0]); ata(2, F.c2.t[0]); ata(3, F.r.t[0]);
        pasa(null, pFin, F.l.t[0], { uB1: 1, uB2: 2, uR: 3, uRes: [W, H], uPx: [PW, PH], uOff: o.off || [0, 0], uHalo: o.halo === undefined ? 0.8 : o.halo, uRayos: rayos, uVin: o.vin === undefined ? 0.5 : o.vin, uGolpe: o.golpe || 0, uGris: o.gris || 0, uFlash: o.flash || [1, 1, 1, 0], uTinte: o.tinte || [1, 1, 1], uVel: o.vel || 0, uTv: tiempo % 60, uVelC: vc, uVelK: 1 / Math.hypot(Math.max(vc[0], 1 - vc[0]), Math.max(vc[1], 1 - vc[1])), uV1: o.velT ? o.velT[0] : [1, 1, 1], uV2: o.velT ? o.velT[1] : [1, 1, 1], uV3: o.velT ? o.velT[2] : [1, 1, 1] });
      },
    };
    // color, bruma, brillo y modo en los cuatro vértices del sprite que empieza en o
    function tinta(o, fl) { const d = datos, r = m.r, g = m.g, b = m.b, a = m.a, hz = m.hz, em = m.em, mo = m.mo; for (let k = 0; k < 4; k++, o += FL) { d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = a; d[o + 8] = hz; d[o + 9] = em; d[o + 10] = mo; d[o + 11] = fl; } }
    return m;
  }

  // hoja de sprites hecha con scripts/juegos/empaqueta.py: { nombre: { f: [[x,y,w,h,ox,oy],...], ms } }
  function imagen(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no carga ' + src)); i.src = src; }); }
  // lo mismo, pero descomprimida fuera del hilo principal: para cargar cosas en plena partida sin tirones
  function mapa(src) {
    if (!window.createImageBitmap) return imagen(src);
    return fetch(src).then((r) => { if (!r.ok) throw new Error('no carga ' + src); return r.blob(); }).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).catch(() => imagen(src));
  }
  function hoja(m, base, v) {
    const q = v ? '?v=' + v : '';
    return Promise.all([imagen(base + '.png' + q), imagen(base + '_n.png' + q), fetch(base + '.json' + q).then((r) => { if (!r.ok) throw new Error('no carga ' + base); return r.json(); })])
      .then(([a, n, j]) => ({ tx: m.textura(a, n), s: j, img: a }));
  }
  const Motor = window.Motor = { crear, imagen, mapa, hoja, entero: false };
})();
