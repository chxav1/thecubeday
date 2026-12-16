/* Vista previa 3D de "Crea tu propia arepa" (three.js, se carga solo al abrir el creador).
   API: Arepa3D.mount(contenedor) → promesa con true si hay 3D; Arepa3D.set([{ c: '#color', n: 'nombre' }, ...]). */
(() => {
  'use strict';
  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js';
  let THREE;
  let renderer, scene, camera, root, stack, lid, plate;
  let host;
  let layers = []; // { mesh, y, born }
  let targetLid = 0.55;
  let rotY = 0.6, rotX = 0.42, velY = 0.004, dragging = false, lastX = 0, lastY = 0;
  let raf = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const loadThree = () => new Promise((res, rej) => {
    if (window.THREE) return res(window.THREE);
    const s = document.createElement('script');
    s.src = THREE_URL;
    s.onload = () => res(window.THREE);
    s.onerror = rej;
    document.head.appendChild(s);
  });

  // Disco con borde redondeado (perfil de arepa) girado con LatheGeometry
  function puck(radius, thick, color, topColor) {
    const pts = [];
    const r = thick / 2;
    pts.push(new THREE.Vector2(0, -r));
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI;
      pts.push(new THREE.Vector2(radius - r + Math.cos(a) * r, Math.sin(a) * r));
    }
    pts.push(new THREE.Vector2(0, r));
    const geo = new THREE.LatheGeometry(pts, 64);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });
    const m = new THREE.Mesh(geo, mat);
    // tostado del budare: manchitas
    const spots = new THREE.Group();
    const sm = new THREE.MeshStandardMaterial({ color: topColor, roughness: 1 });
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.11 + Math.random() * 0.06, 10, 6), sm);
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * (radius - 0.45);
      s.position.set(Math.cos(a) * d, r - 0.06, Math.sin(a) * d);
      s.scale.y = 0.25;
      spots.add(s);
    }
    m.add(spots);
    return m;
  }

  // Capa de relleno: disco con borde ondulado y trocitos por encima
  function fillingLayer(color) {
    const geo = new THREE.CylinderGeometry(1.42, 1.48, 0.17, 72, 1);
    const pos = geo.attributes.position;
    const seed = Math.random() * 10;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const rr = Math.hypot(x, z);
      if (rr > 0.2) {
        const k = 1 + 0.07 * Math.sin(a * 7 + seed) + 0.04 * Math.sin(a * 13 + seed * 2);
        pos.setX(i, x * k);
        pos.setZ(i, z * k);
      }
    }
    geo.computeVertexNormals();
    const col = new THREE.Color(color);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 }));
    const bits = new THREE.Group();
    const darker = col.clone().multiplyScalar(0.78);
    const bm = new THREE.MeshStandardMaterial({ color: darker, roughness: 0.8 });
    for (let i = 0; i < 14; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.1), bm);
      const a = Math.random() * Math.PI * 2;
      const d = 0.9 + Math.random() * 0.55;
      b.position.set(Math.cos(a) * d, 0.08, Math.sin(a) * d);
      b.rotation.set(Math.random(), Math.random() * 3, Math.random());
      bits.add(b);
    }
    m.add(bits);
    return m;
  }

  function resize() {
    if (!renderer || !host) return;
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  const easeOutBack = (t) => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (!dragging) { rotY += reduce ? 0 : velY; velY += (0.004 - velY) * 0.03; }
    root.rotation.y = rotY;
    root.rotation.x = rotX * 0.5;
    layers.forEach((L) => {
      const t = Math.min(1, (now - L.born) / 650);
      const e = reduce ? 1 : easeOutBack(t);
      L.mesh.position.y = L.y + (1 - e) * 2.4;
      L.mesh.scale.setScalar(0.85 + 0.15 * Math.min(1, t * 1.6));
    });
    lid.position.y += (targetLid - lid.position.y) * 0.12;
    renderer.render(scene, camera);
  }

  async function mount(el) {
    host = el;
    if (renderer) { host.appendChild(renderer.domElement); resize(); return true; }
    try {
      THREE = await loadThree();
      const test = document.createElement('canvas');
      if (!(test.getContext('webgl2') || test.getContext('webgl'))) return false;
    } catch (e) { return false; }
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 4.2, 7.6);
    camera.lookAt(0, 0.45, 0);
    scene.add(new THREE.HemisphereLight(0xfff1dc, 0x4a2412, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 0.9);
    key.position.set(3, 6, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffb36b, 0.5);
    rim.position.set(-4, 2, -3);
    scene.add(rim);
    root = new THREE.Group();
    scene.add(root);
    plate = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.1, 0.12, 64), new THREE.MeshStandardMaterial({ color: 0xfbeee0, roughness: 0.4 }));
    plate.position.y = -0.3;
    root.add(plate);
    const base = puck(1.55, 0.42, 0xd99a3e, 0x8a4a1c);
    base.position.y = 0;
    root.add(base);
    stack = new THREE.Group();
    root.add(stack);
    lid = puck(1.55, 0.36, 0xe0a24e, 0x8a4a1c);
    lid.rotation.z = -0.22;
    lid.rotation.x = 0.08;
    lid.position.set(0.18, 0.55, 0);
    root.add(lid);
    host.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'pan-y';
    resize();
    addEventListener('resize', resize);
    const c = renderer.domElement;
    c.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      rotY += dx * 0.01; velY = dx * 0.002;
      rotX = Math.max(-0.2, Math.min(1.1, rotX + dy * 0.006));
    });
    const up = () => { dragging = false; };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    raf = requestAnimationFrame(tick);
    return true;
  }

  function set(list) {
    if (!renderer) return;
    // conservar las capas que ya existen en el mismo orden; crear las nuevas
    const now = performance.now();
    const keep = [];
    list.forEach((ing, i) => {
      const old = layers[i];
      if (old && old.c === ing.c) { keep.push(old); return; }
      if (old) stack.remove(old.mesh);
      const mesh = fillingLayer(ing.c);
      stack.add(mesh);
      keep.push({ mesh, c: ing.c, y: 0.28 + i * 0.16, born: now + (i - (layers.length || 0)) * 70 });
    });
    layers.slice(list.length).forEach((L) => stack.remove(L.mesh));
    layers = keep.map((L, i) => Object.assign(L, { y: 0.28 + i * 0.16 }));
    targetLid = 0.55 + Math.min(list.length, 12) * 0.16;
    velY = 0.03; // pequeño giro al cambiar
  }

  window.Arepa3D = { mount, set };
})();
