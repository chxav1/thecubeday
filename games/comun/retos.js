/*
 * The Cube Games · retos
 * Un encargo corto a la vez mientras se juega ("Pisa 3 bichos 1/3"). Al cumplirlo da premio y sale otro un poco más difícil.
 *   const r = CubeRetos.crear({ el, lista: [{ id, n: (nivel) => 3 + nivel, t: (n) => `Pisa ${n} bichos`, max: false }], premia(nivel) {} });
 *   r.empieza() · r.suma('pisa', 1) · r.llega('racha', 12) (para los de alcanzar un valor) · r.para()
 */
(function () {
  'use strict';
  function crear(op) {
    const el = op.el, txt = document.createElement('span'), num = document.createElement('b'), bar = document.createElement('i');
    el.append(txt, num, bar);
    let reto = null, meta = 0, va = 0, nivel = 0, activo = false, usados = [], espera = 0;
    function pinta() { num.textContent = `${Math.min(va, meta)}/${meta}`; bar.style.transform = `scaleX(${Math.min(1, va / meta).toFixed(3)})`; }
    function saca() {
      if (!activo) return;
      let libres = op.lista.filter((r) => (r.desde || 0) <= nivel && !usados.includes(r.id));
      if (!libres.length) { usados = [reto.id]; libres = op.lista.filter((r) => (r.desde || 0) <= nivel && r.id !== reto.id); }
      reto = libres[Math.floor(Math.random() * libres.length)]; usados.push(reto.id);
      meta = reto.n(nivel); va = 0; txt.textContent = reto.t(meta); pinta();
      el.classList.remove('hecho', 'entra'); void el.offsetWidth; el.classList.add('entra'); el.hidden = false;
    }
    function pon(v) {
      if (!activo || !reto || v <= va) return;
      va = v; pinta();
      if (va < meta) return;
      const id = reto.id; reto = { id }; nivel++; el.classList.add('hecho'); op.premia(nivel);
      clearTimeout(espera); espera = setTimeout(saca, 1400);
    }
    return {
      empieza() { activo = true; nivel = 0; usados = []; clearTimeout(espera); saca(); },
      para() { activo = false; clearTimeout(espera); el.hidden = true; },
      suma(id, n) { if (reto && reto.n && reto.id === id && !reto.max) pon(va + (n || 1)); },
      llega(id, v) { if (reto && reto.n && reto.id === id && reto.max) pon(v); },
      get actual() { return reto && reto.n ? { id: reto.id, va, meta } : null; },
    };
  }
  window.CubeRetos = { crear };
})();
