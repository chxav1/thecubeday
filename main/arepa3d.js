/* Arepa 3D para la ventana de pedir a domicilio (Three.js r149, sin dependencias extra).
   Expone window.Arepa3D(canvas) -> { open, close, intro, kick, resize } o null si no hay WebGL.
   Composición: plato blanco de cerámica, arepa de maíz con marcas de parrilla, pollo
   mechado, queso rallado y aguacate en rodajas. Gira sola lentamente en bucle infinito. */
(function () {
  'use strict';
  var T = window.THREE;
  if (!T) return;

  var TAU = Math.PI * 2;

  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var R = rng(20261221);
  function rand(a, b) { return a + R() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function blob(g, x, y, r, col, a) {
    var rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, 'rgba(' + col + ',' + a + ')');
    rg.addColorStop(0.55, 'rgba(' + col + ',' + (a * 0.5) + ')');
    rg.addColorStop(1, 'rgba(' + col + ',0)');
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function canvasTex(c, o) {
    var t = new T.CanvasTexture(c);
    o = o || {};
    if (o.srgb) t.encoding = T.sRGBEncoding;
    if (o.wrapS) t.wrapS = o.wrapS;
    if (o.wrapT) t.wrapT = o.wrapT;
    t.anisotropy = o.aniso || 4;
    return t;
  }

  /* ---------- entorno para reflejos realistas (PMREM) ---------- */

  function makeEnvironment(renderer) {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    var g = c.getContext('2d');
    g.scale(0.5, 0.5);
    var grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, '#fff2e0');
    grd.addColorStop(0.34, '#ead8c0');
    grd.addColorStop(0.52, '#b8a28c');
    grd.addColorStop(0.68, '#7d6a59');
    grd.addColorStop(1, '#241812');
    g.fillStyle = grd;
    g.fillRect(0, 0, 1024, 512);

    function soft(x, y, w, h, a) {
      var rg = g.createRadialGradient(x, y, 0, x, y, Math.max(w, h));
      rg.addColorStop(0, 'rgba(255,252,244,' + a + ')');
      rg.addColorStop(0.55, 'rgba(255,248,236,' + (a * 0.55) + ')');
      rg.addColorStop(1, 'rgba(255,248,236,0)');
      g.save();
      g.translate(x, y);
      g.scale(w / Math.max(w, h), h / Math.max(w, h));
      g.fillStyle = rg;
      g.beginPath();
      g.arc(0, 0, Math.max(w, h), 0, TAU);
      g.fill();
      g.restore();
    }
    soft(250, 118, 210, 120, 0.95);
    soft(770, 150, 190, 100, 0.7);
    soft(520, 80, 130, 70, 0.85);
    soft(930, 120, 110, 80, 0.55);
    // rebote cálido de la mesa
    var warm = g.createLinearGradient(0, 320, 0, 512);
    warm.addColorStop(0, 'rgba(255,200,140,0)');
    warm.addColorStop(0.6, 'rgba(210,150,100,0.22)');
    warm.addColorStop(1, 'rgba(120,80,55,0.35)');
    g.fillStyle = warm;
    g.fillRect(0, 320, 1024, 192);

    var eq = canvasTex(c, { srgb: true });
    eq.mapping = T.EquirectangularReflectionMapping;
    var pm = new T.PMREMGenerator(renderer);
    pm.compileEquirectangularShader();
    var rt = pm.fromEquirectangular(eq);
    eq.dispose();
    pm.dispose();
    return rt.texture;
  }

  /* ---------- texturas procedurales ---------- */

  function doughSideMaps(seed) {
    var rnd = rng(seed);
    function rr(a, b) { return a + rnd() * (b - a); }
    var W = 1024, H = 512;
    var c = document.createElement('canvas');
    c.width = 384; c.height = 192;
    var g = c.getContext('2d');
    g.scale(0.375, 0.375);
    var i, x, y, r, k;

    var grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#f0d9a2');
    grd.addColorStop(0.35, '#ebd095');
    grd.addColorStop(0.7, '#e3c383');
    grd.addColorStop(1, '#d8b270');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);

    // nubes de tostado suaves
    for (i = 0; i < 32; i++) {
      x = rr(0, W); y = rr(0, H); r = rr(35, 150);
      var mode2 = rnd();
      var col = mode2 < 0.4 ? '142,84,34' : (mode2 < 0.62 ? '165,100,44' : '255,238,202');
      var al = mode2 < 0.4 ? rr(0.12, 0.3) : (mode2 < 0.62 ? rr(0.1, 0.24) : rr(0.07, 0.18));
      for (k = -1; k <= 1; k++) blob(g, x + k * W, y, r, col, al);
    }
    // manchitas de plancha
    for (i = 0; i < 80; i++) {
      x = rr(0, W); y = rr(0, H); r = rr(3, 15);
      var d2 = rnd() < 0.72;
      blob(g, x, y, r, d2 ? '108,62,24' : '255,236,198', d2 ? rr(0.12, 0.34) : rr(0.08, 0.2));
    }
    // grano fino de harina de maíz
    for (i = 0; i < 850; i++) {
      var px = rr(0, W), py = rr(0, H), pr = rr(0.8, 2.2);
      g.fillStyle = rnd() < 0.42
        ? 'rgba(255,244,214,' + rr(0.14, 0.42) + ')'
        : 'rgba(142,94,42,' + rr(0.1, 0.28) + ')';
      g.fillRect(px, py, pr, pr);
      if (px < 4) g.fillRect(px + W, py, pr, pr);
      else if (px > W - 4) g.fillRect(px - W, py, pr, pr);
    }
    // poros
    for (i = 0; i < 95; i++) {
      g.fillStyle = 'rgba(112,72,30,' + rr(0.08, 0.26) + ')';
      g.beginPath();
      g.ellipse(rr(0, W), rr(0, H), rr(0.9, 2.3), rr(0.6, 1.5), rr(0, TAU), 0, TAU);
      g.fill();
    }
    var map = canvasTex(c, { srgb: true, wrapS: T.RepeatWrapping, aniso: 2 });

    // bump: grano, poros y manchas
    var B = 512, BH = 256;
    var bc = document.createElement('canvas');
    bc.width = 192; bc.height = 96;
    var bg = bc.getContext('2d');
    bg.scale(0.375, 0.375);
    bg.fillStyle = '#808080';
    bg.fillRect(0, 0, B, BH);
    for (i = 0; i < 90; i++) {
      var bx = rr(0, B), by = rr(0, BH), br = rr(4, 18);
      var v = rnd() < 0.5 ? 56 : 210;
      blob(bg, bx, by, br, v + ',' + v + ',' + v, rr(0.09, 0.26));
    }
    for (i = 0; i < 550; i++) {
      var vv = Math.floor(rr(72, 204));
      bg.fillStyle = 'rgba(' + vv + ',' + vv + ',' + vv + ',' + rr(0.18, 0.5) + ')';
      var s = rr(1.0, 2.6);
      bg.fillRect(rr(0, B), rr(0, BH), s, s);
    }
    for (i = 0; i < 110; i++) {
      var pv = Math.floor(rr(40, 108));
      bg.fillStyle = 'rgba(' + pv + ',' + pv + ',' + pv + ',' + rr(0.2, 0.5) + ')';
      bg.beginPath();
      bg.arc(rr(0, B), rr(0, BH), rr(1.2, 3.6), 0, TAU);
      bg.fill();
    }
    var bump = canvasTex(bc, { wrapS: T.RepeatWrapping, aniso: 2 });
    return { map: map, bump: bump };
  }

  function doughTopMaps(seed) {
    var rnd = rng(seed);
    function rr(a, b) { return a + rnd() * (b - a); }
    var S = 1024;
    var c = document.createElement('canvas');
    c.width = 384; c.height = 384;
    var g = c.getContext('2d');
    g.scale(0.375, 0.375);
    var i, k;

    var rg = g.createRadialGradient(S * 0.48, S * 0.46, 26, S * 0.5, S * 0.5, S * 0.56);
    rg.addColorStop(0, '#f9e8bc');
    rg.addColorStop(0.32, '#f1cf86');
    rg.addColorStop(0.60, '#e2b361');
    rg.addColorStop(0.84, '#c88c3e');
    rg.addColorStop(1, '#9d6028');
    g.fillStyle = rg;
    g.fillRect(0, 0, S, S);

    // nubes de tostado orgánicas (caramelizado irregular de budare)
    for (i = 0; i < 48; i++) {
      var a0 = rr(0, TAU), rad = Math.pow(rnd(), 0.78) * 510;
      var x = S * 0.5 + Math.cos(a0) * rad;
      var y = S * 0.5 + Math.sin(a0) * rad;
      var r = rr(36, 155);
      var mode = rnd();
      if (mode < 0.46) blob(g, x, y, r, '142,74,24', rr(0.10, 0.28));
      else if (mode < 0.78) blob(g, x, y, r * 0.76, '96,44,14', rr(0.08, 0.24));
      else blob(g, x, y, r * 0.9, '255,234,186', rr(0.08, 0.20));
    }
    // aro tostado más marcado junto al borde
    for (i = 0; i < 34; i++) {
      var ra = rr(0, TAU), rr0 = rr(418, 520);
      blob(g, S * 0.5 + Math.cos(ra) * rr0, S * 0.5 + Math.sin(ra) * rr0, rr(36, 94), rnd() < 0.65 ? '112,56,20' : '76,34,11', rr(0.11, 0.28));
    }
    // manchas caramelizadas repartidas por la tapa
    for (i = 0; i < 36; i++) {
      var ga = rr(0, TAU), gr = Math.sqrt(rnd()) * S * 0.45;
      var gx = S * 0.5 + Math.cos(ga) * gr, gy = S * 0.5 + Math.sin(ga) * gr;
      var grdR = rr(20, 74);
      blob(g, gx, gy, grdR, rnd() < 0.6 ? '152,82,28' : '92,42,14', rr(0.09, 0.24));
      if (rnd() < 0.45) {
        // ampolla tostada con centro más oscuro
        blob(g, gx + rr(-6, 6), gy + rr(-6, 6), grdR * 0.44, '56,24,8', rr(0.18, 0.38));
      }
    }

    // grano fino de harina de maíz
    for (i = 0; i < 1200; i++) {
      var px = rr(0, S), py = rr(0, S), pr = rr(0.9, 2.4);
      g.fillStyle = rnd() < 0.42
        ? 'rgba(255,240,204,' + rr(0.14, 0.40) + ')'
        : 'rgba(116,66,24,' + rr(0.12, 0.32) + ')';
      g.fillRect(px, py, pr, pr);
    }
    // poros y micro-ampollas
    for (i = 0; i < 150; i++) {
      g.fillStyle = rnd() < 0.72
        ? 'rgba(88,48,18,' + rr(0.14, 0.36) + ')'
        : 'rgba(255,232,188,' + rr(0.12, 0.28) + ')';
      g.beginPath();
      g.ellipse(rr(0, S), rr(0, S), rr(1.0, 3.0), rr(0.8, 2.2), rr(0, TAU), 0, TAU);
      g.fill();
    }

    // marcas de parrilla irregulares (cortadas y con halos caramelizados reales)
    var bands = [-0.36, -0.18, 0, 0.18, 0.36];
    var ANG = 0.92;
    g.save();
    g.translate(S * 0.5, S * 0.5);
    g.rotate(ANG);
    for (var bi = 0; bi < bands.length; bi++) {
      var m = bands[bi];
      for (var sx = -S * 0.56; sx <= S * 0.56; sx += 7) {
        var wob = Math.sin((sx / S) * 9 + bi * 2.5) * 16 + Math.sin((sx / S) * 23 + bi * 4.1) * 6;
        var y0 = m * S + wob;
        var rad = Math.sqrt(sx * sx + y0 * y0) / (S * 0.5);
        if (rad > 1.02) continue;
        var fade = Math.min(1, Math.max(0, (1.02 - rad) / 0.16));
        if (fade < 0.03) continue;
        var gate = Math.sin((sx / S) * 13 + bi * 4.7) * 0.65 + Math.sin((sx / S) * 31 + bi * 1.9) * 0.35;
        if (gate < -0.36) continue;
        var nse = 0.58 + 0.42 * Math.sin((sx / S) * 15 + bi * 5.3) * Math.sin((sx / S) * 6.1 + bi * 2.1 + 1.2);
        if (nse < 0.2) nse = 0.2;
        nse *= Math.min(1, (gate + 0.36) / 0.3);
        // halo dorado/caramelizado amplio
        g.fillStyle = 'rgba(136,68,20,' + (0.34 * fade * nse).toFixed(3) + ')';
        g.beginPath();
        g.ellipse(sx, y0, 12, 40, 0, 0, TAU);
        g.fill();
        // tostado marrón profundo
        g.fillStyle = 'rgba(66,28,8,' + (0.72 * fade * nse).toFixed(3) + ')';
        g.beginPath();
        g.ellipse(sx, y0 + Math.sin(sx * 0.06 + bi) * 4, 6.8, 22, 0, 0, TAU);
        g.fill();
        // carbón nítido irregular en zonas de más calor
        if (nse > 0.48) {
          g.fillStyle = 'rgba(20,9,3,' + (0.94 * fade * nse).toFixed(3) + ')';
          g.beginPath();
          g.ellipse(sx, y0 + Math.cos(sx * 0.09 + bi) * 2, 3.3, 10.5, 0, 0, TAU);
          g.fill();
        }
      }
    }
    g.restore();

    // pecas y ampollitas de quemado sueltas
    for (i = 0; i < 85; i++) {
      var ang = rr(0, TAU), rad2 = Math.pow(rnd(), 0.72) * S * 0.47;
      var bx2 = S * 0.5 + Math.cos(ang) * rad2, by2 = S * 0.5 + Math.sin(ang) * rad2;
      var br2 = rr(2, 10);
      blob(g, bx2, by2, br2 * 1.4, '106,52,18', rr(0.14, 0.30));
      blob(g, bx2, by2, br2 * 0.65, '34,14,4', rr(0.24, 0.52));
    }

    var map = canvasTex(c, { srgb: true, aniso: 2 });

    // bump: grano, poros y surcos de parrilla
    var B = 512;
    var bc = document.createElement('canvas');
    bc.width = 192; bc.height = 192;
    var bg = bc.getContext('2d');
    bg.scale(0.375, 0.375);
    bg.fillStyle = '#808080';
    bg.fillRect(0, 0, B, B);
    for (i = 0; i < 420; i++) {
      var vv = Math.floor(rr(72, 204));
      bg.fillStyle = 'rgba(' + vv + ',' + vv + ',' + vv + ',' + rr(0.2, 0.48) + ')';
      var s = rr(1.0, 2.4);
      bg.fillRect(rr(0, B), rr(0, B), s, s);
    }
    for (i = 0; i < 90; i++) {
      var pv = Math.floor(rr(40, 108));
      bg.fillStyle = 'rgba(' + pv + ',' + pv + ',' + pv + ',' + rr(0.22, 0.5) + ')';
      bg.beginPath();
      bg.arc(rr(0, B), rr(0, B), rr(1.0, 3.0), 0, TAU);
      bg.fill();
    }
    bg.save();
    bg.translate(B * 0.5, B * 0.5);
    bg.rotate(ANG);
    for (bi = 0; bi < bands.length; bi++) {
      var mm = bands[bi];
      for (var s2 = -B * 0.56; s2 <= B * 0.56; s2 += 5) {
        var wb = Math.sin((s2 / B) * 8 + bi * 2.3) * 7.5 + Math.sin((s2 / B) * 21 + bi * 4.1) * 2.5;
        var rr2 = Math.sqrt(s2 * s2 + (mm * B + wb) * (mm * B + wb)) / (B * 0.5);
        if (rr2 > 1.02) continue;
        var ff = Math.min(1, Math.max(0, (1.02 - rr2) / 0.16));
        if (ff < 0.03) continue;
        bg.fillStyle = 'rgba(30,30,30,' + (0.58 * ff).toFixed(3) + ')';
        bg.beginPath();
        bg.ellipse(s2, mm * B + wb, 4.2, 15, 0, 0, TAU);
        bg.fill();
      }
    }
    bg.restore();
    var bump = canvasTex(bc, { aniso: 4 });
    return { map: map, bump: bump };
  }

  function chickenMaps(seed) {
    var rnd = rng(seed);
    function rr(a, b) { return a + rnd() * (b - a); }
    var W = 512, H = 256;
    var c = document.createElement('canvas');
    c.width = 192; c.height = 96;
    var g = c.getContext('2d');
    g.scale(0.375, 0.375);
    var i;
    var grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#7a3c18');
    grd.addColorStop(0.45, '#94501f');
    grd.addColorStop(1, '#6d3413');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);

    var cols = ['#d08545', '#a85a28', '#7a3a17', '#e09a55', '#bd6a30', '#8c451d'];
    for (i = 0; i < 260; i++) {
      var x = rr(0, W), y = rr(0, H), len = rr(12, 52), ang = rr(-1.2, 1.2);
      g.strokeStyle = cols[(rnd() * cols.length) | 0];
      g.globalAlpha = rr(0.2, 0.58);
      g.lineWidth = rr(1, 3.6);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x + Math.cos(ang) * len * 0.5 + rr(-8, 8),
        y + Math.sin(ang) * len * 0.5 + rr(-8, 8),
        x + Math.cos(ang) * len,
        y + Math.sin(ang) * len
      );
      g.stroke();
    }
    g.globalAlpha = 1;
    for (i = 0; i < 400; i++) {
      g.fillStyle = rnd() < 0.5
        ? 'rgba(255,206,140,' + rr(0.05, 0.2) + ')'
        : 'rgba(50,22,8,' + rr(0.08, 0.24) + ')';
      g.beginPath();
      g.arc(rr(0, W), rr(0, H), rr(0.6, 2.2), 0, TAU);
      g.fill();
    }
    var map = canvasTex(c, { srgb: true, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping });
    map.repeat.set(3, 2);

    var bc = document.createElement('canvas');
    bc.width = 96; bc.height = 48;
    var bg = bc.getContext('2d');
    bg.scale(0.375, 0.375);
    bg.fillStyle = '#808080';
    bg.fillRect(0, 0, 256, 128);
    for (i = 0; i < 240; i++) {
      var v = Math.floor(rr(60, 200));
      bg.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + rr(0.2, 0.5) + ')';
      bg.fillRect(rr(0, 256), rr(0, 128), rr(1, 3), rr(1, 3));
    }
    var bump = canvasTex(bc, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, aniso: 4 });
    return { map: map, bump: bump };
  }

  function avocadoMaps(seed) {
    var rnd = rng(seed);
    function rr(a, b) { return a + rnd() * (b - a); }
    var S = 512;
    var c = document.createElement('canvas');
    c.width = 192; c.height = 192;
    var g = c.getContext('2d');
    g.scale(0.375, 0.375);
    var i;
    var grd = g.createLinearGradient(0, S, 0, 0);
    grd.addColorStop(0, '#f7f4d0');
    grd.addColorStop(0.34, '#f4f0c2');
    grd.addColorStop(0.58, '#f0edb0');
    grd.addColorStop(0.78, '#dbe293');
    grd.addColorStop(0.9, '#b7cb6c');
    grd.addColorStop(0.975, '#7c9f42');
    grd.addColorStop(1, '#496f25');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);

    // fibras de la pulpa
    for (i = 0; i < 260; i++) {
      var y = rr(0, S), x0 = rr(-30, S), ln = rr(40, 190);
      g.strokeStyle = rnd() < 0.5
        ? 'rgba(255,255,225,' + rr(0.03, 0.12) + ')'
        : 'rgba(72,112,38,' + rr(0.03, 0.13) + ')';
      g.lineWidth = rr(0.6, 2.2);
      g.beginPath();
      g.moveTo(x0, y);
      g.quadraticCurveTo(x0 + ln * 0.5, y + rr(-8, 8), x0 + ln, y + rr(-5, 5));
      g.stroke();
    }
    // celdas de pulpa
    for (i = 0; i < 850; i++) {
      g.fillStyle = rnd() < 0.5
        ? 'rgba(255,255,224,' + rr(0.06, 0.18) + ')'
        : 'rgba(86,126,48,' + rr(0.05, 0.13) + ')';
      g.fillRect(rr(0, S), rr(0, S), rr(1.2, 2.8), rr(1.2, 2.8));
    }
    // brillos húmedos
    for (i = 0; i < 18; i++) {
      var hx = rr(0, S), hy = rr(0, S), hr = rr(10, 36);
      var hg = g.createRadialGradient(hx, hy, 0, hx, hy, hr);
      hg.addColorStop(0, 'rgba(255,255,240,0.11)');
      hg.addColorStop(1, 'rgba(255,255,240,0)');
      g.fillStyle = hg;
      g.beginPath(); g.arc(hx, hy, hr, 0, TAU); g.fill();
    }
    // borde exterior verde oscuro
    var rim = g.createLinearGradient(0, 0, 0, S * 0.15);
    rim.addColorStop(0, 'rgba(38,64,18,0.72)');
    rim.addColorStop(1, 'rgba(38,64,18,0)');
    g.fillStyle = rim;
    g.fillRect(0, 0, S, S * 0.15);
    var map = canvasTex(c, { srgb: true, aniso: 2 });

    // bump de la pulpa
    var bc = document.createElement('canvas');
    bc.width = bc.height = 96;
    var bg = bc.getContext('2d');
    bg.scale(0.375, 0.375);
    bg.fillStyle = '#808080';
    bg.fillRect(0, 0, 256, 256);
    for (i = 0; i < 320; i++) {
      var v = Math.floor(rr(84, 172));
      bg.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + rr(0.18, 0.42) + ')';
      bg.fillRect(rr(0, 256), rr(0, 256), rr(1.2, 3.0), rr(1.2, 3.0));
    }
    var bump = canvasTex(bc, { aniso: 2 });

    // rinde: piel verde oscura con manchas y poros
    var rc = document.createElement('canvas');
    rc.width = 96; rc.height = 24;
    var rg2 = rc.getContext('2d');
    rg2.scale(0.375, 0.375);
    rg2.fillStyle = '#3c6020';
    rg2.fillRect(0, 0, 256, 64);
    for (i = 0; i < 60; i++) {
      blob(rg2, rr(0, 256), rr(0, 64), rr(4, 18), rnd() < 0.55 ? '26,46,12' : '96,128,52', rr(0.12, 0.34));
    }
    for (i = 0; i < 240; i++) {
      rg2.fillStyle = rnd() < 0.5 ? 'rgba(20,36,10,' + rr(0.15, 0.4) + ')' : 'rgba(132,160,80,' + rr(0.1, 0.3) + ')';
      rg2.beginPath(); rg2.arc(rr(0, 256), rr(0, 64), rr(0.6, 2), 0, TAU); rg2.fill();
    }
    var rind = canvasTex(rc, { srgb: true, wrapS: T.RepeatWrapping });
    return { map: map, bump: bump, rind: rind };
  }

  function blobTex() {
    var c = document.createElement('canvas');
    c.width = c.height = 256;
    var g = c.getContext('2d');
    var rg = g.createRadialGradient(128, 128, 8, 128, 128, 126);
    rg.addColorStop(0, 'rgba(0,0,0,0.9)');
    rg.addColorStop(0.42, 'rgba(0,0,0,0.52)');
    rg.addColorStop(0.78, 'rgba(0,0,0,0.14)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 256, 256);
    return new T.CanvasTexture(c);
  }

  /* ---------- geometrías ---------- */

  function profileVec(profile) {
    return profile.map(function (p) { return new T.Vector2(Math.max(0.001, p[0]), p[1]); });
  }

  function wobbleGeo(geo, ampR, ampY, seed) {
    var p = geo.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var r = Math.hypot(x, z);
      if (r > 0.04) {
        var a = Math.atan2(z, x);
        var edge = Math.min(1, r / 0.8);
        var k = 1 + ampR * edge * (
          Math.sin(a * 3 + seed) * 0.5 +
          Math.sin(a * 5 + y * 2.2 + seed * 1.7) * 0.32 +
          Math.sin(a * 2 - y * 1.4 + seed * 2.3) * 0.18
        );
        var yy = y + ampY * edge * (
          Math.sin(a * 2 + seed) * 0.6 +
          Math.sin(a * 4 + y * 1.5 + seed * 1.3) * 0.4
        );
        p.setXYZ(i, x * k, yy, z * k);
      }
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  // Bollo: usa una única malla con normales suaves y la divide en lateral + tapa
  // (la tapa lleva UV planares para la textura de parrilla, sin costura visible).
  function makeBun(profile, topStart, segs, rMax, seed, ampR, ampY, deform) {
    var full = new T.LatheGeometry(profileVec(profile), segs);
    wobbleGeo(full, ampR, ampY, seed);
    if (deform) {
      deform(full);
      full.computeVertexNormals();
    }
    var P = profile.length;
    var srcPos = full.attributes.position.array;
    var srcNor = full.attributes.normal.array;

    function part(rowStart, rowCount, isTop) {
      var cols = segs + 1;
      var vCount = cols * rowCount;
      var pos = new Float32Array(vCount * 3);
      var nor = new Float32Array(vCount * 3);
      var uv = new Float32Array(vCount * 2);
      var idx = [];
      for (var j = 0; j < cols; j++) {
        for (var r = 0; r < rowCount; r++) {
          var src = (j * P + rowStart + r) * 3;
          var dst = (j * rowCount + r) * 3;
          var x = srcPos[src], y = srcPos[src + 1], z = srcPos[src + 2];
          pos[dst] = x; pos[dst + 1] = y; pos[dst + 2] = z;
          nor[dst] = srcNor[src]; nor[dst + 1] = srcNor[src + 1]; nor[dst + 2] = srcNor[src + 2];
          var uvd = (j * rowCount + r) * 2;
          if (isTop) {
            uv[uvd] = 0.5 + x / (2 * rMax);
            uv[uvd + 1] = 0.5 + z / (2 * rMax);
          } else {
            uv[uvd] = j / segs;
            uv[uvd + 1] = r / (rowCount - 1);
          }
        }
      }
      for (j = 0; j < segs; j++) {
        for (r = 0; r < rowCount - 1; r++) {
          var a = j * rowCount + r;
          var b = a + 1;
          var c = (j + 1) * rowCount + r;
          var d = c + 1;
          idx.push(a, c, b, d, b, c);
        }
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.BufferAttribute(nor, 3));
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setIndex(idx);
      return g;
    }

    return {
      side: part(0, topStart + 1, false),
      top: part(topStart, P - topStart, true)
    };
  }

  // hebra redondeada (sin puntas): esfera de baja poligonía estirada y curvada
  function strandGeo(seed, curl, wSeg, hSeg) {
    var geo = new T.SphereGeometry(1, wSeg || 6, hSeg || 4);
    var p = geo.attributes.position;
    var ph = (seed % 11) * 0.6;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var t = (x + 1) * 0.5;
      var k = 1 + 0.16 * Math.sin(t * Math.PI * 1.4 + ph);
      var bend = curl * 0.85 * Math.sin(Math.PI * t);
      p.setXYZ(i, x, y * k + bend, z * k * (0.86 + 0.14 * Math.sin(t * 5.3 + ph)));
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  // Une muchas copias de una geometría en una sola malla con color por hebra.
  // Menos draw calls y menos coste por fotograma, mismo aspecto.
  function mergeInstances(baseGeo, instances) {
    var src = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo;
    var sp = src.attributes.position;
    var sn = src.attributes.normal;
    var vCount = sp.count;
    var total = vCount * instances.length;
    var pos = new Float32Array(total * 3);
    var nor = new Float32Array(total * 3);
    var col = new Float32Array(total * 3);
    var mat = new T.Matrix4();
    var nmat = new T.Matrix3();
    var q = new T.Quaternion();
    var e = new T.Euler();
    var p = new T.Vector3();
    var s = new T.Vector3();
    var v = new T.Vector3();
    var c = new T.Color();
    for (var k = 0; k < instances.length; k++) {
      var it = instances[k];
      p.set(it.p[0], it.p[1], it.p[2]);
      e.set(it.r[0], it.r[1], it.r[2]);
      q.setFromEuler(e);
      s.set(it.s[0], it.s[1], it.s[2]);
      mat.compose(p, q, s);
      nmat.getNormalMatrix(mat);
      c.setHex(it.c);
      var base = k * vCount * 3;
      for (var i = 0; i < vCount; i++) {
        v.set(sp.getX(i), sp.getY(i), sp.getZ(i)).applyMatrix4(mat);
        pos[base + i * 3] = v.x;
        pos[base + i * 3 + 1] = v.y;
        pos[base + i * 3 + 2] = v.z;
        v.set(sn.getX(i), sn.getY(i), sn.getZ(i)).applyMatrix3(nmat).normalize();
        nor[base + i * 3] = v.x;
        nor[base + i * 3 + 1] = v.y;
        nor[base + i * 3 + 2] = v.z;
        col[base + i * 3] = c.r;
        col[base + i * 3 + 1] = c.g;
        col[base + i * 3 + 2] = c.b;
      }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    return g;
  }

  function avocadoSliceGeometry() {
    var R0 = 0.48, n = 8;
    var shape = new T.Shape();
    shape.moveTo(R0, 0);
    for (var i = 1; i <= n; i++) {
      var a = Math.PI * i / n;
      shape.lineTo(Math.cos(a) * R0, Math.sin(a) * R0 * 0.9);
    }
    shape.quadraticCurveTo(0, -0.07, R0, 0);
    var geo = new T.ExtrudeGeometry(shape, {
      depth: 0.10,
      steps: 1,
      curveSegments: 3,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 1
    });
    geo.computeBoundingBox();
    var bb = geo.boundingBox;
    var pos = geo.attributes.position;
    var uv = geo.attributes.uv;
    var sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y;
    for (var k = 0; k < pos.count; k++) {
      uv.setXY(k, (pos.getX(k) - bb.min.x) / sx, (pos.getY(k) - bb.min.y) / sy);
    }
    uv.needsUpdate = true;
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(Math.PI);
    return geo;
  }

  /* ---------- fábrica principal ---------- */

  window.Arepa3D = function (canvas) {
    if (!T || !canvas) return null;
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: !matchMedia('(max-width: 860px)').matches, stencil: false, powerPreference: 'high-performance' });
    } catch (e) {
      return null;
    }
    var mobile = matchMedia('(max-width: 860px)').matches;
    var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.enabled = !mobile;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.setPixelRatio(Math.min(mobile ? 1 : 1.15, window.devicePixelRatio || 1));

    var scene = new T.Scene();
    scene.environment = makeEnvironment(renderer);
    var camera = new T.PerspectiveCamera(30, 1, 0.1, 70);

    /* luces */
    scene.add(new T.HemisphereLight(0xfff2e0, 0x4a2a18, 0.32));
    var key = new T.DirectionalLight(0xfff1dc, 1.08);
    key.position.set(4.2, 7.6, 5.6);
    key.castShadow = !mobile;
    var sm = 512;
    key.shadow.mapSize.set(sm, sm);
    key.shadow.camera.left = -3.4;
    key.shadow.camera.right = 3.4;
    key.shadow.camera.top = 3.4;
    key.shadow.camera.bottom = -3.4;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 24;
    key.shadow.bias = -0.00035;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 3.5;
    key.target.position.set(0, 0.66, 0);
    scene.add(key);
    scene.add(key.target);
    var rim = new T.DirectionalLight(0xffa860, 0.62);
    rim.position.set(-5.5, 3.6, -4.6);
    scene.add(rim);
    var fill = new T.DirectionalLight(0xffe4c8, 0.22);
    fill.position.set(-1.6, 2.6, 8);
    scene.add(fill);

    /* texturas */
    var sideMaps = doughSideMaps(101);
    var topMaps = doughTopMaps(211);
    var chicken = chickenMaps(307);
    var avocado = avocadoMaps(409);
    var blob = blobTex();

    /* materiales */
    var matDoughSide = new T.MeshStandardMaterial({
      map: sideMaps.map, bumpMap: sideMaps.bump, bumpScale: 0.05,
      roughness: 0.9, metalness: 0, envMapIntensity: 0.32, color: 0xffffff
    });
    var matDoughTop = new T.MeshStandardMaterial({
      map: topMaps.map, bumpMap: topMaps.bump, bumpScale: 0.078,
      roughness: 0.88, metalness: 0, envMapIntensity: 0.32, color: 0xffffff
    });
    var matPlate = new T.MeshStandardMaterial({
      color: 0xf5f0e6, roughness: 0.16, metalness: 0, envMapIntensity: 0.95
    });
    var matChickenBase = new T.MeshStandardMaterial({
      map: chicken.map, bumpMap: chicken.bump, bumpScale: 0.12,
      roughness: 0.68, metalness: 0, envMapIntensity: 0.38, color: 0xc2b09f
    });
    var matChicken = new T.MeshLambertMaterial({
      vertexColors: true, color: 0xffffff
    });
    var matCheeseBase = new T.MeshStandardMaterial({
      color: 0xfbf3e1, roughness: 0.65, metalness: 0, envMapIntensity: 0.35
    });
    var matCheese = new T.MeshLambertMaterial({
      vertexColors: true, color: 0xffffff
    });
    var matAvoCap = new T.MeshStandardMaterial({
      map: avocado.map, bumpMap: avocado.bump, bumpScale: 0.04, roughness: 0.32, metalness: 0, envMapIntensity: 0.55
    });
    var matAvoSide = new T.MeshStandardMaterial({
      map: avocado.rind, bumpMap: avocado.bump, bumpScale: 0.04, roughness: 0.42, metalness: 0, envMapIntensity: 0.42
    });

    /* raíz / grupos */
    var root = new T.Group();
    scene.add(root);
    var groundShadow = new T.Mesh(
      new T.PlaneGeometry(6.8, 6.8),
      new T.MeshBasicMaterial({ map: blob, transparent: true, opacity: 0, depthWrite: false })
    );
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.y = -0.002;
    root.add(groundShadow);

    var plateGroup = new T.Group();
    root.add(plateGroup);
    var innerShadow = new T.Mesh(
      new T.CircleGeometry(2.02, 40),
      new T.MeshBasicMaterial({ map: blob, transparent: true, opacity: 0, depthWrite: false })
    );
    innerShadow.rotation.x = -Math.PI / 2;
    innerShadow.position.y = 0.1515;
    innerShadow.renderOrder = 1;
    plateGroup.add(innerShadow);

    var arepaGroup = new T.Group();
    root.add(arepaGroup);

    /* plato: cerámica blanca, perfil limpio sin picos */
    var plateProfile = [
      [0.001, 0.150], [0.5, 0.150], [1.0, 0.149], [1.35, 0.148], [1.60, 0.148],
      [1.72, 0.151], [1.83, 0.160], [1.93, 0.176], [2.02, 0.198], [2.10, 0.228],
      [2.17, 0.263], [2.23, 0.303], [2.285, 0.348], [2.325, 0.392], [2.352, 0.432],
      [2.368, 0.458], [2.382, 0.470], [2.394, 0.468], [2.398, 0.456], [2.394, 0.438],
      [2.380, 0.415], [2.350, 0.380], [2.300, 0.325], [2.230, 0.255], [2.140, 0.185],
      [2.030, 0.125], [1.900, 0.080], [1.740, 0.050], [1.560, 0.030], [1.380, 0.020],
      [1.250, 0.020], [1.120, 0.034], [0.850, 0.044], [0.500, 0.048], [0.001, 0.050]
    ];
    var plate = new T.Mesh(new T.LatheGeometry(profileVec(plateProfile), 48), matPlate);
    plate.receiveShadow = true;
    plateGroup.add(plate);

    /* arepa de bolsillo: una sola pieza, abierta por delante y cerrada por detrás */
    var BOT_Y = 0.149;
    var TOP_Y = 0.385;
    var TOP_POS = { x: 0, y: TOP_Y, z: 0 };
    var TOP_ROT = { x: 0, y: 0, z: 0 };
    var Z0 = -0.75, Z1 = 1.58, LIFT_H = 0.68;
    function pocketLift(z) {
      var t = (z - Z0) / (Z1 - Z0);
      if (t <= 0) return 0;
      if (t >= 1) return LIFT_H;
      return LIFT_H * t * t * (3 - 2 * t);
    }

    // mitad inferior (disco grueso con la cara superior algo hundida)
    var botProfile = [
      [0.001, 0.000], [0.55, 0.000], [1.05, 0.004], [1.36, 0.022], [1.52, 0.049],
      [1.60, 0.083], [1.625, 0.122], [1.61, 0.162], [1.565, 0.198], [1.48, 0.229],
      [1.35, 0.248], [1.15, 0.256], [0.92, 0.252], [0.68, 0.238], [0.44, 0.220],
      [0.20, 0.209], [0.001, 0.206]
    ];
    var bottomGeo = new T.LatheGeometry(profileVec(botProfile), 48);
    wobbleGeo(bottomGeo, 0.018, 0.011, 5.3);
    var bottomBun = new T.Mesh(bottomGeo, matDoughSide);
    bottomBun.castShadow = bottomBun.receiveShadow = true;
    bottomBun.position.y = BOT_Y;
    arepaGroup.add(bottomBun);

    // mitad superior (tapa): se dobla hacia arriba por delante; detrás queda pegada
    var topProfile = [
      [0.001, 0.010], [0.40, 0.006], [0.80, 0.004], [1.12, 0.006], [1.34, 0.024],
      [1.48, 0.052], [1.575, 0.092], [1.62, 0.142], [1.618, 0.195], [1.588, 0.245],
      [1.528, 0.295], [1.435, 0.338], [1.300, 0.376], [1.130, 0.405], [0.940, 0.425],
      [0.730, 0.438], [0.500, 0.448], [0.260, 0.455], [0.001, 0.460]
    ];
    var topParts = makeBun(topProfile, 8, 48, 1.62, 9.1, 0.018, 0.011, function (geo) {
      var p = geo.attributes.position;
      for (var i2 = 0; i2 < p.count; i2++) {
        var z = p.getZ(i2);
        if (z > Z0) p.setY(i2, p.getY(i2) + pocketLift(z));
      }
      p.needsUpdate = true;
    });
    var topBun = new T.Group();
    var topSideMesh = new T.Mesh(topParts.side, matDoughSide);
    var topTopMesh = new T.Mesh(topParts.top, matDoughTop);
    topSideMesh.castShadow = topSideMesh.receiveShadow = true;
    topTopMesh.castShadow = topTopMesh.receiveShadow = true;
    topBun.add(topSideMesh);
    topBun.add(topTopMesh);
    topBun.position.set(TOP_POS.x, TOP_POS.y, TOP_POS.z);
    arepaGroup.add(topBun);

    // unión trasera: banda redondeada que tapa la costura por detrás; cae con la mitad inferior
    var hingeGeo = new T.TorusGeometry(1.556, 0.072, 6, 18, Math.PI);
    hingeGeo.rotateX(-Math.PI / 2);
    wobbleGeo(hingeGeo, 0.012, 0.005, 5.3);
    var hinge = new T.Mesh(hingeGeo, matDoughSide);
    hinge.position.y = 0.246;
    hinge.scale.set(1, 1.35, 1);
    hinge.castShadow = hinge.receiveShadow = true;
    bottomBun.add(hinge);

    /* relleno por capas dentro del bolsillo:
       Cubre TODA la apertura desde la bisagra trasera (z = -0.75) hasta la boca delantera.
       Capa 1: pollo mechado (colchón + hebras redondeadas)
       Capa 2: queso rallado/cremoso (cama + hebras redondeadas)
       Capa 3: aguacate fresco en abanico (5 rodajas) */
    var FILL_FLOOR = 0.352, FILL_CLEAR = 0.045;
    function fillCeil(z) {
      return TOP_Y + 0.010 + pocketLift(z);
    }
    function fillOpenH(z) {
      return Math.max(0.02, fillCeil(z) - FILL_CLEAR - FILL_FLOOR);
    }
    function fillWidth(z, k) {
      if (z <= -1.50 || z >= 1.54) return 0;
      var chord = Math.sqrt(Math.max(0, 1.50 * 1.50 - z * z));
      return chord * k;
    }
    function fillTopY(x, z) {
      var w = fillWidth(z, 1);
      var u = w > 0.001 ? Math.min(1, Math.abs(x) / w) : 1;
      var edge = Math.sqrt(Math.max(0, 1 - Math.pow(u, 4)));
      var top = FILL_FLOOR + fillOpenH(z) * (0.78 + 0.16 * edge);
      var lim = fillCeil(z) - FILL_CLEAR;
      return Math.max(FILL_FLOOR + 0.04, Math.min(lim, top));
    }

    // Altura real de la cara superior de bottomBun según el radio (0.355 centro -> 0.405 borde)
    function botSurfaceY(x, z) {
      var r = Math.hypot(x, z);
      var t = clamp(r / 1.15, 0, 1);
      return 0.355 + 0.050 * (t * t * (3 - 2 * t));
    }

    // Helper para construir cada capa sólida del relleno siguiendo todo el bolsillo
    function buildLayerMesh(mat, zMin, zMax, widthScale, yBotFrac, yTopFrac, bumpAmp) {
      var mesh = new T.Mesh(new T.SphereGeometry(1, 20, 10), mat);
      var p = mesh.geometry.attributes.position;
      for (var i2 = 0; i2 < p.count; i2++) {
        var ux = p.getX(i2), uy = p.getY(i2), uz = p.getZ(i2);
        var zt = uz * 0.5 + 0.5;
        var wz = zMin + zt * (zMax - zMin);
        var w = fillWidth(wz, widthScale);
        var wave = 1 + bumpAmp * (Math.sin(ux * 5.2 + uz * 4.1 + 1.0) * 0.6 + Math.sin(uz * 6.7 - ux * 3.5 + 2.3) * 0.4);
        var wx = ux * w * wave;
        var baseY = botSurfaceY(wx, wz);
        var openH = Math.max(0.032, fillCeil(wz) - FILL_CLEAR - baseY);
        var y0 = baseY + Math.max(0, openH * yBotFrac);
        var y1 = baseY + Math.max(0.022, openH * yTopFrac);
        var wy = y0 + (uy * 0.5 + 0.5) * Math.max(0.022, y1 - y0);
        // En la parte trasera se mantiene sobre la masa y debajo de la tapa cerrada
        wy = Math.max(baseY + 0.004, wy);
        if (wz > -0.65) wy = Math.min(fillCeil(wz) - FILL_CLEAR * 0.45, wy);
        else wy = Math.min(0.432, wy);
        p.setXYZ(i2, wx, wy, wz);
      }
      p.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      return mesh;
    }

    // Capa 1 (base): colchón de pollo mechado cubriendo TODA la base circular
    var chickenLayer = buildLayerMesh(matChickenBase, -1.46, 1.44, 0.96, -0.06, 0.60, 0.04);
    chickenLayer.castShadow = !mobile;
    arepaGroup.add(chickenLayer);

    // Capa 2 (media): cama de queso blanco sobre el pollo en toda la base
    var cheeseLayer = buildLayerMesh(matCheeseBase, -1.42, 1.40, 0.93, 0.44, 0.92, 0.05);
    arepaGroup.add(cheeseLayer);

    /* hebras redondeadas repartidas por todo el contorno visible (frente + ambos laterales) */
    var i;
    function pushStrand(list, cols, x, y, z, len, th, wMul) {
      var col = new T.Color(cols[list.length % cols.length]);
      col.multiplyScalar(rand(0.86, 1.12));
      list.push({
        p: [x, y, z],
        r: [rand(-0.28, 0.28), rand(0, TAU), rand(-0.30, 0.30)],
        s: [len * 0.62, th * 0.95, th * wMul * rand(0.92, 1.22)],
        c: col.getHex()
      });
    }

    // en móvil va la mitad de hebras; las capas sólidas cubren toda la apertura sin huecos
    var fq = mobile ? 0.50 : 1;
    function cnt(n) { return Math.max(8, Math.round(n * fq)); }

    // Capa 1: pollo mechado con hebras suaves/redondeadas (5x3 para evitar puntas afiladas)
    var chickenGeo = strandGeo(11, 0.72, 5, 3);
    var CH_COLS = [0x7d3f19, 0x6b3212, 0x92481d, 0x5c290c, 0x86401a, 0x9c511f, 0x632c0e, 0xa75b25];
    var chickenInst = [];
    // contorno completo de ambos laterales (desde z = -0.58 hasta el frente z = 1.42)
    for (i = 0; i < cnt(220); i++) {
      var sz = rand(-0.58, 1.40);
      var sw = fillWidth(sz, rand(0.82, 0.98));
      var sx = (R() < 0.5 ? -1 : 1) * sw;
      var ohS = fillOpenH(sz);
      var sy = FILL_FLOOR + rand(0.01, Math.max(0.05, ohS * 0.58));
      pushStrand(chickenInst, CH_COLS, sx, sy, sz,
        rand(0.18, 0.30), rand(0.028, 0.042), 1.45);
    }
    // frente abundante en la boca del bolsillo
    for (i = 0; i < cnt(180); i++) {
      var fz = 0.78 + Math.pow(R(), 0.7) * 0.70;
      var fw = fillWidth(fz, 0.96);
      var fx = rand(-fw, fw);
      var ohF = fillOpenH(fz);
      pushStrand(chickenInst, CH_COLS,
        fx, FILL_FLOOR + rand(0.04, Math.max(0.10, ohF * 0.58)), fz,
        rand(0.19, 0.32), rand(0.029, 0.043), 1.45);
    }
    // mitad trasera completa apoyada encima de la masa (visible al abrir, oculta al cerrarse)
    for (i = 0; i < cnt(160); i++) {
      var bz = rand(-1.42, -0.25);
      var bw = fillWidth(bz, 0.94);
      var bx = rand(-bw, bw);
      var bby = botSurfaceY(bx, bz);
      pushStrand(chickenInst, CH_COLS,
        bx, bby + rand(0.010, 0.028), bz,
        rand(0.19, 0.32), rand(0.024, 0.036), 1.48);
    }
    var chickenMesh = new T.Mesh(mergeInstances(chickenGeo, chickenInst), matChicken);
    chickenMesh.castShadow = false;
    chickenMesh.receiveShadow = true;
    arepaGroup.add(chickenMesh);

    // Capa 2: queso rallado suave sobre el pollo en todo el contorno
    var cheeseGeo = strandGeo(131, 0.85, 5, 3);
    var CHZ_COLS = [0xfffdf6, 0xfbf5e6, 0xf6eedb, 0xffffff, 0xfdf8ec, 0xf9f1df];
    var cheeseInst = [];
    // laterales completos de queso (de la bisagra hacia delante)
    for (i = 0; i < cnt(230); i++) {
      var qsz = rand(-0.52, 1.38);
      var qsw = fillWidth(qsz, rand(0.80, 0.97));
      var qsx = (R() < 0.5 ? -1 : 1) * qsw;
      var ohQ = fillOpenH(qsz);
      var qsy = FILL_FLOOR + rand(ohQ * 0.42, Math.max(ohQ * 0.50, ohQ * 0.94));
      pushStrand(cheeseInst, CHZ_COLS, qsx, qsy, qsz,
        rand(0.16, 0.27), rand(0.020, 0.030), 1.8);
    }
    // frente abundante de queso entre pollo y aguacate
    for (i = 0; i < cnt(190); i++) {
      var qz = 0.72 + Math.pow(R(), 0.7) * 0.74;
      var qw = fillWidth(qz, 0.95);
      var qx = rand(-qw, qw);
      var ohQF = fillOpenH(qz);
      pushStrand(cheeseInst, CHZ_COLS,
        qx, FILL_FLOOR + rand(ohQF * 0.42, ohQF * 0.92), qz,
        rand(0.16, 0.28), rand(0.020, 0.030), 1.85);
    }
    // queso cubriendo también toda la mitad trasera encima de la base de pollo
    for (i = 0; i < cnt(140); i++) {
      var qbz = rand(-1.38, -0.25);
      var qbw = fillWidth(qbz, 0.92);
      var qbx = rand(-qbw, qbw);
      var qby = botSurfaceY(qbx, qbz);
      pushStrand(cheeseInst, CHZ_COLS,
        qbx, qby + rand(0.018, 0.036), qbz,
        rand(0.16, 0.27), rand(0.020, 0.030), 1.85);
    }
    var cheeseMesh = new T.Mesh(mergeInstances(cheeseGeo, cheeseInst), matCheese);
    cheeseMesh.castShadow = false;
    cheeseMesh.receiveShadow = true;
    arepaGroup.add(cheeseMesh);

    /* Capa 3: abanico generoso de 5 rodajas de aguacate sobre el queso */
    var avoGeo = avocadoSliceGeometry();
    var avoSliceMats = [matAvoCap, matAvoSide];
    var avoSpecs = [
      { x: -0.82, z: 1.06, ry: -0.62, rx: 0.92, rz: 0.18, s: 0.76 },
      { x: -0.44, z: 1.28, ry: -0.32, rx: 0.95, rz: 0.09, s: 0.84 },
      { x: 0.00,  z: 1.38, ry:  0.00, rx: 0.97, rz: 0.00, s: 0.88 },
      { x: 0.44,  z: 1.28, ry:  0.32, rx: 0.95, rz: -0.09, s: 0.84 },
      { x: 0.82,  z: 1.06, ry:  0.62, rx: 0.92, rz: -0.18, s: 0.76 }
    ];
    var avocados = [];
    for (i = 0; i < avoSpecs.length; i++) {
      var sp = avoSpecs[i];
      var aceil = fillCeil(sp.z);
      var ay = Math.min(aceil - 0.15, fillTopY(sp.x, sp.z) + 0.05);
      var av = new T.Mesh(avoGeo, avoSliceMats);
      av.position.set(sp.x, ay, sp.z);
      av.rotation.set(sp.rx, sp.ry, sp.rz);
      av.scale.setScalar(sp.s);
      av.castShadow = false;
      av.receiveShadow = true;
      arepaGroup.add(av);
      avocados.push({
        m: av, x: sp.x, y: ay, z: sp.z, rx: sp.rx, ry: sp.ry, rz: sp.rz, s: sp.s
      });
    }

    /* el plato queda limpio: sin migas ni trozos */

    /* ---------- vapor 3D hiperrealista (1 draw call, shader GLSL) ---------- */

    var smokeGroup = new T.Group();
    scene.add(smokeGroup);
    var puffCount = mobile ? 6 : 11;
    var smokeMat = (function () {
      return new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: T.DoubleSide,
        blending: T.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uAmount: { value: 0 },
          uColorWarm: { value: new T.Color(0xfff5e6) },
          uColorCool: { value: new T.Color(0xd9cdc2) }
        },
        vertexShader: [
          'attribute vec3 aOrigin;',
          'attribute vec4 aParams;', // x: phase, y: life, z: rise, w: width
          'attribute vec4 aMotion;', // x: driftX, y: driftZ, z: seed, w: opacity
          'uniform float uTime;',
          'varying vec2 vUv;',
          'varying float vAge;',
          'varying float vSeed;',
          'varying float vAlpha;',
          'void main() {',
          '  vUv = uv;',
          '  float age = fract((uTime + aParams.x) / aParams.y);',
          '  vAge = age;',
          '  vSeed = aMotion.z;',
          '  float ease = 1.0 - pow(1.0 - age, 1.55);',
          '  // desplazamiento suave ascendente + rizo 3D',
          '  float sway = sin(age * 5.2 + aMotion.z * 6.2831) * (0.09 + 0.22 * age);',
          '  float swirl = cos(age * 3.8 + aMotion.z * 4.17) * (0.05 + 0.16 * age);',
          '  vec3 center = (modelMatrix * vec4(aOrigin, 1.0)).xyz;',
          '  center.x += aMotion.x * age + sway;',
          '  center.z += aMotion.y * age + swirl;',
          '  center.y += ease * aParams.z;',
          '  // billboard orientado a cámara pero manteniendo flotabilidad vertical',
          '  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);',
          '  vec3 camUp = normalize(mix(vec3(0.0, 1.0, 0.0), vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), 0.35));',
          '  float sizeX = aParams.w * (0.42 + 1.38 * pow(age, 0.72));',
          '  float sizeY = sizeX * (1.28 + 0.32 * age);',
          '  vec3 worldPos = center + camRight * (position.x * sizeX) + camUp * (position.y * sizeY);',
          '  // aparición rápida desde el relleno y disolución suave al subir',
          '  float fin = smoothstep(0.0, 0.16, age);',
          '  float fout = pow(1.0 - age, 1.45);',
          '  vAlpha = aMotion.w * fin * fout;',
          '  gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform float uTime;',
          'uniform float uAmount;',
          'uniform vec3 uColorWarm;',
          'uniform vec3 uColorCool;',
          'varying vec2 vUv;',
          'varying float vAge;',
          'varying float vSeed;',
          'varying float vAlpha;',
          'float hash(vec2 p) {',
          '  p = fract(p * vec2(123.34, 456.21));',
          '  p += dot(p, p + 45.32);',
          '  return fract(p.x * p.y);',
          '}',
          'float noise(vec2 p) {',
          '  vec2 i = floor(p);',
          '  vec2 f = fract(p);',
          '  f = f * f * (3.0 - 2.0 * f);',
          '  float a = hash(i);',
          '  float b = hash(i + vec2(1.0, 0.0));',
          '  float c = hash(i + vec2(0.0, 1.0));',
          '  float d = hash(i + vec2(1.0, 1.0));',
          '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
          '}',
          'float fbm(vec2 p) {',
          '  float v = 0.56 * noise(p);',
          '  v += 0.30 * noise(p * 2.13 + vec2(1.7, -2.3));',
          '  v += 0.14 * noise(p * 4.21 + vec2(-3.1, 1.2));',
          '  return v;',
          '}',
          'void main() {',
          '  vec2 q = vUv - 0.5;',
          '  // leve torsión horizontal para simular aire caliente',
          '  float twist = sin(vUv.y * 4.2 - uTime * 0.9 + vSeed * 6.28) * 0.09 * vUv.y;',
          '  vec2 p = vec2(q.x + twist, q.y) * 2.0;',
          '  // máscara radial muy suave y estrechada abajo',
          '  float dist = length(vec2(p.x * (1.28 - 0.34 * vUv.y), p.y));',
          '  float mask = smoothstep(1.0, 0.16, dist);',
          '  mask *= smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.52, vUv.y);',
          '  if (mask <= 0.002) discard;',
          '  // ruido orgánico subiendo y curvándose',
          '  vec2 nuv = vec2(vUv.x * 2.35 + vSeed * 3.1, vUv.y * 2.6 - uTime * 0.42 - vAge * 1.15);',
          '  float w1 = fbm(nuv);',
          '  float w2 = fbm(nuv * 1.45 + vec2(w1 * 0.9 - 0.35, -uTime * 0.18));',
          '  float wisps = smoothstep(0.28, 0.80, w2);',
          '  float alpha = mask * wisps * vAlpha * uAmount;',
          '  if (alpha <= 0.003) discard;',
          '  // sombreado cálido arriba/centro y sombra suave abajo',
          '  float lightMix = clamp(0.32 + 0.52 * vUv.y + 0.28 * (1.0 - vUv.x) - 0.22 * (1.0 - w2), 0.0, 1.0);',
          '  vec3 col = mix(uColorCool, uColorWarm, lightMix);',
          '  gl_FragColor = vec4(col, alpha);',
          '}'
        ].join('\n')
      });
    })();

    var smokeMesh = (function () {
      var pos = new Float32Array(puffCount * 4 * 3);
      var uvs = new Float32Array(puffCount * 4 * 2);
      var orig = new Float32Array(puffCount * 4 * 3);
      var parm = new Float32Array(puffCount * 4 * 4);
      var mot = new Float32Array(puffCount * 4 * 4);
      var idx = [];
      for (var pi = 0; pi < puffCount; pi++) {
        var isMouth = pi < Math.ceil(puffCount * 0.72);
        var ox, oy, oz;
        if (isMouth) {
          // nacen desde la boca caliente de la arepa (pollo, queso y aguacate)
          ox = rand(-0.78, 0.78);
          oz = rand(0.68, 1.24);
          oy = rand(0.66, 0.92);
        } else {
          // hilos suaves desde la tapa asada
          var ang = rand(0, TAU);
          var rr = rand(0.15, 0.92);
          ox = Math.cos(ang) * rr;
          oz = Math.sin(ang) * rr * 0.85;
          oy = rand(0.92, 1.08);
        }
        var life = rand(3.6, 5.8);
        var phase = (pi / puffCount) * life + rand(-0.3, 0.3);
        var rise = isMouth ? rand(1.9, 2.75) : rand(1.5, 2.35);
        var width = isMouth ? rand(0.88, 1.38) : rand(0.76, 1.18);
        var dX = rand(-0.22, 0.22);
        var dZ = rand(-0.18, 0.24);
        var seed = rand(0, 10);
        var op = isMouth ? rand(0.28, 0.44) : rand(0.18, 0.30);
        var corners = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]];
        var baseV = pi * 4;
        for (var ci = 0; ci < 4; ci++) {
          var v3 = (baseV + ci) * 3;
          var v2 = (baseV + ci) * 2;
          var v4 = (baseV + ci) * 4;
          pos[v3] = corners[ci][0]; pos[v3 + 1] = corners[ci][1]; pos[v3 + 2] = 0;
          uvs[v2] = corners[ci][2]; uvs[v2 + 1] = corners[ci][3];
          orig[v3] = ox; orig[v3 + 1] = oy; orig[v3 + 2] = oz;
          parm[v4] = phase; parm[v4 + 1] = life; parm[v4 + 2] = rise; parm[v4 + 3] = width;
          mot[v4] = dX; mot[v4 + 1] = dZ; mot[v4 + 2] = seed; mot[v4 + 3] = op;
        }
        idx.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.BufferAttribute(uvs, 2));
      g.setAttribute('aOrigin', new T.BufferAttribute(orig, 3));
      g.setAttribute('aParams', new T.BufferAttribute(parm, 4));
      g.setAttribute('aMotion', new T.BufferAttribute(mot, 4));
      g.setIndex(idx);
      var m = new T.Mesh(g, smokeMat);
      m.frustumCulled = false;
      m.renderOrder = 5;
      return m;
    })();
    smokeGroup.add(smokeMesh);

    /* ---------- animación / estado ---------- */

    var state = {
      running: false,
      open: false,
      raf: 0,
      last: 0,
      time: 0,
      spin: reduced ? 0 : 0.28,
      smokeAmt: 0,
      idleTween: null,
      kickTl: null,
      introTl: null
    };

    function resize() {
      var w = canvas.clientWidth || canvas.parentNode.clientWidth;
      var h = canvas.clientHeight || canvas.parentNode.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(mobile ? 1 : 1.15, window.devicePixelRatio || 1));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      var compact = window.innerWidth <= 860;
      var vF = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      var dist = compact
        ? Math.max(1.95 / vF, 2.58 / (vF * camera.aspect))
        : Math.max(2.85 / vF, 2.78 / (vF * camera.aspect));
      camera.position.set(0, compact ? 2.42 : 2.95, dist);
      camera.lookAt(0, compact ? 0.56 : 0.66, 0);
      camera.updateProjectionMatrix();
    }

    function killIdle() {
      if (state.idleTween) { state.idleTween.kill(); state.idleTween = null; }
    }
    function startIdle() {
      killIdle();
      if (reduced) return;
      state.idleTween = gsap.to(arepaGroup.position, { y: 0.03, duration: 1.6, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    }

    function resetScene() {
      killIdle();
      if (state.kickTl) { state.kickTl.kill(); state.kickTl = null; }
      if (state.introTl) { state.introTl.kill(); state.introTl = null; }
      state.smokeAmt = 0;
      root.rotation.set(0.07, -0.5, 0);
      arepaGroup.position.set(0, 0, 0);
      arepaGroup.scale.set(1, 1, 1);
      plateGroup.scale.set(0.001, 0.001, 0.001);
      groundShadow.material.opacity = 0;
      innerShadow.material.opacity = 0;

      bottomBun.position.set(0, BOT_Y + 3.2, 0);
      bottomBun.rotation.set(0.35, 0.6, 0.25);
      bottomBun.scale.set(1, 1, 1);

      topBun.visible = false;
      topBun.position.set(TOP_POS.x, TOP_Y + 6.4, TOP_POS.z);
      topBun.rotation.set(0.3, -0.5, -0.4);
      topBun.scale.set(1, 1, 1);

      chickenLayer.position.set(0, 0, 0);
      chickenLayer.scale.set(0.001, 0.001, 0.001);

      cheeseLayer.position.set(0, 0, 0);
      cheeseLayer.scale.set(0.001, 0.001, 0.001);

      chickenMesh.position.set(0, 1.1, 0);
      chickenMesh.scale.set(0.001, 0.001, 0.001);
      cheeseMesh.position.set(0, 1.0, 0);
      cheeseMesh.scale.set(0.001, 0.001, 0.001);

      avocados.forEach(function (o) {
        o.m.position.set(o.x, o.y + rand(1.3, 1.9), o.z);
        o.m.rotation.set(o.rx + rand(-0.6, 0.6), o.ry + rand(-0.8, 0.8), o.rz + rand(-0.5, 0.5));
        o.m.scale.setScalar(0.001);
      });
    }

    function finalState() {
      state.smokeAmt = 1;
      root.rotation.set(0.07, -0.5, 0);
      arepaGroup.position.set(0, 0, 0);
      arepaGroup.scale.set(1, 1, 1);
      plateGroup.scale.set(1, 1, 1);
      groundShadow.material.opacity = 0.55;
      innerShadow.material.opacity = 0.72;
      bottomBun.position.set(0, BOT_Y, 0);
      bottomBun.rotation.set(0, 0, 0);
      bottomBun.scale.set(1, 1, 1);
      topBun.visible = true;
      topBun.position.set(TOP_POS.x, TOP_POS.y, TOP_POS.z);
      topBun.rotation.set(TOP_ROT.x, TOP_ROT.y, TOP_ROT.z);
      topBun.scale.set(1, 1, 1);
      chickenLayer.position.set(0, 0, 0);
      chickenLayer.scale.set(1, 1, 1);
      cheeseLayer.position.set(0, 0, 0);
      cheeseLayer.scale.set(1, 1, 1);
      chickenMesh.position.set(0, 0, 0);
      chickenMesh.scale.set(1, 1, 1);
      cheeseMesh.position.set(0, 0, 0);
      cheeseMesh.scale.set(1, 1, 1);
      avocados.forEach(function (o) {
        o.m.position.set(o.x, o.y, o.z);
        o.m.rotation.set(o.rx, o.ry, o.rz);
        o.m.scale.setScalar(o.s);
      });
    }

    function buildIntro() {
      resetScene();
      var tl = gsap.timeline();
      if (reduced) {
        finalState();
        tl.add(function () { startIdle(); }, 0.05);
        return tl;
      }
      var LAND = 2.42;
      // plato y sombras
      tl.to(groundShadow.material, { opacity: 0.55, duration: 0.5, ease: 'power2.out' }, 0)
        .to(plateGroup.scale, { x: 1, y: 1, z: 1, duration: 0.72, ease: 'back.out(1.7)' }, 0.04)
        .to(innerShadow.material, { opacity: 0.72, duration: 0.4 }, 0.5);

      // pan de abajo
      tl.to(bottomBun.position, { y: BOT_Y, duration: 0.62, ease: 'bounce.out' }, 0.42)
        .to(bottomBun.rotation, { x: 0, y: 0, z: 0, duration: 0.55, ease: 'power3.out' }, 0.42)
        .to(bottomBun.scale, { x: 1.05, y: 0.86, z: 1.05, duration: 0.09, ease: 'power2.in' }, 0.99)
        .to(bottomBun.scale, { x: 1, y: 1, z: 1, duration: 0.55, ease: 'elastic.out(1,.4)' }, 1.08);

      // Capa 1: pollo mechado (colchón + hebras)
      tl.to(chickenLayer.scale, { x: 1, y: 1, z: 1, duration: 0.42, ease: 'back.out(1.8)' }, 1.22)
        .to(chickenMesh.position, { y: 0, duration: 0.46, ease: 'bounce.out' }, 1.28)
        .to(chickenMesh.scale, { x: 1, y: 1, z: 1, duration: 0.38, ease: 'back.out(1.7)' }, 1.28);

      // Capa 2: queso rallado (cama + hebras)
      tl.to(cheeseLayer.scale, { x: 1, y: 1, z: 1, duration: 0.40, ease: 'back.out(1.8)' }, 1.42)
        .to(cheeseMesh.position, { y: 0, duration: 0.44, ease: 'bounce.out' }, 1.46)
        .to(cheeseMesh.scale, { x: 1, y: 1, z: 1, duration: 0.36, ease: 'back.out(1.8)' }, 1.46);

      // Capa 3: aguacate en rodajas (abanico)
      avocados.forEach(function (o, idx) {
        var t0 = 1.60 + idx * 0.032;
        tl.to(o.m.position, { x: o.x, y: o.y, z: o.z, duration: 0.44, ease: 'bounce.out' }, t0)
          .to(o.m.rotation, { x: o.rx, y: o.ry, z: o.rz, duration: 0.44, ease: 'power3.out' }, t0)
          .to(o.m.scale, { x: o.s, y: o.s, z: o.s, duration: 0.36, ease: 'back.out(2)' }, t0);
      });

      // pan de arriba: oculto y muy arriba hasta que todos los alimentos están colocados
      tl.set(topBun, { visible: true }, 2.12)
        .to(topBun.position, { x: TOP_POS.x, y: TOP_Y, z: TOP_POS.z, duration: 0.30, ease: 'power2.in' }, 2.12)
        .to(topBun.rotation, { x: TOP_ROT.x, y: TOP_ROT.y, z: TOP_ROT.z, duration: 0.30, ease: 'power2.out' }, 2.12)
        .to(topBun.position, { y: TOP_Y + 0.1, duration: 0.1, ease: 'power1.out' }, LAND)
        .to(topBun.position, { y: TOP_Y, duration: 0.26, ease: 'bounce.out' }, LAND + 0.1);

      // aplastado y rebote de toda la arepa
      tl.to(arepaGroup.scale, { x: 1.04, y: 0.89, z: 1.04, duration: 0.1, ease: 'power2.out' }, LAND)
        .to(arepaGroup.scale, { x: 1, y: 1, z: 1, duration: 0.95, ease: 'elastic.out(1,.32)' }, LAND + 0.1);

      // vapor: aparece cuando la arepa ya está montada
      tl.to(state, { smokeAmt: 1, duration: 1.25, ease: 'power2.out' }, LAND - 0.1);

      tl.add(function () { startIdle(); }, LAND + 0.55);
      return tl;
    }

    function frame(now) {
      if (!state.running) return;
      state.raf = requestAnimationFrame(frame);
      var elapsed = now - state.last;
      if (elapsed < 33) return;
      state.last = now;
      if (document.hidden) return;
      var dt = elapsed / 1000;
      if (!isFinite(dt) || dt <= 0) dt = 0.016;
      dt = Math.min(dt, 0.05);
      root.rotation.y += state.spin * dt;
      smokeGroup.rotation.y = root.rotation.y;
      if (!reduced) state.time += dt;
      smokeMat.uniforms.uTime.value = state.time;
      smokeMat.uniforms.uAmount.value = state.smokeAmt;
      renderer.render(scene, camera);
    }

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { resize(); });
      ro.observe(canvas);
    }
    window.addEventListener('resize', resize);

    var api = {
      open: function () {
        state.open = true;
        resize();
        if (!state.running) {
          state.running = true;
          state.last = performance.now();
          state.raf = requestAnimationFrame(frame);
        }
      },
      close: function () {
        state.open = false;
        state.running = false;
        cancelAnimationFrame(state.raf);
        killIdle();
        if (state.kickTl) { state.kickTl.kill(); state.kickTl = null; }
        if (state.introTl) { state.introTl.kill(); state.introTl = null; }
      },
      intro: function () {
        var tl = buildIntro();
        state.introTl = tl;
        return tl;
      },
      kick: function () {
        killIdle();
        if (state.kickTl) state.kickTl.kill();
        if (reduced) return;
        var tl = gsap.timeline();
        tl.to(arepaGroup.position, { y: 0.5, duration: 0.2, ease: 'power2.out' })
          .to(arepaGroup.position, { y: 0, duration: 0.4, ease: 'bounce.out' })
          .to(arepaGroup.scale, { x: 1.06, y: 0.87, z: 1.06, duration: 0.1, ease: 'power2.out' }, 0.58)
          .to(arepaGroup.scale, { x: 1, y: 1, z: 1, duration: 0.8, ease: 'elastic.out(1,.35)' }, 0.68)
          .add(function () { if (state.open) startIdle(); }, 1.05);
        state.kickTl = tl;
      },
      resize: resize
    };

    resize();
    finalState();
    groundShadow.material.opacity = 0;
    innerShadow.material.opacity = 0;
    return api;
  };
})();
