/*
 * The Cube Games · puntos y canjes
 * --------------------------------
 * Los puntos de verdad los lleva la base de datos (supabase/juegos.sql). Este móvil solo guarda una clave secreta y una copia
 * para enseñar el total al instante. Si juegos.sql no está instalado, todo sigue funcionando en local y no se puede canjear.
 *
 * Uso desde cualquier juego (hace falta cargar antes /cube-config.js):
 *   CubePuntos.empieza('carrera')                → al empezar cada partida
 *   CubePuntos.add('carrera', 'partida', 2300)   → al acabar: { sumados, total, tope, aviso }
 *   CubePuntos.add('ajedrez', 'victoria' | 'derrota')
 *   CubePuntos.total() / hoy(juego) / historial() / REGLAS / onChange(fn)
 * Tienda (portada):
 *   CubePuntos.estado()                          → { modo, abierto, premios, canjes, ... } (última copia)
 *   CubePuntos.actualiza()                       → vuelve a pedirlo a la base de datos
 *   CubePuntos.canjea(idPremio)                  → { ok, codigo, premio, caduca, total } o { ok: false, motivo }
 *   CubePuntos.enlace() / usaClave(clave)        → pasar los puntos a otro móvil
 */
(function () {
  'use strict';
  const KEY = 'cube_games_puntos_v1';        // puntos de la beta (solo en este móvil)
  const KEY_S = 'cube_games_copia_v2';       // copia de lo que dice la base de datos
  const KEY_J = 'cube_games_jugador_v2';     // clave secreta del jugador
  const KEY_P = 'cube_games_partidas_v2';    // partidas empezadas y sin cobrar { juego: id }
  const KEY_C = 'cube_games_cola_v2';        // finales sin enviar (se quedó sin internet)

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
  const lee = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const pon = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin espacio o modo privado */ } };

  const C = window.CUBE_CONFIG || {};
  const hayBase = !!(C.supabaseUrl && C.supabaseKey);
  // 'servidor' = manda la base de datos · 'local' = beta en este móvil
  let modo = hayBase && lee(KEY_S, null) ? 'servidor' : 'local';
  let conexion = true;

  const LOCAL0 = { total: 0, historial: [], dias: {} };
  function leer() {
    const v = lee(modo === 'servidor' ? KEY_S : KEY, null);
    return v && typeof v.total === 'number' && Array.isArray(v.historial) ? v : JSON.parse(JSON.stringify(LOCAL0));
  }
  const guardar = (v) => pon(modo === 'servidor' ? KEY_S : KEY, v);

  const oyentes = new Set();
  const avisar = () => { const t = leer().total; oyentes.forEach((fn) => { try { fn(t); } catch (e) { /* nada */ } }); };
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === KEY_S) avisar(); });

  // ---------------------------------------------------------------- base de datos
  async function rpc(fn, args) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
    try {
      const r = await fetch(`${C.supabaseUrl.replace(/\/+$/, '')}/rest/v1/rpc/${fn}`, {
        method: 'POST', keepalive: true, signal: ctl.signal,
        headers: { apikey: C.supabaseKey, Authorization: 'Bearer ' + C.supabaseKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(args || {}),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok) { const e = new Error((j && j.message) || 'error ' + r.status); e.status = r.status; e.falta = r.status === 404; throw e; }
      conexion = true;
      return j;
    } finally { clearTimeout(t); }
  }
  let altaEnCurso = null;
  function clave() {
    const k = lee(KEY_J, null);
    if (k) return Promise.resolve(k);
    if (!altaEnCurso) altaEnCurso = rpc('juegos_alta').then((n) => { pon(KEY_J, n); return n; }).finally(() => { altaEnCurso = null; });
    return altaEnCurso;
  }
  function copia(e) {
    const ant = lee(KEY_S, null) || {};
    pon(KEY_S, {
      total: e.puntos, dias: { [hoyISO()]: e.hoy || {} },
      historial: (e.historial || []).map((m) => ({ t: Date.parse(m.creado), juego: m.juego, tipo: m.tipo, puntos: m.puntos })),
      abierto: !!e.abierto, canjes_semana: e.canjes_semana, caduca_dias: e.caduca_dias, premios: e.premios || [], canjes: e.canjes || [], visto: Date.now(), nuevo: ant.nuevo,
    });
  }
  let pidiendo = null;
  function actualiza() {
    if (!hayBase) return Promise.resolve(api.estado());
    if (!pidiendo) {
      pidiendo = vacia().then(() => rpc('juegos_estado', { p_clave: lee(KEY_J, null) })).then((e) => {
        if (!e.jugador && lee(KEY_J, null)) pon(KEY_J, null);   // clave que ya no existe
        modo = 'servidor'; copia(e);
      }).catch((e) => {
        if (e.falta) { modo = 'local'; pon(KEY_S, null); } else conexion = false;
      }).then(() => { pidiendo = null; avisar(); return api.estado(); });
    }
    return pidiendo;
  }

  // ---------------------------------------------------------------- partidas
  const empezando = {};
  function empieza(juego) {
    if (!hayBase || modo !== 'servidor') return;
    const p = lee(KEY_P, {}); delete p[juego]; pon(KEY_P, p);
    empezando[juego] = clave().then((k) => rpc('juegos_empieza', { p_clave: k, p_juego: juego })).then((id) => {
      const q = lee(KEY_P, {}); q[juego] = id; pon(KEY_P, q); return id;
    }).catch(() => { conexion = false; return null; });
  }
  // finales pendientes de enviar: se intentan otra vez al abrir la portada o acabar otra partida
  let vaciando = null;
  function vacia() {
    if (vaciando) return vaciando;
    vaciando = (async () => {
      for (;;) {
        const c = lee(KEY_C, []); if (!c.length) return;
        const f = c[0];
        try { await rpc('juegos_termina', { p_clave: await clave(), p_partida: f.partida, p_tipo: f.tipo, p_valor: f.valor }); }
        catch (e) { if (!e.status || e.status >= 500) return; }   // sin internet: se queda en la cola
        pon(KEY_C, lee(KEY_C, []).filter((x) => x.partida !== f.partida));
      }
    })().finally(() => { vaciando = null; });
    return vaciando;
  }
  function cobra(juego, tipo, valor) {
    const p = lee(KEY_P, {}), id = p[juego];
    const manda = (partida) => {
      if (!partida) return;
      const q = lee(KEY_P, {}); delete q[juego]; pon(KEY_P, q);
      pon(KEY_C, lee(KEY_C, []).concat({ partida, tipo, valor: Math.max(0, Math.floor(Number(valor) || 0)) }).slice(-20));
      actualiza();
    };
    if (id) { manda(id); return true; }
    if (empezando[juego]) { empezando[juego].then(manda); return true; }
    return false;
  }

  const api = {
    REGLAS,
    total: () => leer().total,
    historial: () => leer().historial.slice(),
    hoy(juego) { return ((leer().dias || {})[hoyISO()] || {})[juego] || 0; },
    empieza,
    add(juego, tipo, valor) {
      const regla = REGLAS[juego] && REGLAS[juego].tipos[tipo];
      if (!regla) return { sumados: 0, total: api.total(), tope: false };
      const base = Math.round(typeof regla.puntos === 'function' ? regla.puntos(valor) : regla.puntos);
      const v = leer();
      if (modo === 'servidor' && base !== 0 && !cobra(juego, tipo, valor)) {
        return { sumados: 0, total: v.total, tope: false, aviso: 'Sin conexión al empezar: esta partida no suma puntos.' };
      }
      // el resultado se enseña ya; la base de datos lo confirma enseguida
      let sumados;
      if (base < 0) sumados = -Math.min(v.total, -base) || 0;
      else {
        const dia = hoyISO();
        v.dias = v.dias || {};
        Object.keys(v.dias).sort().slice(0, -14).forEach((k) => delete v.dias[k]);
        v.dias[dia] = v.dias[dia] || {};
        const yaHoy = v.dias[dia][juego] || 0;
        sumados = Math.max(0, Math.min(base, REGLAS[juego].topeDiario - yaHoy));
        v.dias[dia][juego] = yaHoy + sumados;
      }
      if (sumados !== 0) {
        v.total += sumados;
        v.historial = [{ t: Date.now(), juego, tipo, puntos: sumados }].concat(v.historial).slice(0, 50);
        guardar(v);
        avisar();
      }
      return { sumados, total: v.total, tope: base > 0 && sumados < base };
    },
    onChange(fn) { oyentes.add(fn); return () => oyentes.delete(fn); },

    // ---------- tienda ----------
    estado() {
      const v = leer();
      return { modo, conexion, total: v.total, abierto: modo === 'servidor' && !!v.abierto, canjesSemana: v.canjes_semana || 1, caducaDias: v.caduca_dias || 30, premios: v.premios || [], canjes: v.canjes || [], jugador: !!lee(KEY_J, null) };
    },
    actualiza,
    async canjea(id) {
      if (modo !== 'servidor') return { ok: false, motivo: 'cerrado' };
      let r;
      try { await vacia(); r = await rpc('juegos_canjea', { p_clave: await clave(), p_premio: id }); } catch (e) { r = { ok: false, motivo: e.status && e.status < 500 ? 'error' : 'conexion' }; }
      await actualiza();
      return r;
    },
    enlace() { const k = lee(KEY_J, null); return k ? `${location.origin}/games/#mis-puntos=${k}` : ''; },
    async usaClave(k) {
      if (!/^[0-9a-f]{64}$/.test(k || '')) return false;
      let e; try { e = await rpc('juegos_estado', { p_clave: k }); } catch (x) { return false; }
      if (!e.jugador) return false;
      pon(KEY_J, k); pon(KEY_P, null); pon(KEY_C, null); modo = 'servidor'; copia(e); avisar();
      return true;
    },
  };

  window.CubePuntos = api;
  if (hayBase) actualiza();
})();
