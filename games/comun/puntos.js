/*
 * The Cube Games · puntos (versión BETA, provisional)
 * ----------------------------------------------------
 * Los puntos se guardan solo en este dispositivo (localStorage). Todavía NO se pueden canjear:
 * más adelante se pasarán a Supabase con una cuenta por cliente y premios reales.
 *
 * Uso desde cualquier juego:
 *   CubePuntos.add('ajedrez', 'victoria')        → { sumados, total, tope }
 *   CubePuntos.add('ajedrez', 'derrota')         → resta 5 (sumados = -5; el total nunca baja de 0)
 *   CubePuntos.add('carrera', 'partida', 2300)   → convierte la puntuación del juego en puntos
 *   CubePuntos.total()                           → puntos acumulados
 *   CubePuntos.hoy('carrera')                    → puntos ganados hoy en ese juego
 *   CubePuntos.historial()                       → últimas 50 entradas { t, juego, tipo, puntos }
 *   CubePuntos.onChange(fn)                      → avisa cuando cambian (también desde otra pestaña)
 *   CubePuntos.REGLAS                            → tabla de puntos, para mostrarla en la portada
 *
 * Topes diarios por juego para que no se puedan "farmear" puntos.
 */
(function () {
  'use strict';
  const KEY = 'cube_games_puntos_v1';

  const REGLAS = {
    ajedrez: {
      nombre: 'Ajedrez contra Quim',
      tipos: {
        victoria: { puntos: 5000, texto: 'Ganar a Quim' },
        // perder (o abandonar) quita puntos; las tablas no dan ni quitan
        derrota: { puntos: -5, texto: 'Perder o abandonar' },
      },
      topeDiario: 6000,
    },
    carrera: {
      nombre: 'Carrera de arepas',
      tipos: {
        // 1 punto por cada 100 de puntuación en el juego
        partida: { puntos: (score) => Math.max(0, Math.floor((Number(score) || 0) / 100)), texto: '1 punto por cada 100 metros' },
      },
      topeDiario: 300,
    },
    catatumbo: {
      nombre: 'Catatumbo',
      tipos: {
        partida: { puntos: (entregas) => Math.max(0, Math.floor(Number(entregas) || 0)), texto: '1 punto por cada arepa entregada' },
      },
      topeDiario: 300,
    },
  };

  const hoyISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  function leer() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && typeof v.total === 'number' && Array.isArray(v.historial)) return v;
    } catch (e) { /* datos dañados: se empieza de cero */ }
    return { total: 0, historial: [], dias: {} };
  }
  function guardar(v) {
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* sin espacio o modo privado */ }
  }

  const oyentes = new Set();
  const avisar = () => { const t = leer().total; oyentes.forEach((fn) => { try { fn(t); } catch (e) { /* nada */ } }); };
  addEventListener('storage', (e) => { if (e.key === KEY) avisar(); });

  const api = {
    REGLAS,
    total: () => leer().total,
    historial: () => leer().historial.slice(),
    hoy(juego) {
      const v = leer();
      return ((v.dias || {})[hoyISO()] || {})[juego] || 0;
    },
    add(juego, tipo, valor) {
      const regla = REGLAS[juego] && REGLAS[juego].tipos[tipo];
      if (!regla) return { sumados: 0, total: api.total(), tope: false };
      const base = typeof regla.puntos === 'function' ? regla.puntos(valor) : regla.puntos;
      const v = leer();
      if (base < 0) {
        // penalización: no cuenta para el tope diario y el total no baja de 0
        const quitados = Math.min(v.total, Math.round(-base));
        if (quitados > 0) {
          v.total -= quitados;
          v.historial.unshift({ t: Date.now(), juego, tipo, puntos: -quitados });
          v.historial = v.historial.slice(0, 50);
          guardar(v);
          avisar();
        }
        return { sumados: -quitados, total: v.total, tope: false };
      }
      const dia = hoyISO();
      v.dias = v.dias || {};
      // solo se guardan los últimos 14 días de topes
      Object.keys(v.dias).sort().slice(0, -14).forEach((k) => delete v.dias[k]);
      v.dias[dia] = v.dias[dia] || {};
      const yaHoy = v.dias[dia][juego] || 0;
      const libre = Math.max(0, REGLAS[juego].topeDiario - yaHoy);
      const sumados = Math.max(0, Math.min(Math.round(base), libre));
      if (sumados > 0) {
        v.total += sumados;
        v.dias[dia][juego] = yaHoy + sumados;
        v.historial.unshift({ t: Date.now(), juego, tipo, puntos: sumados });
        v.historial = v.historial.slice(0, 50);
        guardar(v);
        avisar();
      }
      return { sumados, total: v.total, tope: sumados < base };
    },
    onChange(fn) { oyentes.add(fn); return () => oyentes.delete(fn); },
  };

  window.CubePuntos = api;
})();
