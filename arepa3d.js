/* Vista previa 3D de "Crea tu propia arepa" (three.js r149, se carga solo al abrir el creador).
   Cada ingrediente tiene su forma: hebras de carne, queso rallado, medias lunas de aguacate, huevo frito,
   tiras de bacon, caraotas, rodajas de tomate, lechuga, salsas en chorrito…
   API: Arepa3D.mount(contenedor) → promesa (true si hay 3D); Arepa3D.set([{ n: 'Nombre', c: '#color' }, …]). */
(() => {
  'use strict';
  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let THREE, renderer, scene, camera, root, stack, lid, host;
  let layers = []; // { key, group, y, h, born }
  let lidY = 0.5, lidTarget = 0.5, camDist = 7.2, camTarget = 7.2, lookY = 0.4, lookTarget = 0.4;
  let rotY = 0.7, rotX = 0.38, velY = 0.003, dragging = false, lastX = 0, lastY = 0;

  const loadThree = () => new Promise((res, rej) => {
    if (window.THREE) return res(window.THREE);
    const s = document.createElement('script');
    s.src = THREE_URL;
    s.onload = () => res(window.THREE);
    s.onerror = rej;
    document.head.appendChild(s);
  });
  const rnd = (a, b) => a + Math.random() * (b - a);
  const inDisk = (r) => { const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r; return [Math.cos(a) * d, Math.sin(a) * d]; };
  const mat = (color, rough = 0.75, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });

  // Textura de masa de maíz tostada (canvas)
  function cornTexture(base, toast) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,240,200' : '120,70,20'},${rnd(0.03, 0.12)})`; g.fillRect(rnd(0, 256), rnd(0, 256), rnd(1, 3), rnd(1, 3)); }
    for (let i = 0; i < 26; i++) {
      const x = rnd(20, 236), y = rnd(20, 236), r = rnd(6, 18);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, toast); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  // Disco de arepa con canto redondeado
  function puck(radius, thick, base, toast) {
    const pts = [];
    const r = thick / 2;
    pts.push(new THREE.Vector2(0, -r));
    for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; pts.push(new THREE.Vector2(radius - r + Math.cos(a) * r * 1.05, Math.sin(a) * r)); }
    pts.push(new THREE.Vector2(0, r));
    const geo = new THREE.LatheGeometry(pts, 72);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: cornTexture(base, toast), roughness: 0.9 }));
    return m;
  }
  // Sombra de contacto suave
  function contactShadow() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  // Muchas piezas iguales (rápido): InstancedMesh
  function bits(geo, material, count, place) {
    const im = new THREE.InstancedMesh(geo, material, count);
    const d = new THREE.Object3D();
    for (let i = 0; i < count; i++) { place(d, i); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }
    return im;
  }

  // ---------- formas de cada ingrediente (devuelven { group, h } con la altura que ocupan)
  const R = 1.32; // radio útil del relleno
  function shredded(color, n = 140) {
    const g = new THREE.Group();
    const col = new THREE.Color(color);
    const m = mat(col, 0.85);
    const m2 = mat(col.clone().multiplyScalar(0.8), 0.9);
    const geo = new THREE.CapsuleGeometry(0.035, 0.32, 2, 5);
    [m, m2].forEach((mm, k) => g.add(bits(geo, mm, n / 2, (d) => {
      const [x, z] = inDisk(R);
      d.position.set(x, rnd(0.02, 0.18) * (1 - Math.hypot(x, z) / (R * 1.6)), z);
      d.rotation.set(Math.PI / 2 + rnd(-0.4, 0.4), rnd(0, Math.PI), rnd(-0.6, 0.6));
      d.scale.setScalar(rnd(0.7, 1.2));
    })));
    return { group: g, h: 0.2 };
  }
  function grated(color, n = 220) {
    const g = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.03, 0.02, 0.22);
    g.add(bits(geo, mat(color, 0.6), n, (d) => {
      const [x, z] = inDisk(R * 0.98);
      d.position.set(x, rnd(0, 0.07), z);
      d.rotation.set(rnd(-0.3, 0.3), rnd(0, Math.PI), rnd(-0.3, 0.3));
    }));
    return { group: g, h: 0.07 };
  }
  function sliceDisc(color, inner, n, r0, thick = 0.05) {
    const g = new THREE.Group();
    const geo = new THREE.CylinderGeometry(r0, r0, thick, 28);
    const ring = new THREE.TorusGeometry(r0 * 0.92, r0 * 0.1, 6, 28);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.2, 0.2), d = n === 1 ? 0 : rnd(0.55, 0.85) * R;
      const s = new THREE.Mesh(geo, mat(inner, 0.5));
      const rim = new THREE.Mesh(ring, mat(color, 0.5));
      rim.rotation.x = Math.PI / 2;
      s.add(rim);
      s.position.set(Math.cos(a) * d, 0.02 + (i % 2) * 0.03, Math.sin(a) * d);
      s.rotation.set(rnd(-0.12, 0.12), 0, rnd(-0.12, 0.12));
      g.add(s);
    }
    return { group: g, h: thick + 0.04 };
  }
  function avocado() {
    const g = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const geo = new THREE.CylinderGeometry(0.42, 0.42, 0.07, 20, 1, false, 0, Math.PI);
      const m = new THREE.Mesh(geo, [mat('#9ccc65', 0.5), mat('#c5e1a5', 0.45), mat('#c5e1a5', 0.45)]);
      const a = (i / 7) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.82, 0.04, Math.sin(a) * 0.82);
      m.rotation.y = -a;
      g.add(m);
    }
    return { group: g, h: 0.1 };
  }
  function blob(color, h = 0.22) {
    const geo = new THREE.SphereGeometry(1.25, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n = 1 + 0.06 * Math.sin(x * 5) * Math.cos(z * 4);
      pos.setXYZ(i, x * n, y * (h / 1.25) * n, z * n);
    }
    geo.computeVertexNormals();
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, mat(color, 0.55)));
    return { group: g, h };
  }
  function egg() {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, r = 1.05 + 0.12 * Math.sin(a * 3) + 0.06 * Math.sin(a * 7); const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) shape.lineTo(x, y); else shape.moveTo(x, y); }
    const white = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.05, bevelSegments: 3 }), mat('#fffaf0', 0.35));
    white.rotation.x = -Math.PI / 2;
    const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ffb300', 0.25));
    yolk.scale.y = 0.6;
    yolk.position.set(0.15, 0.08, -0.1);
    g.add(white, yolk);
    return { group: g, h: 0.14 };
  }
  function strips(color, n = 4, w = 0.26) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const geo = new THREE.PlaneGeometry(2.3, w, 24, 1);
      const pos = geo.attributes.position;
      for (let j = 0; j < pos.count; j++) pos.setZ(j, Math.sin(pos.getX(j) * 4 + i) * 0.06);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat(color, 0.55, { side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = (i / n) * Math.PI + rnd(-0.2, 0.2);
      m.position.y = 0.05 + i * 0.02;
      g.add(m);
    }
    return { group: g, h: 0.12 };
  }
  function beans(color, n = 90) {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.07, 8, 6);
    g.add(bits(geo, mat(color, 0.3), n, (d) => { const [x, z] = inDisk(R * 0.95); d.position.set(x, rnd(0.04, 0.1), z); d.scale.set(1, 0.7, 1.35); d.rotation.y = rnd(0, 3); }));
    return { group: g, h: 0.12 };
  }
  function lettuce(color) {
    const geo = new THREE.CircleGeometry(1.45, 96, 0, Math.PI * 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), r = Math.hypot(x, y); pos.setZ(i, r > 1 ? Math.sin(Math.atan2(y, x) * 14) * 0.09 * (r - 1) * 2 : 0); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat(color, 0.6, { side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.03;
    const g = new THREE.Group();
    g.add(m);
    return { group: g, h: 0.07 };
  }
  function curls(color, n = 26, r0 = 0.12) {
    const g = new THREE.Group();
    const geo = new THREE.TorusGeometry(r0, 0.025, 5, 12, Math.PI * 1.4);
    g.add(bits(geo, mat(color, 0.5), n, (d) => { const [x, z] = inDisk(R * 0.95); d.position.set(x, rnd(0.03, 0.08), z); d.rotation.set(Math.PI / 2 + rnd(-0.4, 0.4), rnd(0, 6), rnd(0, 6)); }));
    return { group: g, h: 0.1 };
  }
  function crumbs(color, n = 120) {
    const g = new THREE.Group();
    const geo = new THREE.DodecahedronGeometry(0.05, 0);
    g.add(bits(geo, mat(color, 0.7), n, (d) => { const [x, z] = inDisk(R); d.position.set(x, rnd(0.02, 0.08), z); d.rotation.set(rnd(0, 6), rnd(0, 6), 0); d.scale.set(rnd(0.6, 1.4), 0.7, rnd(0.6, 1.4)); }));
    return { group: g, h: 0.08 };
  }
  function mushrooms() {
    const g = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#8d6e63', 0.6));
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 8), mat('#d7c4b0', 0.7));
      stem.position.y = -0.06;
      cap.add(stem);
      const [x, z] = inDisk(R * 0.85);
      cap.position.set(x, 0.12, z);
      cap.rotation.set(rnd(-0.6, 0.6), 0, rnd(-0.6, 0.6));
      g.add(cap);
    }
    return { group: g, h: 0.16 };
  }
  function drizzle(color) {
    const pts = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60; pts.push(new THREE.Vector3((t - 0.5) * 2.4, 0.04, Math.sin(t * Math.PI * 7) * 0.9 * Math.sin(t * Math.PI))); }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.045, 8, false);
    const g = new THREE.Group();
    const m = new THREE.Mesh(tube, mat(color, 0.2, { emissive: new THREE.Color(color).multiplyScalar(0.08) }));
    m.rotation.y = rnd(0, Math.PI);
    g.add(m);
    return { group: g, h: 0.06 };
  }
  function folded(color) {
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const geo = new THREE.PlaneGeometry(0.9, 0.7, 10, 6);
      const pos = geo.attributes.position;
      for (let j = 0; j < pos.count; j++) pos.setZ(j, Math.sin(pos.getX(j) * 4) * 0.08 + Math.cos(pos.getY(j) * 5) * 0.05);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat(color, 0.45, { side: THREE.DoubleSide }));
      const a = (i / 5) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.62, 0.07, Math.sin(a) * 0.62);
      m.rotation.set(-Math.PI / 2 + rnd(-0.2, 0.2), 0, a);
      g.add(m);
    }
    return { group: g, h: 0.14 };
  }

  const SHAPE = {
    'Pollo mechado': () => shredded('#e9c07a'),
    'Carne mechada': () => shredded('#7a3b1e'),
    'Reina pepiada': () => blob('#c5d98a', 0.24),
    'Pollo guisado': () => shredded('#cf6a34'),
    'Atún': () => crumbs('#d9a48a', 160),
    'Salmón ahumado': () => folded('#f4875f'),
    'Jamón dulce': () => folded('#f3a6ad'),
    'Jamón ibérico': () => folded('#b2394d'),
    'Heura (vegana)': () => crumbs('#c98b52', 90),
    'Queso rallado': () => grated('#ffe08a'),
    'Queso blanco': () => crumbs('#fffaf0', 110),
    'Queso amarillo': () => grated('#ffc93c', 240),
    'Queso de cabra': () => sliceDisc('#f5efe2', '#fffdf6', 5, 0.32, 0.08),
    'Mozzarella': () => sliceDisc('#fffdf5', '#ffffff', 5, 0.36, 0.06),
    'Queso vegano': () => grated('#f3e3a6'),
    'Aguacate': () => avocado(),
    'Guacamole': () => blob('#7cb342', 0.2),
    'Plátano frito': () => sliceDisc('#c86b0f', '#f4b400', 6, 0.3, 0.07),
    'Huevo frito': () => egg(),
    'Bacon': () => strips('#c8463a'),
    'Caraotas negras': () => beans('#1f1a1a'),
    'Tomate': () => sliceDisc('#d32f2f', '#ef5350', 6, 0.34, 0.05),
    'Lechuga': () => lettuce('#7cc35a'),
    'Cebolla caramelizada': () => curls('#a0612a'),
    'Cebolla crujiente': () => crumbs('#d9a35b', 140),
    'Setas': () => mushrooms(),
    'Jalapeños': () => curls('#3d8b37', 18, 0.1),
    'Mayonesa de la casa': () => drizzle('#fff3c4'),
    'Salsa brava': () => drizzle('#e8501a'),
    'Mayo de limón': () => drizzle('#f6f0a0'),
    'Salsa picante': () => drizzle('#c62828'),
    'Guasacaca': () => drizzle('#7cb342'),
  };

  function resize() {
    if (!renderer || !host) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const easeOutBack = (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

  function tick(now) {
    requestAnimationFrame(tick);
    if (!host || !host.isConnected || host.clientWidth === 0) return;
    if (!dragging && !reduce) { rotY += velY; velY += (0.003 - velY) * 0.04; }
    root.rotation.y = rotY;
    // la cámara se aleja y sube cuando la arepa crece, para que nunca se corte
    camDist += (camTarget - camDist) * 0.08;
    lookY += (lookTarget - lookY) * 0.08;
    const ang = 0.38 + rotX * 0.4;
    camera.position.set(0, lookY + Math.sin(ang) * camDist, Math.cos(ang) * camDist);
    camera.lookAt(0, lookY, 0);
    layers.forEach((L) => {
      const t = Math.min(1, Math.max(0, (now - L.born) / 700));
      const e = reduce ? 1 : easeOutBack(t);
      L.group.position.y = L.y + (1 - e) * 2.6;
      L.group.visible = t > 0 || reduce;
    });
    lidY += (lidTarget - lidY) * 0.1;
    lid.position.y = lidY;
    renderer.render(scene, camera);
  }

  async function mount(el) {
    host = el;
    if (renderer) { host.appendChild(renderer.domElement); requestAnimationFrame(resize); return true; }
    try {
      THREE = await loadThree();
      const test = document.createElement('canvas');
      if (!(test.getContext('webgl2') || test.getContext('webgl'))) return false;
    } catch (e) { return false; }
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x5a2a12, 0.75));
    const key = new THREE.DirectionalLight(0xfff3e0, 0.95);
    key.position.set(3, 7, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffa860, 0.55);
    rim.position.set(-5, 3, -4);
    scene.add(rim);
    root = new THREE.Group();
    scene.add(root);
    const sh = contactShadow();
    sh.position.y = -0.33;
    root.add(sh);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.05, 0.1, 72), mat('#fbf3e8', 0.35));
    plate.position.y = -0.27;
    root.add(plate);
    const plateRim = new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.06, 10, 72), mat('#f1e3cf', 0.4));
    plateRim.rotation.x = Math.PI / 2;
    plateRim.position.y = -0.21;
    root.add(plateRim);
    const base = puck(1.55, 0.4, '#e3a64c', 'rgba(120,60,15,.55)');
    root.add(base);
    stack = new THREE.Group();
    stack.position.y = 0.2;
    root.add(stack);
    lid = puck(1.55, 0.36, '#e9b259', 'rgba(130,65,15,.6)');
    // tapa inclinada encima, dejando ver el relleno
    lid.rotation.set(0.22, 0, -0.42);
    lid.position.set(0.62, 0, 0.1);
    root.add(lid);
    host.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'pan-y';
    resize();
    new ResizeObserver(resize).observe(host);
    const c = renderer.domElement;
    c.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      rotY += dx * 0.012; velY = dx * 0.002;
      rotX = Math.max(-0.6, Math.min(1, rotX + dy * 0.006));
    });
    const up = () => { dragging = false; };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    layout();
    requestAnimationFrame(tick);
    return true;
  }

  function layout() {
    let y = 0;
    layers.forEach((L) => { L.y = y; y += L.h * 0.85; });
    lidTarget = 0.85 + y;
    camTarget = 8.2 + y * 2.4;
    lookTarget = 0.45 + y * 0.6;
  }

  // Orden de montaje real: lechuga abajo, carnes, quesos, toppings, huevo y salsas arriba
  const ORDER = { 'Lechuga': 0, 'Queso rallado': 2, 'Queso blanco': 2, 'Queso amarillo': 2, 'Queso de cabra': 2, 'Mozzarella': 2, 'Queso vegano': 2, 'Plátano frito': 3, 'Caraotas negras': 3, 'Aguacate': 4, 'Guacamole': 4, 'Tomate': 4, 'Bacon': 4, 'Cebolla caramelizada': 4, 'Cebolla crujiente': 5, 'Setas': 4, 'Jalapeños': 5, 'Huevo frito': 5, 'Mayonesa de la casa': 6, 'Salsa brava': 6, 'Mayo de limón': 6, 'Salsa picante': 6, 'Guasacaca': 6 };
  function set(input) {
    if (!renderer) return;
    const list = input.map((x, i) => [x, i]).sort((a, b) => ((ORDER[a[0].n] ?? 1) - (ORDER[b[0].n] ?? 1)) || a[1] - b[1]).map(([x]) => x);
    const now = performance.now();
    const next = [];
    let fresh = 0;
    list.forEach((ing, i) => {
      const old = layers[i];
      if (old && old.key === ing.n) { next.push(old); return; }
      if (old) stack.remove(old.group);
      const make = SHAPE[ing.n] || (() => grated(ing.c || '#ccc'));
      const { group, h } = make();
      stack.add(group);
      next.push({ key: ing.n, group, h, y: 0, born: now + fresh * 90 });
      fresh++;
    });
    layers.slice(list.length).forEach((L) => stack.remove(L.group));
    layers = next;
    layout();
    velY = 0.03;
  }

  window.Arepa3D = { mount, set };
})();
