/*
 * Panel de Quim · capa de datos.
 * Dos implementaciones con la misma interfaz:
 *   PanelData.supabase(client, config, { emp })  base de datos real (supabase/schema.sql)
 *   PanelData.demo({ emp })                     datos de mentira en memoria (sin claves todavía o con ?demo=1)
 *
 * Modo equipo (emp: true, panel /emp): entra con CUBE_CONFIG.empEmail y comprueba que la cuenta es del equipo
 * (tabla staff, o admins). Los empleados no pueden leer la tabla tiradas: buscarCodigo, canjear y descanjear
 * usan las funciones buscar_codigo y canjear_codigo de supabase/empleados.sql.
 *
 * Interfaz (todas devuelven promesas salvo onTirada):
 *   mode                         'supabase' | 'demo'
 *   hasSession()                 true si ya hay sesión de administrador guardada
 *   signIn(password)             entra con el email de CUBE_CONFIG.adminEmail
 *   signOut()
 *   onAuthLost(cb)               avisa si la sesión caduca o se cierra
 *   getRuleta()                  { activa, dias, premios[], mensaje_pausa, updated_at }
 *   saveRuleta(r)                guarda la fila id=1 y la devuelve
 *   listTiradas({ desde, limit })   tiradas desde una fecha (más recientes primero)
 *   listGanadoras({ limit })     tiradas con premio (gana = true)
 *   buscarCodigo(codigo)         fila de la tirada o null
 *   canjear(codigo)              { estado: 'ok' | 'ya' | 'no', row }
 *   descanjear(codigo)           deshace un canje
 *   deleteTirada(id)             borra una tirada (y su código) de la base de datos
 *   deleteTiradas(ids)           borra varias de golpe
 *   onTirada(cb, onStatus)       tiempo real: cb({ type: 'INSERT' | 'UPDATE', row }); devuelve función para parar
 *   listPosts()
 *   savePost(post)               inserta o actualiza; devuelve la fila guardada
 *   deletePost(post)
 *   uploadImage(blob, path, onProgress, bucket = 'blog')   sube la foto ('blog' o 'carta') y devuelve la URL pública
 *   generarCodigo(premio)        crea a mano un código CUBE-XXXXX válido para un premio de la ruleta (tiradas.manual = true)
 *
 * Carta (supabase/carta.sql):
 *   getCarta()                   { grupos, platos, textos: [{ es, tr }] }
 *   cargaCartaInicial()          mete los platos de cartas/menu.js en una base vacía
 *   savePlato(p, nuevo)          inserta o cambia solo los campos que traiga; devuelve la fila
 *   deletePlato(k) · saveGrupoCarta(g, nuevo) · deleteGrupoCarta(id) · saveCartaTextos([{ es, tr }])
 *   ordenaCarta('platos' | 'grupos', claves)   guarda el orden de esa lista
 *
 * Reservas (supabase/reservas.sql):
 *   listReservas({ fecha, desde, hasta, local })   reservas de un día (o de un rango), ordenadas por fecha y hora
 *   saveReserva(r)               inserta (con código R-XXXXX, reintenta si se repite) o actualiza; devuelve la fila
 *   setEstado(id, estado)        'confirmada' (reservada) | 'sentada' (ha llegado) | 'cancelada' | 'no_vino'; devuelve la fila
 *   deleteReserva(id)            la borra del todo (no se puede deshacer)
 *   onReserva(cb)                tiempo real: cb({ type: 'INSERT' | 'UPDATE' | 'DELETE', row }) (en DELETE, row solo trae id); devuelve función para parar
 *   getReservasConfig()          [{ local, activa, aforo_franja, max_personas, cerrados[], cerrados_semana[] (0 = domingo), aviso }]
 *   saveReservasConfig(c)        guarda la fila de un local y la devuelve
 */
(function () {
  'use strict';

  const SEED_PREMIOS = [
    { t: 'Tequeños gratis', emoji: '🧀', win: 1, c: '#ff9500', f: '#191a1c', w: 8 },
    { t: 'Sin premio', emoji: '', win: 0, c: '#191a1c', f: '#e5c6a5', w: 27 },
    { t: 'Papelón con limón', emoji: '🍋', win: 1, c: '#fbeee0', f: '#603b2a', w: 12 },
    { t: '10% de descuento', emoji: '💸', win: 1, c: '#603b2a', f: '#fbeee0', w: 10 },
    { t: 'Sin premio', emoji: '', win: 0, c: '#191a1c', f: '#e5c6a5', w: 27 },
    { t: 'Postre gratis', emoji: '🍰', win: 1, c: '#e5c6a5', f: '#191a1c', w: 6 },
    { t: 'Maracuyito', emoji: '🍹', win: 1, c: '#e21b1b', f: '#fbeee0', w: 6 },
    { t: 'Casi…', emoji: '⭐', win: 0, c: '#3e1f1f', f: '#ff9500', w: 4 }
  ];

  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* Errores comprensibles para Quim. err.auth = true si hay que volver a entrar. */
  function friendly(e) {
    if (e && e.friendly) return e;
    const raw = (e && (e.message || e.error_description || e.msg)) || String(e || '');
    const code = e && (e.code || e.status || e.statusCode);
    const out = new Error(raw);
    out.cause = e;
    if ((code === '42P01' || code === 'PGRST205' || code === 'PGRST202') && /juegos_/i.test(raw)) {
      out.friendly = 'Falta preparar la base de datos de los juegos (supabase/juegos.sql). Avisa a quien lleva la web.';
    } else if ((code === '42P01' || code === 'PGRST205' || code === 'PGRST202') && /carta_/i.test(raw)) {
      out.friendly = 'Falta preparar la base de datos de la carta (supabase/carta.sql). Avisa a quien lleva la web.';
    } else if (/no está en la ruleta/i.test(raw)) {
      out.friendly = 'Ese premio no está guardado en la ruleta. Guarda los cambios y vuelve a probar.';
    } else if (/sin permiso/i.test(raw)) {
      out.friendly = 'Esta cuenta no tiene permiso para esto. Sal y vuelve a entrar.';
      out.auth = true;
    } else if ((code === '42P01' || code === 'PGRST205' || code === 'PGRST202' || /could not find|does not exist/i.test(raw)) && /buscar_codigo|canjear_codigo|staff/i.test(raw)) {
      out.friendly = 'Falta preparar la base de datos para el equipo (supabase/empleados.sql). Avisa a quien lleva la web.';
    } else if (/solo el panel/i.test(raw)) {
      out.friendly = 'No tienes permiso para crear códigos. Sal y vuelve a entrar.';
      out.auth = true;
    } else if (code === '42P01' || code === 'PGRST205' || code === 'PGRST202' || /could not find the (table|function)|does not exist/i.test(raw)) {
      out.friendly = 'Falta preparar la base de datos para esto (supabase/reservas.sql). Avisa a quien lleva la web.';
    } else if (/failed to fetch|networkerror|network request failed|load failed|timeout/i.test(raw)) {
      out.friendly = 'Sin conexión. Revisa internet y vuelve a intentarlo.';
    } else if (/jwt|expired|invalid claim|not authenticated|refresh token/i.test(raw) || code === 401 || code === '401') {
      out.friendly = 'Tu sesión ha caducado. Vuelve a entrar.';
      out.auth = true;
    } else if (code === '23505' || /duplicate key/i.test(raw)) {
      out.friendly = /carta_/.test(raw) ? 'Ya hay un plato con ese nombre. Vuelve a guardar.' : 'Ya existe un post con esa dirección. Cambia la dirección del post.';
    } else if (code === '42501' || /row-level security|permission denied/i.test(raw) || code === 403 || code === '403') {
      out.friendly = 'No tienes permiso para guardar esto. Sal y vuelve a entrar.';
      out.auth = true;
    } else if (code === '23514' || /violates check constraint/i.test(raw)) {
      out.friendly = 'Hay un dato que no es válido (demasiado largo o con un formato raro). Revísalo.';
    } else if (/payload too large|exceeded the maximum/i.test(raw) || code === 413 || code === '413') {
      out.friendly = 'La foto es demasiado grande. Prueba con otra.';
    } else {
      out.friendly = 'Algo ha fallado: ' + raw.slice(0, 120);
    }
    return out;
  }

  /* La carta de cartas/menu.js en filas de supabase/carta.sql (hay que tener cargados menu.js y carta-i18n.js) */
  function cartaDeMenu() {
    const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const out = { grupos: [], platos: [], textos: [] };
    const textos = new Set();
    (window.MENU || []).forEach((c) => c.groups.forEach((g, i) => {
      const id = c.id + '-' + slug(g.name);
      out.grupos.push({ id, seccion: c.id, nombre: g.name, titulo: g.title || g.name, antetitulo: g.kind || '', nota: g.tip || '', foto: g.banner || null, creador: !!g.builder, orden: i + 1 });
      [g.title, g.kind, g.tip].forEach((t) => textos.add(t));
      g.items.forEach((p, n) => {
        out.platos.push({ k: p.k, grupo: id, nombre: p.n, descripcion: p.d || '', precio: p.p == null ? null : p.p, foto: p.img || null, entera: !!p.pk, veggie: !!p.veg, vegano: !!p.vegan, opciones: clone(p.opts || []), estado: 'visible', orden: n + 1 });
        [p.n, p.d].concat(...(p.opts || []).map((o) => [o.t].concat(o.choices.map((x) => x.n)))).forEach((t) => textos.add(t));
      });
    }));
    // lo que hoy no tiene traducción son nombres propios: se dejan en español ('')
    textos.forEach((es) => {
      const tr = {};
      if (es) ['en', 'ca', 'fr', 'de', 'it'].forEach((l) => { if (((window.I18N || {})[l] || {})[es] == null) tr[l] = ''; });
      if (Object.keys(tr).length) out.textos.push({ es, tr });
    });
    return out;
  }

  const POST_FIELDS = ['slug', 'titulo', 'resumen', 'cuerpo', 'portada', 'fotos', 'etiqueta', 'publicado',
    'destacado', 'popup', 'popup_hasta', 'boton_texto', 'boton_url', 'publicado_at'];
  const pickPost = (p) => { const o = {}; for (const k of POST_FIELDS) if (k in p) o[k] = p[k]; return o; };

  const RES_FIELDS = ['local', 'fecha', 'hora', 'personas', 'nombre', 'telefono', 'email', 'notas', 'estado', 'origen', 'mesa', 'nota_interna'];
  const pickRes = (r) => { const o = {}; for (const k of RES_FIELDS) if (k in r && r[k] !== undefined) o[k] = r[k]; return o; };
  const CFG_FIELDS = ['local', 'activa', 'aforo_franja', 'max_personas', 'cerrados', 'cerrados_semana', 'aviso'];
  const pickCfg = (c) => { const o = {}; for (const k of CFG_FIELDS) if (k in c) o[k] = c[k]; return o; };
  const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codigoReserva = () => { let c = 'R-'; for (let i = 0; i < 5; i++) c += ALFABETO[Math.floor(Math.random() * 32)]; return c; };
  const pad2 = (n) => String(n).padStart(2, '0');
  /* Horas en las que se puede reservar: igual que public.horas_reserva() (cada media hora). */
  function horasReserva(local) {
    const out = [];
    for (let m = 12 * 60; m <= 16 * 60; m += 30) out.push(`${pad2(m / 60 | 0)}:${pad2(m % 60)}`);
    for (let m = 19 * 60; m <= 23 * 60 + 30; m += 30) out.push(`${pad2(m / 60 | 0)}:${pad2(m % 60)}`);
    out.push('00:00');
    if (local === 'font') for (let m = 30; m <= 4 * 60; m += 30) out.push(`${pad2(m / 60 | 0)}:${pad2(m % 60)}`);
    return out;
  }
  /* Orden del turno: las horas de madrugada van después de las 23:30. */
  const horaKey = (h) => { const [a, b] = String(h || '0:0').split(':').map(Number); return (a < 6 ? a + 24 : a) * 60 + (b || 0); };
  const sortRes = (a, b) => String(a.fecha).localeCompare(String(b.fecha)) || horaKey(a.hora) - horaKey(b.hora) || String(a.created_at).localeCompare(String(b.created_at));

  /* =================================================================== */
  /* Supabase                                                            */
  /* =================================================================== */
  function supabaseAdapter(sb, cfg, opts = {}) {
    const EMP = !!opts.emp;
    const unwrap = ({ data, error }) => { if (error) throw friendly(error); return data; };
    let authLost = () => {};

    sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (!session && event !== 'INITIAL_SESSION')) authLost();
    });

    async function guard(fn) {
      try { return await fn(); } catch (e) { throw friendly(e); }
    }

    // Panel del equipo: la cuenta tiene que estar en staff (o ser la de Quim, en admins). Si no, fuera.
    async function checkStaff() {
      const { data: u } = await sb.auth.getUser();
      const uid = u && u.user && u.user.id;
      const own = async (table) => {
        const { data, error } = await sb.from(table).select('user_id').eq('user_id', uid).limit(1);
        return error ? { error } : { ok: !!(data && data.length) };
      };
      const st = await own('staff');
      if (st.ok) return;
      const ad = await own('admins');
      if (ad.ok) return;
      await sb.auth.signOut();
      const e = new Error('not staff');
      e.friendly = st.error && !ad.ok
        ? 'Falta preparar la base de datos para el equipo (supabase/empleados.sql). Avisa a quien lleva la web.'
        : 'Esta cuenta no es del equipo. Pide a Quim que la active.';
      throw e;
    }
    // Lo que devuelve buscar_codigo, con la forma de una tirada
    const asRow = (codigo, j) => (j && j.existe
      ? { id: codigo, codigo, premio: j.premio, gana: true, manual: j.origen === 'juegos', origen: j.origen, caduca: j.caduca || null, caducado: !!j.caducado, created_at: j.creado, canjeado_at: j.canjeado_at || null }
      : null);
    const rpcBuscar = async (codigo) => asRow(codigo, unwrap(await sb.rpc('buscar_codigo', { p_codigo: codigo })));

    return {
      mode: 'supabase',
      async hasSession() {
        const { data } = await sb.auth.getSession();
        return !!(data && data.session);
      },
      async signIn(password) {
        const email = EMP ? cfg.empEmail : cfg.adminEmail;
        if (!email) {
          const e = new Error('no email');
          e.friendly = EMP ? 'Falta el usuario del equipo en la configuración (empEmail). Avisa a quien lleva la web.' : 'Falta el usuario del panel en la configuración (adminEmail).';
          throw e;
        }
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) {
          const raw = error.message || '';
          const e = friendly(error);
          if (/invalid login|invalid credentials|invalid grant/i.test(raw) || error.status === 400) {
            e.friendly = 'Esa no es la contraseña. Prueba otra vez.';
            e.wrong = true;
          }
          throw e;
        }
        if (EMP) { await checkStaff(); return; }
        // ¿Es administrador? (fila en public.admins)
        try {
          const { data: u } = await sb.auth.getUser();
          const uid = u && u.user && u.user.id;
          const { data: rows, error: e2 } = await sb.from('admins').select('user_id').eq('user_id', uid).limit(1);
          if (!e2 && rows && rows.length === 0) {
            await sb.auth.signOut();
            const e = new Error('not admin');
            e.friendly = 'Esta cuenta no tiene permiso de administrador. Revisa supabase/schema.sql (tabla admins).';
            throw e;
          }
        } catch (e) { if (e.friendly) throw e; }
      },
      async signOut() { await sb.auth.signOut(); },
      onAuthLost(cb) { authLost = cb; },

      getRuleta: () => guard(async () => {
        const row = unwrap(await sb.from('ruleta').select('*').eq('id', 1).maybeSingle());
        return row || { id: 1, activa: true, dias: 3, premios: clone(SEED_PREMIOS), mensaje_pausa: 'Volvemos pronto con premios nuevos.', updated_at: null };
      }),
      saveRuleta: (r) => guard(async () => {
        const row = { id: 1, activa: !!r.activa, dias: r.dias, premios: r.premios, mensaje_pausa: r.mensaje_pausa };
        return unwrap(await sb.from('ruleta').upsert(row).select().single());
      }),

      listTiradas: ({ desde, limit = 5000 } = {}) => guard(async () => {
        let q = sb.from('tiradas').select('*').order('created_at', { ascending: false }).limit(limit);
        if (desde) q = q.gte('created_at', new Date(desde).toISOString());
        return unwrap(await q);
      }),
      listGanadoras: ({ limit = 200 } = {}) => guard(async () =>
        unwrap(await sb.from('tiradas').select('*').eq('gana', true).order('created_at', { ascending: false }).limit(limit))),
      buscarCodigo: (codigo) => guard(async () => (EMP ? rpcBuscar(codigo)
        : unwrap(await sb.from('tiradas').select('*').eq('codigo', codigo).maybeSingle()) || rpcBuscar(codigo))),
      canjear: (codigo) => guard(async () => {
        if (EMP) {
          const r = unwrap(await sb.rpc('canjear_codigo', { p_codigo: codigo }));
          const row = await rpcBuscar(codigo);
          return !row ? { estado: 'no', row: null } : { estado: r && r.ok ? 'ok' : 'ya', row };
        }
        const row = unwrap(await sb.from('tiradas').update({ canjeado_at: new Date().toISOString() })
          .eq('codigo', codigo).is('canjeado_at', null).select().maybeSingle());
        if (row) return { estado: 'ok', row };
        const actual = unwrap(await sb.from('tiradas').select('*').eq('codigo', codigo).maybeSingle());
        if (actual) return { estado: 'ya', row: actual };
        const r = unwrap(await sb.rpc('canjear_codigo', { p_codigo: codigo })); // códigos de los juegos
        const juego = await rpcBuscar(codigo);
        return !juego ? { estado: 'no', row: null } : { estado: r && r.ok ? 'ok' : 'ya', row: juego };
      }),
      descanjear: (codigo) => guard(async () => {
        if (EMP) {
          unwrap(await sb.rpc('canjear_codigo', { p_codigo: codigo, p_deshacer: true }));
          return rpcBuscar(codigo);
        }
        const row = unwrap(await sb.from('tiradas').update({ canjeado_at: null }).eq('codigo', codigo).select().maybeSingle());
        if (row) return row;
        unwrap(await sb.rpc('canjear_codigo', { p_codigo: codigo, p_deshacer: true }));
        return rpcBuscar(codigo);
      }),
      deleteTirada: (id) => guard(async () => { unwrap(await sb.from('tiradas').delete().eq('id', id)); }),
      deleteTiradas: (ids) => guard(async () => {
        for (let i = 0; i < ids.length; i += 100) unwrap(await sb.from('tiradas').delete().in('id', ids.slice(i, i + 100)));
      }),

      onTirada(cb, onStatus = () => {}) {
        onStatus('connecting');
        const ch = sb.channel('panel-tiradas')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'tiradas' }, (p) => {
            if (p.eventType === 'INSERT' || p.eventType === 'UPDATE') cb({ type: p.eventType, row: p.new });
          })
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') onStatus('live');
            else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') onStatus('off');
          });
        return () => { sb.removeChannel(ch); };
      },

      listPosts: () => guard(async () =>
        unwrap(await sb.from('posts').select('*').order('created_at', { ascending: false }))),
      savePost: (p) => guard(async () => {
        const row = pickPost(p);
        if (p.id) return unwrap(await sb.from('posts').update(row).eq('id', p.id).select().single());
        return unwrap(await sb.from('posts').insert(row).select().single());
      }),
      deletePost: (p) => guard(async () => {
        unwrap(await sb.from('posts').delete().eq('id', p.id));
        // Borra sus fotos del almacenamiento (si falla no pasa nada: el post ya no existe).
        const marker = '/storage/v1/object/public/blog/';
        const paths = [p.portada, ...(p.fotos || [])]
          .filter((u) => typeof u === 'string' && u.includes(marker))
          .map((u) => decodeURIComponent(u.split(marker)[1].split('?')[0]));
        if (paths.length) { try { await sb.storage.from('blog').remove(paths); } catch (e) { /* sin importancia */ } }
      }),
      async uploadImage(blob, path, onProgress = () => {}, bucket = 'blog') {
        const { data } = await sb.auth.getSession();
        const token = data && data.session && data.session.access_token;
        if (!token) { const e = new Error('no session'); e.friendly = 'Tu sesión ha caducado. Vuelve a entrar.'; e.auth = true; throw e; }
        const base = cfg.supabaseUrl.replace(/\/+$/, '');
        await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', base + '/storage/v1/object/' + bucket + '/' + path.split('/').map(encodeURIComponent).join('/'));
          xhr.setRequestHeader('Authorization', 'Bearer ' + token);
          xhr.setRequestHeader('apikey', cfg.supabaseKey);
          xhr.setRequestHeader('Content-Type', blob.type || 'image/webp');
          xhr.setRequestHeader('cache-control', 'max-age=31536000');
          xhr.setRequestHeader('x-upsert', 'false');
          xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) onProgress(ev.loaded / ev.total); };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) { onProgress(1); resolve(); return; }
            let msg = xhr.statusText || 'error';
            try { const j = JSON.parse(xhr.responseText); msg = j.message || j.error || msg; } catch (e) { /* texto plano */ }
            reject(friendly({ message: msg, status: xhr.status }));
          };
          xhr.onerror = () => reject(friendly(new Error('Failed to fetch')));
          xhr.send(blob);
        });
        return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
      },

      generarCodigo: (premio) => guard(async () => unwrap(await sb.rpc('generar_codigo', { p_premio: premio }))),

      /* ---------- juegos ---------- */
      getJuegos: () => guard(async () => {
        const [a, p, c, r] = await Promise.all([
          sb.from('juegos_ajustes').select('*').eq('id', 1).single(),
          sb.from('juegos_premios').select('*').order('orden').order('coste'),
          sb.from('juegos_canjes').select('premio,codigo,creado,caduca,canjeado_at').order('creado', { ascending: false }).limit(20),
          sb.rpc('juegos_resumen')
        ]);
        return { ajustes: unwrap(a), premios: unwrap(p), canjes: unwrap(c), resumen: unwrap(r) };
      }),
      saveJuegosAjustes: (cambio) => guard(async () => unwrap(await sb.from('juegos_ajustes').update(cambio).eq('id', 1).select().single())),
      savePremioJuego: (p) => guard(async () => {
        const { id, ...fila } = p;
        return unwrap(await (id ? sb.from('juegos_premios').update(fila).eq('id', id) : sb.from('juegos_premios').insert(fila)).select().single());
      }),
      deletePremioJuego: (id) => guard(async () => { unwrap(await sb.from('juegos_premios').delete().eq('id', id)); }),

      /* ---------- carta ---------- */
      getCarta: () => guard(async () => {
        const [g, p, t] = await Promise.all([sb.from('carta_grupos').select('*'), sb.from('carta_platos').select('*'), sb.from('carta_textos').select('*').limit(5000)]);
        return { grupos: unwrap(g), platos: unwrap(p), textos: unwrap(t) };
      }),
      // primera carga: los platos van los últimos y de una vez, así que si algo falla se puede repetir
      cargaCartaInicial: () => guard(async () => {
        const c = cartaDeMenu();
        unwrap(await sb.from('carta_textos').upsert(c.textos));
        unwrap(await sb.from('carta_grupos').upsert(c.grupos));
        unwrap(await sb.from('carta_platos').insert(c.platos));
      }),
      savePlato: (p, nuevo) => guard(async () => unwrap(await (nuevo ? sb.from('carta_platos').insert(p) : sb.from('carta_platos').update(p).eq('k', p.k)).select().single())),
      deletePlato: (k) => guard(async () => { unwrap(await sb.from('carta_platos').delete().eq('k', k)); }),
      saveGrupoCarta: (g, nuevo) => guard(async () => unwrap(await (nuevo ? sb.from('carta_grupos').insert(g) : sb.from('carta_grupos').update(g).eq('id', g.id)).select().single())),
      deleteGrupoCarta: (id) => guard(async () => { unwrap(await sb.from('carta_grupos').delete().eq('id', id)); }),
      saveCartaTextos: (filas) => guard(async () => { unwrap(await sb.from('carta_textos').upsert(filas)); }),
      ordenaCarta: (tabla, ids) => guard(async () => { unwrap(await sb.rpc('carta_ordena', { p_tabla: tabla, p_ids: ids })); }),

      /* ---------- reservas ---------- */
      listReservas: ({ fecha, desde, hasta, local } = {}) => guard(async () => {
        let q = sb.from('reservas').select('*');
        if (fecha) q = q.eq('fecha', fecha);
        if (desde) q = q.gte('fecha', desde);
        if (hasta) q = q.lte('fecha', hasta);
        if (local && local !== 'todos') q = q.eq('local', local);
        const rows = unwrap(await q.order('fecha', { ascending: true }).order('hora', { ascending: true }).limit(3000));
        return (rows || []).sort(sortRes);
      }),
      saveReserva: (r) => guard(async () => {
        const row = pickRes(r);
        if (r.id) return unwrap(await sb.from('reservas').update(row).eq('id', r.id).select().single());
        // el código lo pone el panel: si coincide con otro (muy raro), se prueba con otro
        for (let i = 0; i < 6; i++) {
          const { data, error } = await sb.from('reservas').insert(Object.assign({ codigo: codigoReserva() }, row)).select().single();
          if (!error) return data;
          const dup = error.code === '23505' && /codigo/i.test(`${error.message} ${error.details || ''}`);
          if (!dup) throw friendly(error);
        }
        throw friendly(new Error('No se ha podido crear el código de la reserva. Prueba otra vez.'));
      }),
      setEstado: (id, estado) => guard(async () =>
        unwrap(await sb.from('reservas').update({ estado }).eq('id', id).select().single())),
      deleteReserva: (id) => guard(async () => {
        const rows = unwrap(await sb.from('reservas').delete().eq('id', id).select('id'));
        if (!rows || !rows.length) throw friendly({ code: '42501', message: 'permission denied' });
      }),
      onReserva(cb) {
        const ch = sb.channel('panel-reservas')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'reservas' }, (p) => {
            if (p.eventType === 'INSERT' || p.eventType === 'UPDATE') cb({ type: p.eventType, row: p.new });
            else if (p.eventType === 'DELETE' && p.old && p.old.id != null) cb({ type: 'DELETE', row: { id: p.old.id } });
          })
          .subscribe();
        return () => { sb.removeChannel(ch); };
      },
      getReservasConfig: () => guard(async () =>
        unwrap(await sb.from('reservas_config').select('*').order('local', { ascending: true }))),
      saveReservasConfig: (c) => guard(async () =>
        unwrap(await sb.from('reservas_config').upsert(pickCfg(c)).select().single()))
    };
  }

  /* =================================================================== */
  /* Demo (en memoria)                                                   */
  /* =================================================================== */
  function demoAdapter(opts = {}) {
    const EMP = !!opts.emp;
    let carta = null;
    // en el panel del equipo, el código se ve igual que lo devuelve buscar_codigo (sin datos de más)
    const asEmp = (t) => (t && EMP ? { id: t.codigo, codigo: t.codigo, premio: t.premio, gana: true, manual: false, created_at: t.created_at, canjeado_at: t.canjeado_at } : t);
    const wait = (ms = 220) => new Promise((r) => setTimeout(r, ms + Math.random() * 180));
    const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const used = new Set();
    const newCode = () => {
      let c;
      do { c = 'CUBE-'; for (let i = 0; i < 5; i++) c += ALFA[Math.floor(Math.random() * ALFA.length)]; } while (used.has(c));
      used.add(c);
      return c;
    };
    const pick = (premios) => {
      const total = premios.reduce((s, p) => s + Math.max(+p.w || 0, 0), 0);
      let r = Math.random() * total;
      for (const p of premios) { r -= Math.max(+p.w || 0, 0); if (r < 0) return p; }
      return premios[premios.length - 1];
    };

    const ruleta = { id: 1, activa: true, dias: 3, premios: clone(SEED_PREMIOS), mensaje_pausa: 'Volvemos pronto con premios nuevos.', updated_at: new Date(Date.now() - 3 * 864e5).toISOString() };

    let nextId = 1;
    const tiradas = [];
    const now = Date.now();
    const DAY = 864e5;
    // ~25 tiradas repartidas en los últimos 7 días (más el fin de semana y por la noche)
    const perDay = [2, 3, 2, 4, 5, 6, 3];
    perDay.forEach((n, i) => {
      const dayStart = new Date(now - (6 - i) * DAY); dayStart.setHours(0, 0, 0, 0);
      for (let k = 0; k < n; k++) {
        const hour = 12 + Math.floor(Math.random() * 11);
        let t = dayStart.getTime() + hour * 36e5 + Math.floor(Math.random() * 36e5);
        if (t > now - 5 * 60e3) t = now - (5 + Math.random() * 120) * 60e3;
        const p = pick(SEED_PREMIOS);
        const gana = p.win === 1;
        const codigo = gana ? newCode() : null;
        const old = now - t > 20 * 36e5;
        tiradas.push({ id: 0, created_at: new Date(t).toISOString(), premio: p.t, gana, codigo,
          canjeado_at: gana && old && Math.random() < 0.6 ? new Date(t + (20 + Math.random() * 90) * 60e3).toISOString() : null });
      }
    });
    // asegura al menos dos premios sin canjear para probar el canje
    for (let k = 0; k < 2; k++) {
      const p = SEED_PREMIOS[k === 0 ? 0 : 2];
      tiradas.push({ id: 0, created_at: new Date(now - (40 + k * 75) * 60e3).toISOString(), premio: p.t, gana: true, codigo: newCode(), canjeado_at: null });
    }
    tiradas.sort((a, b) => a.created_at.localeCompare(b.created_at)).forEach((t) => { t.id = nextId++; });
    tiradas.reverse();

    const iso = (msAgo) => new Date(now - msAgo).toISOString();
    let posts = [
      { id: 'demo-1', slug: 'noche-de-tequenos', titulo: 'Noche de tequeños: 2x1 todos los jueves', resumen: 'Este jueves y todos los jueves de enero, los tequeños van al 2x1 a partir de las 20:00. Trae a tu gente.',
        cuerpo: 'Los jueves son para compartir. **Tequeños al 2x1** a partir de las 20:00 en The Cube Day.\n\nVálido en mesa, no en pedidos a domicilio. Reserva en [nuestra web](/#reserva) para asegurar sitio.',
        portada: '/img/d-teq3.webp', fotos: ['/img/d-teq2.webp', '/img/cocktails.webp'], etiqueta: 'Promoción', publicado: true, destacado: true, popup: true,
        popup_hasta: null, boton_texto: 'Reservar mesa', boton_url: '/#reserva', publicado_at: iso(2 * DAY), created_at: iso(2 * DAY), updated_at: iso(2 * DAY) },
      { id: 'demo-2', slug: 'nueva-barra-fusion', titulo: 'Estrenamos barra en The Cube Fusion', resumen: 'Cócteles de autor con frutas venezolanas: maracuyá, parchita, papelón. Ven a probarlos.',
        cuerpo: 'Después de meses de pruebas, la barra de **The Cube Fusion** ya está lista.\n\nPregunta por el Maracuyito: el favorito de la casa.',
        portada: '/img/fusion-bar.webp', fotos: ['/img/d-maracuyito.webp'], etiqueta: 'Novedad', publicado: true, destacado: false, popup: false,
        popup_hasta: null, boton_texto: '', boton_url: '', publicado_at: iso(9 * DAY), created_at: iso(9 * DAY), updated_at: iso(9 * DAY) },
      { id: 'demo-3', slug: 'banoffee-casero', titulo: 'El banoffee vuelve a la carta', resumen: 'Plátano, dulce de leche y nata. Lo pedisteis y vuelve.',
        cuerpo: 'Borrador: falta la foto buena del postre.', portada: '/img/d-banofee.webp', fotos: [], etiqueta: 'Carta', publicado: false, destacado: false, popup: false,
        popup_hasta: null, boton_texto: 'Ver la carta', boton_url: '/carta', publicado_at: null, created_at: iso(DAY / 3), updated_at: iso(DAY / 3) }
    ];

    tiradas.forEach((t) => { t.manual = false; });

    const juegos = {
      ajustes: { abierto: false, canjes_semana: 1, caduca_dias: 30 },
      premios: [
        { id: 1, nombre: 'Ración de tequeños', detalle: 'Seis tequeños con su salsa', dibujo: 'tequenos', coste: 1500, por_semana: 5, activo: true, orden: 1 },
        { id: 2, nombre: 'Arepa a elegir', detalle: 'La que quieras de la carta', dibujo: 'arepa', coste: 3000, por_semana: 5, activo: true, orden: 2 },
        { id: 3, nombre: 'Menú para dos', detalle: 'Dos platos y dos bebidas', dibujo: 'menu', coste: 6000, por_semana: 1, activo: true, orden: 3 }
      ],
      canjes: [
        { premio: 'Ración de tequeños', codigo: 'CUBE-H4XQ9', creado: iso(DAY / 4), caduca: iso(-29 * DAY), canjeado_at: null },
        { premio: 'Arepa a elegir', codigo: 'CUBE-T8WMK', creado: iso(3 * DAY), caduca: iso(-27 * DAY), canjeado_at: iso(DAY) }
      ]
    };

    /* ---------- reservas de ejemplo (hoy, mañana y los próximos días) ---------- */
    const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const dayOff = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return ymd(d); };
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const resCodes = new Set();
    const newResCode = () => { let c; do { c = codigoReserva(); } while (resCodes.has(c)); resCodes.add(c); return c; };
    let resSeq = 1;
    const mkRes = (o) => {
      const created = o.created_at || new Date(now - (2 + Math.random() * 70) * 36e5).toISOString();
      return Object.assign({
        id: 'demo-r' + resSeq++, codigo: newResCode(), created_at: created, updated_at: created,
        email: '', notas: '', estado: 'confirmada', origen: 'web', mesa: '', nota_interna: ''
      }, o, { hora: o.hora.length === 5 ? o.hora + ':00' : o.hora, estado: o.estado && o.estado !== 'nueva' ? o.estado : 'confirmada' });
    };
    // estado de hoy según la hora: lo que ya pasó, casi todo "ha llegado"
    const hoyEstado = (hora, fallback) => {
      const k = horaKey(hora);
      const nowK = nowMin < 6 * 60 ? nowMin + 24 * 60 : nowMin;
      if (k + 20 < nowK) return fallback === 'no_vino' ? 'no_vino' : 'sentada';
      return fallback === 'no_vino' || fallback === 'sentada' ? 'confirmada' : fallback;
    };
    const HOY = [
      ['day', '13:30', 2, 'Lucía Martín', '612 345 781', 'confirmada', 'web', '', ''],
      ['day', '14:00', 4, 'Familia Rondón', '634 112 908', 'confirmada', 'telefono', 'Una trona para el peque', '7'],
      ['fusion', '14:00', 6, 'Andrés Pérez', '655 290 114', 'sentada', 'web', 'Celíaca en la mesa: sin gluten, por favor', '12'],
      ['font', '14:30', 3, 'Marta Puig', '699 803 552', 'no_vino', 'web', '', ''],
      ['day', '20:30', 2, 'Carlos Medina', '+58 414 555 0192', 'nueva', 'web', 'Es nuestro aniversario 🙂', ''],
      ['fusion', '21:00', 8, 'Cumple de Valentina', '622 418 330', 'confirmada', 'telefono', 'Traen tarta. Alergia a los frutos secos (1 persona)', 'Terraza'],
      ['day', '21:00', 5, 'Jordi Ferrer', '677 201 846', 'nueva', 'web', '', ''],
      ['font', '21:30', 4, 'Gabriela Suárez', '611 940 275', 'confirmada', 'local', '', '3'],
      ['fusion', '22:00', 2, 'Pau Soler', '688 731 409', 'nueva', 'web', 'Mesa tranquila si puede ser', ''],
      ['day', '22:30', 3, 'Rosa Delgado', '645 330 287', 'cancelada', 'web', '', ''],
      ['font', '00:30', 6, 'Despedida de Iván', '603 554 120', 'nueva', 'web', 'Vegetarianos: 2', '']
    ];
    let reservas = HOY.map(([local, hora, personas, nombre, telefono, est, origen, notas, mesa]) =>
      mkRes({ local, fecha: dayOff(0), hora, personas, nombre, telefono, origen, notas, mesa, estado: est === 'nueva' || est === 'cancelada' ? est : hoyEstado(hora, est) }));
    const MANANA = [
      ['day', '13:00', 2, 'Elena Ríos', '626 781 390', 'confirmada', 'web', ''],
      ['fusion', '14:00', 4, 'Miguel Ángel Ortiz', '690 115 238', 'nueva', 'web', 'Alergia al marisco'],
      ['font', '14:00', 2, 'Sara Vidal', '617 448 902', 'nueva', 'web', ''],
      ['day', '20:00', 10, 'Empresa Tarraco Tech', '977 245 600', 'confirmada', 'telefono', 'Cena de empresa, factura a nombre de la empresa'],
      ['fusion', '21:30', 2, 'Daniela Castro', '+34 652 777 019', 'nueva', 'web', ''],
      ['day', '21:30', 4, 'Nacho Gil', '633 019 845', 'nueva', 'web', 'Un vegano'],
      ['font', '23:00', 5, 'Laura y amigos', '664 932 571', 'confirmada', 'local', '']
    ];
    MANANA.forEach(([local, hora, personas, nombre, telefono, estado, origen, notas]) =>
      reservas.push(mkRes({ local, fecha: dayOff(1), hora, personas, nombre, telefono, estado, origen, notas })));
    const EXTRA_NOMBRES = ['Ana Torres', 'José Luis Mora', 'Carla Sanz', 'Roberto Pineda', 'Nuria Bosch', 'Héctor Lugo', 'Irene Font', 'Diego Salas'];
    for (let d = 2; d <= 8; d++) {
      const n = d % 3 === 0 ? 4 : 2;
      for (let k = 0; k < n; k++) {
        const local = ['day', 'fusion', 'font'][(d + k) % 3];
        const hora = ['13:30', '14:00', '20:30', '21:00', '21:30'][(d * 2 + k) % 5];
        reservas.push(mkRes({ local, fecha: dayOff(d), hora, personas: 2 + ((d + k) % 5), nombre: EXTRA_NOMBRES[(d + k) % EXTRA_NOMBRES.length], telefono: '6' + String(10000000 + d * 7919 * (k + 3)).slice(0, 8), estado: k % 2 ? 'confirmada' : 'nueva' }));
      }
    }
    reservas.push(mkRes({ local: 'day', fecha: dayOff(-1), hora: '21:00', personas: 4, nombre: 'Pedro Alcalá', telefono: '612 000 341', estado: 'sentada' }));
    const resCfg = ['day', 'fusion', 'font'].map((local) => ({ local, activa: true, aforo_franja: local === 'font' ? 24 : 30, max_personas: 12, cerrados: [], cerrados_semana: local === 'font' ? [1] : [], aviso: '', updated_at: new Date(now - 5 * DAY).toISOString() }));
    const resListeners = new Set();
    const emitRes = (evt) => resListeners.forEach((l) => { try { l(evt); } catch (e) { console.warn(e); } });
    // una reserva nueva por la web de vez en cuando, para ver cómo llegan
    const WEB_NUEVAS = [['Valeria Mendoza', 'fusion', '21:30', 3, 'Una persona con alergia al huevo'], ['Óscar Prats', 'day', '22:00', 2, ''], ['Ainhoa Ruiz', 'font', '23:30', 4, '']];
    let webIdx = 0;
    const nuevaWeb = () => {
      if (!resListeners.size || webIdx >= WEB_NUEVAS.length) return;
      const [nombre, local, hora, personas, notas] = WEB_NUEVAS[webIdx++];
      const row = mkRes({ local, fecha: dayOff(0), hora, personas, nombre, telefono: '6' + Math.floor(10000000 + Math.random() * 89999999), notas, created_at: new Date().toISOString() });
      reservas.push(row);
      emitRes({ type: 'INSERT', row: clone(row) });
    };
    setTimeout(() => { nuevaWeb(); setInterval(nuevaWeb, 120000); }, 25000);

    const listeners = new Set();
    const emit = (evt) => listeners.forEach((l) => { try { l(evt); } catch (e) { console.warn(e); } });
    let loggedIn = false;
    let authLost = () => {};

    // una tirada nueva cada ~8 s para ver el directo funcionando
    setInterval(() => {
      if (!ruleta.activa || !listeners.size || !ruleta.premios.length) return;
      const p = pick(ruleta.premios);
      const gana = p.win === 1;
      const row = { id: nextId++, created_at: new Date().toISOString(), premio: String(p.t).slice(0, 80), gana, codigo: gana ? newCode() : null, canjeado_at: null, manual: false };
      tiradas.unshift(row);
      emit({ type: 'INSERT', row: clone(row) });
    }, 8000);

    return {
      mode: 'demo',
      async hasSession() { return loggedIn; },
      async signIn() { await wait(350); loggedIn = true; },
      async signOut() { loggedIn = false; },
      onAuthLost(cb) { authLost = cb; void authLost; },
      async getRuleta() { await wait(); return clone(ruleta); },
      async saveRuleta(r) {
        await wait(450);
        Object.assign(ruleta, { activa: !!r.activa, dias: r.dias, premios: clone(r.premios), mensaje_pausa: r.mensaje_pausa, updated_at: new Date().toISOString() });
        return clone(ruleta);
      },
      async listTiradas({ desde, limit = 5000 } = {}) {
        await wait();
        const d = desde ? new Date(desde).toISOString() : '';
        return clone(tiradas.filter((t) => t.created_at >= d).slice(0, limit));
      },
      async listGanadoras({ limit = 200 } = {}) { await wait(); return clone(tiradas.filter((t) => t.gana).slice(0, limit)); },
      async buscarCodigo(codigo) { await wait(300); const t = tiradas.find((x) => x.codigo === codigo && x.gana); return t ? asEmp(clone(t)) : null; },
      // solo demo: códigos sin canjear para probar el panel del equipo
      demoCodes() { return tiradas.filter((t) => t.gana && !t.canjeado_at).slice(0, 2).map((t) => t.codigo); },
      async canjear(codigo) {
        await wait(400);
        const t = tiradas.find((x) => x.codigo === codigo);
        if (!t) return { estado: 'no', row: null };
        if (t.canjeado_at) return { estado: 'ya', row: asEmp(clone(t)) };
        t.canjeado_at = new Date().toISOString();
        emit({ type: 'UPDATE', row: clone(t) });
        return { estado: 'ok', row: asEmp(clone(t)) };
      },
      async descanjear(codigo) {
        await wait(300);
        const t = tiradas.find((x) => x.codigo === codigo);
        if (t) { t.canjeado_at = null; emit({ type: 'UPDATE', row: clone(t) }); }
        return t ? asEmp(clone(t)) : null;
      },
      async deleteTirada(id) { await wait(150); const i = tiradas.findIndex((x) => x.id === id); if (i >= 0) tiradas.splice(i, 1); },
      async deleteTiradas(ids) { await wait(300); const set = new Set(ids); for (let i = tiradas.length - 1; i >= 0; i--) if (set.has(tiradas[i].id)) tiradas.splice(i, 1); },
      onTirada(cb, onStatus = () => {}) {
        onStatus('connecting');
        listeners.add(cb);
        setTimeout(() => onStatus('live'), 600);
        return () => listeners.delete(cb);
      },
      async listPosts() { await wait(); return clone(posts).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
      async savePost(p) {
        await wait(450);
        const row = pickPost(p);
        if (posts.some((x) => x.slug === row.slug && x.id !== p.id)) throw friendly({ code: '23505', message: 'duplicate key' });
        const stamp = new Date().toISOString();
        if (p.id) {
          const i = posts.findIndex((x) => x.id === p.id);
          if (i < 0) throw friendly(new Error('El post ya no existe'));
          posts[i] = Object.assign({}, posts[i], row, { updated_at: stamp });
          return clone(posts[i]);
        }
        const nuevo = Object.assign({ id: 'demo-' + Date.now(), created_at: stamp, updated_at: stamp }, row);
        posts.unshift(nuevo);
        return clone(nuevo);
      },
      async deletePost(p) { await wait(350); posts = posts.filter((x) => x.id !== p.id); },
      async uploadImage(blob, path, onProgress = () => {}) {
        // simula la subida con progreso; la foto se queda en memoria del navegador
        for (let i = 1; i <= 10; i++) { await new Promise((r) => setTimeout(r, 70)); onProgress(i / 10); }
        void path;
        return URL.createObjectURL(blob);
      },

      async generarCodigo(premio) {
        await wait(500);
        const ok = ruleta.premios.some((p) => p.t === premio && p.win === 1);
        if (!ok) throw friendly(new Error('ese premio no está en la ruleta'));
        const row = { id: nextId++, created_at: new Date().toISOString(), premio: String(premio).slice(0, 80), gana: true, codigo: newCode(), canjeado_at: null, manual: true };
        tiradas.unshift(row);
        emit({ type: 'INSERT', row: clone(row) });
        return row.codigo;
      },

      /* ---------- juegos ---------- */
      async getJuegos() {
        await wait();
        return clone({ ajustes: juegos.ajustes, premios: juegos.premios, canjes: juegos.canjes, resumen: { jugadores: 48, partidas_semana: 213, pendientes: 1, canjeados: 1, quedan: { 1: 3, 2: 5, 3: 1 } } });
      },
      async saveJuegosAjustes(c) { await wait(250); Object.assign(juegos.ajustes, c); return clone(juegos.ajustes); },
      async savePremioJuego(p) {
        await wait(300);
        const v = juegos.premios.find((x) => x.id === p.id);
        if (v) Object.assign(v, p); else juegos.premios.push(Object.assign({}, p, { id: Date.now() }));
      },
      async deletePremioJuego(id) { await wait(250); juegos.premios = juegos.premios.filter((x) => x.id !== id); },

      /* ---------- carta: arranca con la de menu.js ---------- */
      async getCarta() {
        await wait();
        if (!carta) carta = cartaDeMenu();
        return clone(carta);
      },
      async savePlato(p, nuevo) { await wait(300); let x = carta.platos.find((q) => q.k === p.k); if (nuevo) carta.platos.push(x = {}); return clone(Object.assign(x, clone(p))); },
      async deletePlato(k) { await wait(250); carta.platos = carta.platos.filter((q) => q.k !== k); },
      async saveGrupoCarta(g, nuevo) { await wait(300); let x = carta.grupos.find((q) => q.id === g.id); if (nuevo) carta.grupos.push(x = { antetitulo: '', creador: false }); return clone(Object.assign(x, g)); },
      async deleteGrupoCarta(id) { await wait(250); carta.grupos = carta.grupos.filter((q) => q.id !== id); },
      async saveCartaTextos(filas) { await wait(100); filas.forEach((f) => { carta.textos = carta.textos.filter((t) => t.es !== f.es).concat(clone(f)); }); },
      async ordenaCarta(tabla, ids) { await wait(150); ids.forEach((id, i) => { const x = carta[tabla].find((q) => (tabla === 'platos' ? q.k : q.id) === id); if (x) x.orden = i + 1; }); },

      /* ---------- reservas ---------- */
      async listReservas({ fecha, desde, hasta, local } = {}) {
        await wait(160);
        return clone(reservas.filter((r) => (!fecha || r.fecha === fecha) && (!desde || r.fecha >= desde) && (!hasta || r.fecha <= hasta) &&
          (!local || local === 'todos' || r.local === local)).sort(sortRes));
      },
      async saveReserva(r) {
        await wait(380);
        const row = pickRes(r);
        if (row.hora && row.hora.length === 5) row.hora += ':00';
        const stamp = new Date().toISOString();
        if (r.id) {
          const i = reservas.findIndex((x) => x.id === r.id);
          if (i < 0) throw friendly(new Error('Esa reserva ya no existe'));
          reservas[i] = Object.assign({}, reservas[i], row, { updated_at: stamp });
          emitRes({ type: 'UPDATE', row: clone(reservas[i]) });
          return clone(reservas[i]);
        }
        const nueva = mkRes(Object.assign({ created_at: stamp }, row));
        reservas.push(nueva);
        emitRes({ type: 'INSERT', row: clone(nueva) });
        return clone(nueva);
      },
      async setEstado(id, estado) {
        await wait(150);
        const r = reservas.find((x) => x.id === id);
        if (!r) throw friendly(new Error('Esa reserva ya no existe'));
        r.estado = estado;
        r.updated_at = new Date().toISOString();
        emitRes({ type: 'UPDATE', row: clone(r) });
        return clone(r);
      },
      async deleteReserva(id) {
        await wait(200);
        const i = reservas.findIndex((x) => x.id === id);
        if (i < 0) throw friendly(new Error('Esa reserva ya no existe'));
        reservas.splice(i, 1);
        emitRes({ type: 'DELETE', row: { id } });
      },
      onReserva(cb) { resListeners.add(cb); return () => resListeners.delete(cb); },
      async getReservasConfig() { await wait(); return clone(resCfg); },
      async saveReservasConfig(c) {
        await wait(400);
        const i = resCfg.findIndex((x) => x.local === c.local);
        const row = Object.assign({}, resCfg[i], pickCfg(c), { updated_at: new Date().toISOString() });
        resCfg[i] = row;
        return clone(row);
      }
    };
  }

  window.PanelData = { supabase: supabaseAdapter, demo: demoAdapter, SEED_PREMIOS, friendly, horasReserva, horaKey, sortRes };
})();
