/* The Cube del Alma — reservas (/reservas).
   Backend: Supabase (supabase/reservas.sql) con fetch: reservas_config, rpc disponibilidad, reservar y cancelar_reserva.
   ?loc=day|fusion|font abre un local directamente. ?cancelar=R-XXXXX abre el cuadro de cancelar.
   ?demo=1 : modo demo, no toca la base de datos (horas y respuestas inventadas).
   ?demo=<error> fuerza esa respuesta al reservar (completo, hora, hora_pasada, fecha, dia_cerrado, cerrado, personas,
   nombre, telefono, email, repetida, local) y ?demo=red simula que no hay conexión. */
(() => {
  "use strict";

  const PHONE = "657 06 38 25";
  const PHONE_HREF = "tel:+34657063825";
  const mapsUrl = (q) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);

  const LOCATIONS = {
    day: {
      name: "Day", title: "The Cube Day", logo: "/img/logo-day.webp", video: "/vid/day.mp4", poster: "/img/day-lamp.webp",
      note: "Luces cálidas, techo vegetal y arepas que no paran de salir del budare.",
      address: "Carrer dels Castellers de Tarragona 1, Tarragona",
      maps: mapsUrl("Carrer dels Castellers de Tarragona 1, Tarragona"),
    },
    fusion: {
      name: "Fusion", title: "The Cube Fusion", logo: "/img/logo-fusion.webp", video: "/vid/fusion.mp4", poster: "/img/fusion-bar.webp",
      note: "Barra de madera, coctelería y happy hour.",
      address: "The Cube Fusion, Tarragona",
      maps: mapsUrl("The Cube Fusion Tarragona"),
    },
    font: {
      name: "de la Font", title: "The Cube de la Font", logo: "/img/logo-font.webp", video: "/vid/font.mp4", poster: "/img/font-in.webp",
      note: "El de las bravas: mesas largas, cerveza fría y abierto hasta las 4.",
      address: "The Cube de la Font, Tarragona",
      maps: mapsUrl("The Cube de la Font Tarragona"),
    },
  };

  const TAGS = ["Celíaco", "Vegetariano", "Vegano", "Alergia a frutos secos", "Carrito de bebé", "Trona", "Silla de ruedas", "Cumpleaños"];
  // Iconos de los botones rápidos: mismo tamaño y trazo (24 px, línea 1.9, puntas redondas)
  const tagSvg = (d) => `<svg class="tag__ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const grain = (y) => `<path d="M12 ${y}c-2.1-.4-3.3-1.8-3.3-3.9 2.1.4 3.3 1.8 3.3 3.9zM12 ${y}c2.1-.4 3.3-1.8 3.3-3.9-2.1.4-3.3 1.8-3.3 3.9z"/>`;
  const TAG_ICON = {
    "Celíaco": tagSvg(`<path d="M12 21v-9.5"/>${grain(10.5)}${grain(15.5)}<path d="M12 7.6c-.9-.9-.9-2.6 0-3.8.9 1.2.9 2.9 0 3.8z"/><path d="M4.5 4.5l15 15"/>`),
    "Vegetariano": tagSvg('<path d="M5 19.5c-.4-8.2 4.6-14 14.5-14.5.4 9.6-5.4 14.6-14.5 14.5z"/><path d="M5 19.5c2.8-4.2 6-7.3 10-9.6"/>'),
    "Vegano": tagSvg('<path d="M12 21v-8"/><path d="M12 13c0-3.6-2.5-6.2-7.2-6.2 0 3.6 2.5 6.2 7.2 6.2z"/><path d="M12 11c0-3.9 2.6-6.6 7.4-6.6 0 3.9-2.6 6.6-7.4 6.6z"/>'),
    "Alergia a frutos secos": tagSvg('<path d="M12 5V2.8"/><path d="M4.8 10.5c0-3.3 3.2-5.6 7.2-5.6s7.2 2.3 7.2 5.6z"/><path d="M6.5 10.5c0 5 2.6 8.6 5.5 10.2 2.9-1.6 5.5-5.2 5.5-10.2"/>'),
    "Carrito de bebé": tagSvg('<path d="M13 3.8a6.7 6.7 0 0 1 6.7 6.7H13z"/><path d="M3 6.5h2l1.3 4h13.4a5 5 0 0 1-5 5h-4.6a5 5 0 0 1-4.8-3.6"/><path d="M9 15.5l-1 2.2M15 15.5l1 2.2"/><circle cx="7.6" cy="19.4" r="1.6"/><circle cx="16.4" cy="19.4" r="1.6"/>'),
    "Trona": tagSvg('<path d="M8 3v8.5h8"/><path d="M12 7.5h6.5M16.5 7.5v4"/><path d="M9.2 11.5 6.5 21M14.8 11.5 17.5 21M7.6 16.8h8.8"/>'),
    "Silla de ruedas": tagSvg('<circle cx="10.5" cy="4.3" r="1.8"/><path d="M10.5 7.6v6.2h5.3l2.6 5.2"/><path d="M10.5 10.6h4.6"/><path d="M7.6 11.2a5.1 5.1 0 1 0 7.6 6.4"/>'),
    "Cumpleaños": tagSvg('<path d="M3.8 20.5h16.4"/><path d="M5 20.5v-6.3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6.3"/><path d="M5 16.3c1.2 1 2.3 1 3.5 0s2.3-1 3.5 0 2.3 1 3.5 0 2.3-1 3.5 0"/><path d="M8.5 12.2V9.6M12 12.2V9.6M15.5 12.2V9.6"/><path d="M8.5 7.3c-.8-.6-.8-1.5 0-2.6.8 1.1.8 2 0 2.6zM12 7.3c-.8-.6-.8-1.5 0-2.6.8 1.1.8 2 0 2.6zM15.5 7.3c-.8-.6-.8-1.5 0-2.6.8 1.1.8 2 0 2.6z"/>'),
  };
  const TAG_CHECK = '<svg class="tag__check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5.5 12.5 4 4 9-9"/></svg>';
  const DAYS_AHEAD = 21;
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const DIAS_C = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const MESES_C = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

  const ICON = {
    users: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2.8 19.5a6.2 6.2 0 0 1 12.4 0M16 4.8a3.4 3.4 0 0 1 0 6.4M18.2 13.6a6.2 6.2 0 0 1 3 5.9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    person: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 20a7 7 0 0 1 14 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    note: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v5.5M12 7.6v.2" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  };

  /* ------------------------------------------------------------------ utilidades */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const pad = (n) => String(n).padStart(2, "0");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktopMq = window.matchMedia("(min-width: 960px)");
  const isWizard = () => !desktopMq.matches;
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* modo privado */ } },
  };

  // Fechas como "YYYY-MM-DD" y horas como "HH:MM", siempre en hora de Madrid (igual que el servidor).
  let madridFmt = null;
  try {
    madridFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  } catch (e) { madridFmt = null; }
  const madridParts = (ts) => {
    if (!madridFmt) {
      const d = new Date(ts);
      return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() };
    }
    const o = {};
    madridFmt.formatToParts(new Date(ts)).forEach((p) => { o[p.type] = p.value; });
    return { year: +o.year, month: +o.month, day: +o.day, hour: +o.hour % 24, minute: +o.minute, second: +o.second };
  };
  const madridNow = () => {
    const p = madridParts(Date.now());
    return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, min: p.hour * 60 + p.minute };
  };
  const toUTC = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const isoOf = (dt) => `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
  const addDays = (iso, n) => { const d = toUTC(iso); d.setUTCDate(d.getUTCDate() + n); return isoOf(d); };
  const today = () => madridNow().date;
  const maxDate = () => addDays(today(), 365);
  const fmtShort = (iso) => { const d = toUTC(iso); return `${DIAS_C[d.getUTCDay()]} ${d.getUTCDate()} ${MESES_C[d.getUTCMonth()]}`; };
  const fmtLong = (iso) => { const d = toUTC(iso); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`; };
  const relDay = (iso) => (iso === today() ? "hoy" : iso === addDays(today(), 1) ? "mañana" : "");
  const dayLabel = (iso) => { const r = relDay(iso); return r ? `${r}, ${fmtShort(iso)}` : fmtShort(iso); };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  const hhmmToMin = (s) => +s.slice(0, 2) * 60 + +s.slice(3, 5);
  const minToHHMM = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
  // De madrugada (antes de las 5:00) cuenta como el final del turno de ese día.
  const sortKey = (h) => { const m = hhmmToMin(h); return m < 300 ? m + 1440 : m; };
  const groupOf = (h) => { const k = sortKey(h); return k <= 960 ? "comida" : k <= 1440 ? "cena" : "madrugada"; };
  const isLate = (h) => hhmmToMin(h) < 300;
  const hourLabel = (h) => (h ? (groupOf(h) === "madrugada" ? `${h} de madrugada` : h) : "");

  // Mismo horario que horas_reserva() en supabase/reservas.sql (se usa si no hay conexión).
  const staticHours = (loc) => {
    const out = [];
    for (let m = 720; m <= 960; m += 30) out.push(m);
    for (let m = 1140; m <= 1410; m += 30) out.push(m);
    out.push(0);
    if (loc === "font") for (let m = 30; m <= 240; m += 30) out.push(m);
    return out.map(minToHHMM);
  };
  // Igual que el servidor: hoy no se puede reservar con menos de 30 min de margen (la madrugada no cuenta).
  const isPast = (iso, h) => {
    const now = madridNow();
    if (iso < now.date) return true;
    if (iso > now.date) return false;
    const m = hhmmToMin(h);
    return m > 300 && m < now.min + 30;
  };

  const telNorm = (v) => { let t = String(v || "").replace(/[^\d+]/g, ""); if (t.startsWith("00")) t = "+" + t.slice(2); return t; };
  const telOk = (t) => /^(\+?34)?[6789]\d{8}$/.test(t) || /^\+\d{8,15}$/.test(t);
  const telPretty = (v) => {
    const t = telNorm(v);
    const m = t.match(/^(\+?34)?([6789]\d{8})$/);
    if (!m) return v.trim();
    const n = m[2];
    return (m[1] ? "+34 " : "") + `${n.slice(0, 3)} ${n.slice(3, 5)} ${n.slice(5, 7)} ${n.slice(7)}`;
  };
  const emailOk = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);

  /* ------------------------------------------------------------------ conexión */
  const params = new URLSearchParams(window.location.search);
  const demoParam = params.get("demo");
  const DEMO = demoParam !== null && !["0", "false", "no"].includes(demoParam);
  const DEMO_FORCE = DEMO && !["", "1", "true", "si"].includes(demoParam) ? demoParam : null;
  const CFG = window.CUBE_CONFIG || {};
  const HAS_BACKEND = Boolean(CFG.supabaseUrl && CFG.supabaseKey);
  let schemaMissing = false; // las tablas de reservas aún no existen (404): usamos el horario fijo

  const request = async (path, body) => {
    if (!HAS_BACKEND) throw Object.assign(new Error("sin conexión configurada"), { status: 0 });
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : 0;
    try {
      const res = await fetch(`${String(CFG.supabaseUrl).replace(/\/$/, "")}/rest/v1/${path}`, {
        method: body ? "POST" : "GET",
        headers: { apikey: CFG.supabaseKey, "Content-Type": "application/json", Accept: "application/json" },
        body: body ? JSON.stringify(body) : undefined,
        signal: ctrl ? ctrl.signal : undefined,
      });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  };

  const realApi = {
    config: () => request("reservas_config?select=local,activa,aforo_franja,max_personas,cerrados,cerrados_semana,aviso"),
    availability: (loc, date) => request("rpc/disponibilidad", { p_local: loc, p_fecha: date }),
    book: (p) => request("rpc/reservar", p),
    cancel: (code, tel) => request("rpc/cancelar_reserva", { p_codigo: code, p_telefono: tel }),
  };

  // Modo demo: datos inventados pero creíbles (algunas horas llenas o casi llenas, un día cerrado).
  const demoHash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const demoApi = {
    async config() {
      await wait(250);
      const closed = addDays(today(), 4);
      return ["day", "fusion", "font"].map((local) => ({
        local, activa: true, aforo_franja: 30, max_personas: 12, cerrados: local === "day" ? [closed] : [],
        aviso: local === "fusion" ? "Aviso de ejemplo (demo): los viernes a partir de las 23:00 hay DJ." : "",
      }));
    },
    async availability(loc, date) {
      await wait(450);
      if (loc === "day" && date === addDays(today(), 4)) return [];
      return staticHours(loc).map((h) => {
        const r = demoHash(loc + date + h) % 10;
        return { hora: h + ":00", libres: r === 0 ? 0 : r === 1 ? 2 : r === 2 ? 5 : 30 };
      });
    },
    async book(p) {
      await wait(1100);
      if (DEMO_FORCE === "red") throw new Error("demo: sin conexión");
      if (DEMO_FORCE) return { error: DEMO_FORCE, max: 12, libres: 2, mensaje: "" };
      const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      return { ok: true, codigo: "R-" + Array.from({ length: 5 }, () => abc[Math.floor(Math.random() * abc.length)]).join(""), demo: true, _p: p.p_local };
    },
    async cancel(code, tel) {
      await wait(800);
      if (DEMO_FORCE === "red") throw new Error("demo: sin conexión");
      return { ok: /^R-[A-Z0-9]{5}$/.test(code) && telNorm(tel).replace(/\D/g, "").length >= 9 };
    },
  };
  const api = DEMO ? demoApi : realApi;

  /* ------------------------------------------------------------------ estado */
  const DEFAULT_CFG = { activa: true, aforo_franja: 30, max_personas: 12, cerrados: [], cerrados_semana: [], aviso: "" };
  const config = { loaded: false, byLoc: {} };
  const cfgFor = (loc) => config.byLoc[loc] || DEFAULT_CFG;
  const maxPeople = () => Math.max(1, Number(cfgFor(S.loc).max_personas) || 12);

  const S = { loc: null, people: null, more: false, moreVal: 9, date: null, hour: null, tags: new Set(), step: 1 };
  let lastBooking = null;
  let busy = false;
  let calMonth = null; // "YYYY-MM"
  let pointerPick = false;
  const avail = new Map();

  /* ------------------------------------------------------------------ DOM */
  const fx = $("#fx");
  const fxStars = $("#fxStars");
  const pickSection = $("#pick");
  const bookSection = $("#book");
  const doneSection = $("#done");
  const pickCards = $$(".card-loc");
  const bookName = $("#bookName");
  const bookLogo = $("#bookLogo");
  const bookNote = $("#bookNote");
  const bookVideo = $("#bookVideo");
  const hero = $("#hero");
  const notice = $("#notice");
  const flow = $("#flow");
  const steps = $$(".step", flow);
  const peopleChips = $("#peopleChips");
  const morePanel = $("#morePanel");
  const moreVal = $("#moreVal");
  const moreNote = $("#moreNote");
  const stepper = $("#stepper");
  const lessBtn = $("#lessBtn");
  const plusBtn = $("#plusBtn");
  const dayChips = $("#dayChips");
  const calToggle = $("#calToggle");
  const calToggleText = $("#calToggleText");
  const calendar = $("#calendar");
  const calGrid = $("#calGrid");
  const calMonthEl = $("#calMonth");
  const hoursEl = $("#hours");
  const hourCtx = $("#hourCtx");
  const fNombre = $("#fNombre");
  const fTel = $("#fTel");
  const fEmail = $("#fEmail");
  const fNotas = $("#fNotas");
  const cNotas = $("#cNotas");
  const tagsEl = $("#tags");
  const sideTicket = $("#sideTicket");
  const reviewTicket = $("#reviewTicket");
  const alertSide = $("#alertSide");
  const alertReview = $("#alertReview");
  const ctaSide = $("#ctaSide");
  const bar = $("#bar");
  const barSum = $("#barSum");
  const barBack = $("#barBack");
  const ctaBar = $("#ctaBar");
  const progressLabel = $("#progressLabel");
  const progressBtns = $$("#progress [data-go]");
  const msg = (n) => $("#msg" + n);

  /* ------------------------------------------------------------------ entrada con la bandera (desde la home) */
  const playFlagReveal = () => {
    const arrivedWithFlag = document.documentElement.classList.contains("flag-enter");
    if (!fx || !fxStars || !arrivedWithFlag) return;
    const radius = Math.min(0.3 * window.innerWidth, 0.14 * window.innerHeight);
    fxStars.innerHTML = Array.from({ length: 8 }, (_, i) => {
      const a = ((20 * i - 70) * Math.PI) / 180;
      const sx = (Math.sin(a) * radius).toFixed(1);
      const sy = (-Math.cos(a) * radius + 0.55 * radius).toFixed(1);
      return `<b style="--sx:${sx}px;--sy:${sy}px;transition-delay:${i * 20}ms">★</b>`;
    }).join("");
    if (reducedMotion) {
      document.documentElement.classList.remove("flag-enter");
      fx.hidden = true;
      return;
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      fx.classList.add("fx--out");
      document.documentElement.classList.remove("flag-enter");
      setTimeout(() => { fx.classList.remove("fx--out"); fxStars.innerHTML = ""; }, 900);
    }));
  };

  /* ------------------------------------------------------------------ configuración */
  const loadConfig = async () => {
    try {
      const rows = await api.config();
      (Array.isArray(rows) ? rows : []).forEach((r) => { config.byLoc[r.local] = { ...DEFAULT_CFG, ...r, cerrados: r.cerrados || [] }; });
    } catch (e) {
      if (e && e.status === 404) schemaMissing = true;
    }
    config.loaded = true;
    if (S.loc) {
      renderNotice();
      renderPeople();
      renderDays();
      if (S.date && dayClosed(S.date)) { S.date = null; S.hour = null; }
      if (S.date) loadAvail(S.loc, S.date, true);
      renderHours();
      renderAll();
    }
  };
  const dayClosed = (iso) => {
    const c = cfgFor(S.loc);
    if (!c.activa) return true;
    if ((c.cerrados || []).includes(iso)) return true;
    // días de la semana cerrados siempre (0 = domingo … 6 = sábado)
    if ((c.cerrados_semana || []).includes(new Date(iso + "T12:00:00").getDay())) return true;
    if (iso < today() || iso > maxDate()) return true;
    if (iso === today()) return !staticHours(S.loc).some((h) => !isPast(iso, h));
    return false;
  };

  /* ------------------------------------------------------------------ disponibilidad */
  const availFor = (loc, date) => avail.get(`${loc}|${date}`);
  const loadAvail = (loc, date, force = false) => {
    const key = `${loc}|${date}`;
    const cur = avail.get(key);
    if (cur && !force && (cur.state === "loading" || Date.now() - cur.t < 60000)) return cur;
    const entry = { t: Date.now(), state: "loading", slots: [] };
    avail.set(key, entry);
    const offline = () => {
      entry.state = "offline";
      entry.slots = staticHours(loc).map((h) => ({ h, libres: null }));
    };
    const done = () => {
      entry.t = Date.now();
      if (avail.get(key) !== entry) return;
      if (S.loc === loc && S.date === date) {
        renderHours();
        checkHourStillFits();
        renderAll();
      }
    };
    if (schemaMissing) { offline(); done(); return entry; }
    api.availability(loc, date)
      .then((rows) => {
        entry.state = "ok";
        entry.slots = (Array.isArray(rows) ? rows : []).map((r) => ({ h: String(r.hora).slice(0, 5), libres: Number(r.libres) }));
      })
      .catch((e) => { if (e && e.status === 404) schemaMissing = true; offline(); })
      .finally(done);
    return entry;
  };
  const slotInfo = (h) => {
    const a = S.date && availFor(S.loc, S.date);
    if (!a || a.state === "loading") return null;
    return a.slots.find((s) => s.h === h) || null;
  };
  const slotFits = (s) => s && (s.libres === null || s.libres >= (S.people || 1));
  const checkHourStillFits = () => {
    if (!S.hour) return;
    const a = availFor(S.loc, S.date);
    if (!a || a.state === "loading") return;
    const s = slotInfo(S.hour);
    if (!s || !slotFits(s) || isPast(S.date, S.hour)) {
      const was = S.hour;
      S.hour = null;
      renderHours();
      setMsg(3, s && s.libres > 0
        ? `A las ${was} solo quedan ${s.libres} plazas para ${S.people}. Elige otra hora.`
        : `Las ${was} ya no está disponible. Elige otra hora.`);
    }
  };

  /* ------------------------------------------------------------------ paso 1: personas */
  const radio = (name, value, checked, disabled, face, extraClass = "", label = "") =>
    `<label class="chip ${extraClass}"><input type="radio" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}${disabled ? " disabled" : ""}${label ? ` aria-label="${esc(label)}"` : ""}><span class="chip__face">${face}</span></label>`;

  const renderPeople = () => {
    const max = maxPeople();
    const top = Math.min(8, max);
    let html = "";
    for (let n = 1; n <= top; n++) {
      html += radio("personas", n, !S.more && S.people === n, false, `<b>${n}</b>`, "", n === 1 ? "1 persona" : `${n} personas`);
    }
    html += radio("personas", "mas", S.more, false, "<span>Más</span>", "", `Más de ${top} personas`);
    peopleChips.innerHTML = html;
    renderMore();
  };
  const renderMore = () => {
    const max = maxPeople();
    morePanel.hidden = !S.more;
    if (!S.more) return;
    if (max > 8) {
      stepper.classList.remove("is-hidden");
      S.moreVal = Math.min(Math.max(S.moreVal, 9), max);
      moreVal.textContent = `${S.moreVal} personas`;
      lessBtn.disabled = S.moreVal <= 9;
      plusBtn.disabled = S.moreVal >= max;
      moreNote.innerHTML = `¿Sois más de ${max}? Para grupos grandes llámanos al <a href="${PHONE_HREF}">${PHONE}</a> y os preparamos la mesa.`;
    } else {
      stepper.classList.add("is-hidden");
      moreNote.innerHTML = `Por la web reservamos hasta ${max} personas. Para grupos grandes llámanos al <a href="${PHONE_HREF}">${PHONE}</a>.`;
    }
  };
  const setPeople = (n, fromPointer) => {
    S.people = n;
    setMsg(1, "");
    if (S.date) renderHours();
    checkHourStillFits();
    renderAll();
    if (fromPointer && n && !S.more) autoAdvance(1);
  };

  /* ------------------------------------------------------------------ paso 2: día */
  const renderDays = () => {
    const t = today();
    let html = "";
    let inList = false;
    for (let i = 0; i < DAYS_AHEAD; i++) {
      const iso = addDays(t, i);
      const d = toUTC(iso);
      const closed = dayClosed(iso);
      const rel = i === 0 ? "Hoy" : i === 1 ? "Mañana" : "";
      const top = rel || DIAS_C[d.getUTCDay()];
      const bottom = closed ? "Cerrado" : MESES_C[d.getUTCMonth()];
      if (S.date === iso) inList = true;
      html += radio("dia", iso, S.date === iso, closed,
        `<small>${top}</small><b>${d.getUTCDate()}</b><em>${bottom}</em>`,
        rel ? "chip--rel" : "",
        `${rel ? rel + ", " : ""}${fmtLong(iso)}${closed ? ", cerrado" : ""}`);
    }
    if (S.date && !inList) {
      const fd = toUTC(S.date);
      const yr = fd.getUTCFullYear() !== toUTC(t).getUTCFullYear() ? ` ${String(fd.getUTCFullYear()).slice(2)}` : "";
      html += radio("dia", S.date, true, false, `<small>${DIAS_C[fd.getUTCDay()]}</small><b>${fd.getUTCDate()}</b><em>${MESES_C[fd.getUTCMonth()]}${yr}</em>`, "", fmtLong(S.date));
    }
    dayChips.innerHTML = html;
    calToggle.classList.toggle("is-on", Boolean(S.date && !inList));
    calToggleText.textContent = S.date && !inList ? cap(fmtShort(S.date)) : "Otra fecha";
  };
  const scrollDayIntoView = (smooth) => {
    const el = dayChips.querySelector("input:checked");
    if (!el) return;
    const chip = el.closest(".chip");
    const left = chip.offsetLeft - dayChips.clientWidth / 2 + chip.clientWidth / 2;
    dayChips.scrollTo({ left: Math.max(0, left), behavior: smooth && !reducedMotion ? "smooth" : "auto" });
  };
  const setDate = (iso, fromPointer) => {
    if (!iso || dayClosed(iso)) return;
    const changed = S.date !== iso;
    S.date = iso;
    setMsg(2, "");
    if (changed) { S.hour = null; setMsg(3, ""); }
    renderDays();
    scrollDayIntoView(true);
    loadAvail(S.loc, iso);
    renderHours();
    renderAll();
    if (fromPointer) autoAdvance(2);
  };

  // Calendario "Otra fecha"
  const renderCalendar = () => {
    const t = today();
    const max = maxDate();
    if (!calMonth) calMonth = (S.date || t).slice(0, 7);
    const [y, m] = calMonth.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7; // lunes primero
    calMonthEl.textContent = `${MESES[m - 1]} ${y}`;
    $("#calPrev").disabled = calMonth <= t.slice(0, 7);
    $("#calNext").disabled = calMonth >= max.slice(0, 7);
    let html = "";
    for (let i = 0; i < lead; i++) html += '<span class="cal__day is-pad"></span>';
    for (let d = 1; d <= daysIn; d++) {
      const iso = `${y}-${pad(m)}-${pad(d)}`;
      const off = dayClosed(iso);
      html += `<button type="button" class="cal__day${iso === t ? " is-today" : ""}" data-date="${iso}" aria-pressed="${S.date === iso}"${off ? " disabled" : ""} aria-label="${esc(fmtLong(iso))}${off ? ", no disponible" : ""}">${d}</button>`;
    }
    calGrid.innerHTML = html;
  };
  const toggleCalendar = (open) => {
    const show = open ?? calendar.hidden;
    calendar.hidden = !show;
    calToggle.setAttribute("aria-expanded", String(show));
    if (show) {
      calMonth = (S.date || today()).slice(0, 7);
      renderCalendar();
      const target = calGrid.querySelector('[aria-pressed="true"]') || calGrid.querySelector(".cal__day:not(:disabled):not(.is-pad)");
      if (target) target.focus({ preventScroll: true });
      calendar.scrollIntoView({ block: "nearest", behavior: reducedMotion ? "auto" : "smooth" });
    }
  };
  const shiftMonth = (delta) => {
    const [y, m] = calMonth.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    calMonth = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
    renderCalendar();
  };

  /* ------------------------------------------------------------------ paso 3: hora */
  const GROUPS = [
    { key: "comida", label: "Comida", range: "12:00 – 16:00", icon: ICON.sun },
    { key: "cena", label: "Cena", range: "19:00 – 00:00", icon: ICON.moon },
    { key: "madrugada", label: "Madrugada", range: "00:30 – 04:00", icon: ICON.star },
  ];
  const renderHours = () => {
    hourCtx.textContent = S.date ? cap(dayLabel(S.date)) + (S.people ? ` · ${S.people} ${S.people === 1 ? "persona" : "personas"}` : "") : "";
    hoursEl.setAttribute("aria-busy", "false");
    if (!S.date) {
      hoursEl.innerHTML = '<p class="hours__empty">Elige primero el día y aquí verás las horas libres.</p>';
      return;
    }
    const a = availFor(S.loc, S.date) || loadAvail(S.loc, S.date);
    if (a.state === "loading") {
      hoursEl.setAttribute("aria-busy", "true");
      hoursEl.innerHTML = `<div class="hours__group"><p class="visually-hidden">Buscando horas libres…</p><div class="slots">${'<span class="skel"></span>'.repeat(8)}</div></div>`;
      return;
    }
    const slots = a.slots.filter((s) => !isPast(S.date, s.h)).sort((x, y) => sortKey(x.h) - sortKey(y.h));
    if (!slots.length) {
      hoursEl.innerHTML = a.slots.length
        ? `<p class="hours__empty">Por hoy ya no quedan horas para reservar online. Prueba otro día o llámanos al <a href="${PHONE_HREF}">${PHONE}</a>.</p>`
        : `<p class="hours__empty">Ese día no tenemos reservas online. Prueba otro día o llámanos al <a href="${PHONE_HREF}">${PHONE}</a>.</p>`;
      return;
    }
    const people = S.people || 1;
    let anyFree = false;
    const html = GROUPS.map((g) => {
      const list = slots.filter((s) => groupOf(s.h) === g.key);
      if (!list.length) return "";
      const chips = list.map((s) => {
        const full = s.libres === 0;
        const short = !full && s.libres !== null && s.libres < people;
        const few = !full && !short && s.libres !== null && s.libres <= 6;
        const disabled = full || short;
        if (!disabled) anyFree = true;
        const sub = full ? "<small>Completo</small>" : short ? `<small>Solo ${s.libres}</small>` : few ? `<small>Quedan ${s.libres}</small>` : "";
        const label = `${hourLabel(s.h)}${full ? ", completo" : short ? `, solo quedan ${s.libres} plazas` : few ? `, quedan ${s.libres} plazas` : ""}`;
        return radio("hora", s.h, S.hour === s.h, disabled, `<b>${s.h}</b>${sub}`, full ? "chip--full" : few ? "chip--few" : short ? "chip--short" : "", label);
      }).join("");
      return `<div class="hours__group" role="radiogroup" aria-label="${g.label}"><h3>${g.icon}${g.label} <small>${g.range}</small></h3><div class="slots">${chips}</div></div>`;
    }).join("");
    hoursEl.innerHTML = html + (anyFree ? "" : `<p class="hours__empty">Ese día ya no queda sitio para ${people}. Prueba otro día o llámanos al <a href="${PHONE_HREF}">${PHONE}</a>.</p>`);
  };

  /* ------------------------------------------------------------------ paso 4: datos */
  const FIELDS = {
    nombre: { el: fNombre, err: "#eNombre", check: (v) => (!v.trim() ? "Dinos a nombre de quién reservamos." : v.trim().length < 2 ? "El nombre es demasiado corto." : "") },
    telefono: { el: fTel, err: "#eTel", check: (v) => (!v.trim() ? "Necesitamos un teléfono por si tenemos que avisarte." : !telOk(telNorm(v)) ? "Revisa el teléfono: 9 cifras, por ejemplo 612 345 678 (o con prefijo, +34…)." : "") },
    email: { el: fEmail, err: "#eEmail", check: (v) => (v.trim() && !emailOk(v.trim()) ? "Ese email no parece correcto. Puedes dejarlo vacío." : "") },
  };
  const touched = new Set();
  const serverErr = {}; // errores que devuelve el servidor: se quedan hasta que la persona cambia el campo
  const setFieldError = (key, text) => {
    const f = FIELDS[key];
    $(f.err).textContent = text;
    f.el.setAttribute("aria-invalid", text ? "true" : "false");
  };
  const validateField = (key, show) => {
    const f = FIELDS[key];
    const v = f.el.value;
    const error = f.check(v) || serverErr[key] || "";
    const box = f.el.closest(".field");
    box.classList.toggle("is-ok", !error && v.trim() !== "");
    if (show || touched.has(key)) setFieldError(key, error);
    else if (!error) setFieldError(key, "");
    return !error;
  };
  const fieldsValid = (show) => {
    let firstBad = null;
    Object.keys(FIELDS).forEach((k) => {
      if (show) touched.add(k);
      if (!validateField(k, show) && !firstBad) firstBad = FIELDS[k].el;
    });
    return { ok: !firstBad, firstBad };
  };
  const renderTags = () => {
    tagsEl.innerHTML = TAGS.map((t) => `<button type="button" class="tag" data-tag="${esc(t)}" aria-pressed="${S.tags.has(t)}">${TAG_ICON[t] || ICON.plus}<span>${esc(t)}</span>${TAG_CHECK}</button>`).join("");
  };
  const notesText = () => {
    const free = fNotas.value.trim();
    const tags = Array.from(S.tags).join(", ");
    return [tags, free].filter(Boolean).join(". ").slice(0, 300);
  };
  const updateCount = () => {
    const n = fNotas.value.length;
    cNotas.textContent = n > 160 ? `${n} / ${fNotas.maxLength}` : "";
  };

  /* ------------------------------------------------------------------ pasos, resumen y barra */
  const isDone = (n) => {
    if (n === 1) return Boolean(S.people);
    if (n === 2) return Boolean(S.date) && !dayClosed(S.date);
    if (n === 3) return Boolean(S.hour);
    if (n === 4) return fieldsValid(false).ok;
    return false;
  };
  const firstIncomplete = () => { for (let n = 1; n <= 4; n++) if (!isDone(n)) return n; return 5; };

  const setMsg = (n, text, info = false) => {
    const el = msg(n);
    if (!el) return;
    el.classList.toggle("is-info", info);
    el.innerHTML = text;
  };
  const missingText = {
    1: "Elige cuántos sois para seguir.",
    2: "Elige un día para seguir.",
    3: "Elige una hora para seguir.",
    4: "Revisa tus datos: falta algo por completar.",
  };
  const showMissing = (n) => {
    if (n === 1) {
      if (S.more && maxPeople() <= 8) setMsg(1, `Para grupos de más de ${maxPeople()}, llámanos al <a href="${PHONE_HREF}">${PHONE}</a>.`);
      else setMsg(1, missingText[1]);
      if (!reducedMotion) { peopleChips.classList.remove("is-shake"); void peopleChips.offsetWidth; peopleChips.classList.add("is-shake"); }
    } else if (n === 4) {
      const { firstBad } = fieldsValid(true);
      setMsg(4, "");
      if (firstBad) firstBad.focus();
      return;
    } else {
      setMsg(n, missingText[n]);
    }
  };

  const goStep = (target, opts = {}) => {
    const { focus = true, push = true } = opts;
    let n = Math.max(1, Math.min(5, target));
    const first = firstIncomplete();
    if (n > first) n = first;
    const prev = S.step;
    S.step = n;
    steps.forEach((s) => {
      const cur = Number(s.dataset.step) === n;
      s.classList.toggle("is-current", cur);
      s.classList.toggle("is-back", cur && n < prev);
    });
    if (n === 2) scrollDayIntoView(false);
    if (n === 3 && S.date) { loadAvail(S.loc, S.date); renderHours(); }
    renderAll();
    if (!isWizard()) return;
    if (push && n > prev) {
      try { history.pushState({ step: n }, "", window.location.href); } catch (e) { /* sin historial */ }
    }
    const flowTop = flow.getBoundingClientRect().top + window.scrollY - 10;
    if (n !== prev && (window.scrollY > flowTop || n > 1)) window.scrollTo({ top: flowTop, behavior: reducedMotion ? "auto" : "smooth" });
    if (focus && n !== prev) {
      const title = steps[n - 1].querySelector(".step__title");
      if (title) setTimeout(() => title.focus({ preventScroll: true }), 60);
    }
  };
  const autoAdvance = (from) => {
    if (!isWizard() || S.step !== from) return;
    setTimeout(() => { if (S.step === from && isDone(from)) goStep(from + 1); }, reducedMotion ? 0 : 340);
  };
  const scrollToStep = (n, focus = true) => {
    const el = steps[n - 1];
    const top = el.getBoundingClientRect().top + window.scrollY - 16;
    window.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
    const title = el.querySelector(".step__title");
    if (focus && title) setTimeout(() => title.focus({ preventScroll: true }), reducedMotion ? 0 : 350);
  };
  const goToStepUI = (n, focus = true) => (isWizard() ? goStep(n, { focus }) : scrollToStep(n, focus));

  const summaryParts = () => {
    const loc = LOCATIONS[S.loc];
    return {
      people: S.people ? `Mesa para ${S.people}` : "",
      day: S.date ? (relDay(S.date) || fmtShort(S.date)) : "",
      hour: S.hour ? hourLabel(S.hour) : "",
      loc: loc ? loc.title : "",
    };
  };
  const ticketHTML = (withEdit) => {
    const loc = LOCATIONS[S.loc] || LOCATIONS.day;
    const nombre = fNombre.value.trim();
    const tel = fTel.value.trim();
    const email = fEmail.value.trim();
    const notas = notesText();
    const cfg = cfgFor(S.loc);
    const row = (icon, k, v, placeholder, step, extraClass = "") => `<li class="tk__row ${v ? "" : "is-empty"} ${extraClass}" data-row="${step}">${icon}<span><span class="tk__k">${k}</span><span class="tk__v">${v ? esc(v) : placeholder}</span></span>${withEdit ? `<button type="button" class="tk__edit" data-go="${step}" aria-label="${v ? "Cambiar" : "Elegir"} ${k.toLowerCase()}">${v ? "Cambiar" : "Elegir"}</button>` : ""}</li>`;
    const datos = nombre && telOk(telNorm(tel)) ? `${nombre} · ${telPretty(tel)}${email ? ` · ${email}` : ""}` : "";
    return `<div class="tk__in">
      <div class="tk__head"><img src="${loc.logo}" alt="" width="48" height="48"><div><small>Tu reserva en</small><b>${esc(loc.title)}</b></div></div>
      <ul class="tk__rows">
        ${row(ICON.users, "Personas", S.people ? `${S.people} ${S.people === 1 ? "persona" : "personas"}` : "", "¿Cuántos sois?", 1)}
        ${row(ICON.cal, "Día", S.date ? cap(dayLabel(S.date)) : "", "Elige el día", 2)}
        ${row(ICON.clock, "Hora", S.hour ? hourLabel(S.hour) : "", "Elige la hora", 3)}
        ${row(ICON.person, "A nombre de", datos, "Tus datos", 4)}
        ${notas ? row(ICON.note, "Peticiones", notas, "", 4) : ""}
      </ul>
      ${cfg.aviso && cfg.activa ? `<p class="tk__aviso">${esc(cfg.aviso)}</p>` : ""}
    </div>`;
  };
  let lastSummary = "";
  const renderAll = () => {
    if (!S.loc) return;
    // pasos hechos
    steps.forEach((s) => s.classList.toggle("is-done", Number(s.dataset.step) <= 4 && isDone(Number(s.dataset.step))));
    // progreso (móvil)
    const first = firstIncomplete();
    progressLabel.textContent = `Paso ${S.step} de 5`;
    progressBtns.forEach((b) => {
      const n = Number(b.dataset.go);
      b.classList.toggle("is-current", n === S.step);
      b.classList.toggle("is-done", n < S.step || (n <= 4 && isDone(n) && n < first));
      b.disabled = n > first;
      if (n === S.step) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    // tickets
    const p = summaryParts();
    const key = JSON.stringify([p, fNombre.value, fTel.value, fEmail.value, notesText(), S.loc, cfgFor(S.loc).aviso]);
    if (key !== lastSummary) {
      const prevValues = $$(".tk__v", sideTicket).map((e) => e.textContent);
      sideTicket.innerHTML = ticketHTML(true);
      reviewTicket.innerHTML = ticketHTML(true);
      if (lastSummary) {
        $$(".tk__row", sideTicket).forEach((r, i) => {
          const v = r.querySelector(".tk__v").textContent;
          if (prevValues[i] !== undefined && prevValues[i] !== v && !r.classList.contains("is-empty")) r.classList.add("is-pulse");
        });
      }
      lastSummary = key;
    }
    // barra del móvil
    const bits = [p.people, p.day, p.hour].filter(Boolean);
    barSum.innerHTML = bits.length
      ? `<span>${esc(bits.join(" · "))}</span> <i>· ${esc(LOCATIONS[S.loc].title)}</i>`
      : `<i>${esc(LOCATIONS[S.loc].title)} · elige personas, día y hora</i>`;
    const isLast = S.step === 5;
    setCtaText(ctaBar, isLast ? "Reservar mesa" : S.step === 4 ? "Revisar y reservar" : "Siguiente");
    ctaBar.classList.toggle("is-wait", !isLast && !isDone(S.step));
    ctaSide.classList.toggle("is-wait", first < 5);
    barBack.hidden = S.step === 1;
  };
  const setCtaText = (btn, text) => { const t = btn.querySelector(".cta__text"); if (t.textContent !== text) t.textContent = text; };
  const measureBar = () => {
    const h = bar.hidden || getComputedStyle(bar).display === "none" ? 0 : bar.offsetHeight;
    document.documentElement.style.setProperty("--bar-h", h + "px");
  };

  /* ------------------------------------------------------------------ avisos del local */
  const renderNotice = () => {
    const c = cfgFor(S.loc);
    const off = !c.activa;
    bookSection.classList.toggle("is-off", off);
    if (off) {
      notice.hidden = false;
      notice.className = "notice notice--off";
      notice.innerHTML = `${ICON.info}<p>${c.aviso ? esc(c.aviso) + " " : ""}Ahora mismo ${esc(LOCATIONS[S.loc].title)} no acepta reservas online. Llámanos al <a href="${PHONE_HREF}">${PHONE}</a> y te buscamos mesa.</p>`;
    } else {
      notice.hidden = true;
      notice.innerHTML = "";
    }
    document.body.classList.toggle("is-booking", !off && !bookSection.hidden);
    measureBar();
  };

  /* ------------------------------------------------------------------ reservar */
  const showAlert = (html) => { alertSide.innerHTML = html; alertReview.innerHTML = html; };
  const callAlert = (text) => showAlert(`<p>${text}</p><a class="btn" href="${PHONE_HREF}">Llamar al ${PHONE}</a>`);
  const setBusy = (on) => {
    busy = on;
    [ctaSide, ctaBar].forEach((b) => {
      b.classList.toggle("is-busy", on);
      b.setAttribute("aria-busy", String(on));
    });
    setCtaText(ctaSide, on ? "Reservando…" : "Reservar mesa");
    if (on) setCtaText(ctaBar, "Reservando…");
    else renderAll();
  };

  const submit = async () => {
    if (busy || !S.loc) return;
    showAlert("");
    const first = firstIncomplete();
    if (first < 5) {
      goToStepUI(first);
      showMissing(first);
      return;
    }
    const payload = {
      p_local: S.loc,
      p_fecha: S.date,
      p_hora: S.hour,
      p_personas: S.people,
      p_nombre: fNombre.value.trim(),
      p_telefono: telNorm(fTel.value),
      p_email: fEmail.value.trim(),
      p_notas: notesText(),
    };
    setBusy(true);
    let res = null;
    try {
      res = await api.book(payload);
    } catch (e) {
      res = { error: "red" };
    }
    setBusy(false);
    if (res && res.ok && res.codigo) {
      success(res.codigo, payload);
      return;
    }
    handleBookError(res || { error: "red" });
  };

  const handleBookError = (r) => {
    const err = r && r.error;
    const to = (n, text) => {
      goToStepUI(n);
      setMsg(n, text);
    };
    switch (err) {
      case "completo":
        S.hour = null;
        loadAvail(S.loc, S.date, true);
        renderHours();
        to(3, r.libres > 0
          ? `Vaya, a esa hora solo quedan ${r.libres} plazas. Te hemos actualizado las horas: elige otra.`
          : "Vaya, esa hora se acaba de llenar. Te hemos actualizado las horas: elige otra.");
        break;
      case "hora":
        S.hour = null;
        renderHours();
        to(3, "Esa hora no se puede reservar. Elige otra, por favor.");
        break;
      case "hora_pasada":
        S.hour = null;
        loadAvail(S.loc, S.date, true);
        renderHours();
        to(3, "Esa hora ya ha pasado o está muy cerca: reserva con al menos 30 minutos de margen. Elige otra.");
        break;
      case "fecha":
        to(2, "Esa fecha no se puede reservar. Elige un día a partir de hoy (hasta un año vista).");
        break;
      case "dia_cerrado":
        config.byLoc[S.loc] = { ...cfgFor(S.loc), cerrados: [...(cfgFor(S.loc).cerrados || []), S.date] };
        S.date = null;
        S.hour = null;
        renderDays();
        renderHours();
        to(2, "Ese día no abrimos reservas. Elige otro día, por favor.");
        break;
      case "personas": {
        const max = Number(r.max) || maxPeople();
        config.byLoc[S.loc] = { ...cfgFor(S.loc), max_personas: max };
        if (S.people > max) { S.people = null; S.more = S.more && max > 8; }
        renderPeople();
        to(1, `Por la web podemos reservar hasta ${max} personas. Para grupos más grandes, llámanos al <a href="${PHONE_HREF}">${PHONE}</a>.`);
        break;
      }
      case "nombre":
        serverErr.nombre = "Escribe tu nombre (al menos 2 letras).";
        touched.add("nombre");
        goToStepUI(4, false);
        setFieldError("nombre", serverErr.nombre);
        fNombre.focus();
        break;
      case "telefono":
        serverErr.telefono = "Ese teléfono no nos sirve. Escribe 9 cifras, por ejemplo 612 345 678.";
        touched.add("telefono");
        goToStepUI(4, false);
        setFieldError("telefono", serverErr.telefono);
        fTel.focus();
        break;
      case "email":
        serverErr.email = "Ese email no parece correcto. Corrígelo o déjalo vacío.";
        touched.add("email");
        goToStepUI(4, false);
        setFieldError("email", serverErr.email);
        fEmail.focus();
        break;
      case "repetida":
        callAlert(`Ya tienes dos reservas ese día con este teléfono. Si quieres cambiar algo, llámanos.`);
        break;
      case "cerrado":
        config.byLoc[S.loc] = { ...cfgFor(S.loc), activa: false, aviso: r.mensaje || cfgFor(S.loc).aviso };
        callAlert(`${r.mensaje ? esc(r.mensaje) + " " : ""}Ahora mismo este local no acepta reservas online.`);
        break;
      case "local":
        callAlert("No encontramos este restaurante. Vuelve a elegirlo o llámanos.");
        break;
      default:
        callAlert("Ahora mismo no podemos reservar online, llámanos al " + PHONE + ". Tus datos siguen aquí por si quieres volver a intentarlo.");
    }
    renderAll();
  };

  /* ------------------------------------------------------------------ reserva hecha */
  const success = (codigo, p) => {
    lastBooking = { codigo, loc: S.loc, date: p.p_fecha, hour: p.p_hora, people: p.p_personas, nombre: p.p_nombre, tel: p.p_telefono, notas: p.p_notas };
    store.set("cube_reserva_datos", { nombre: p.p_nombre, telefono: fTel.value.trim(), email: p.p_email });
    store.set("cube_ultima_reserva", { codigo, telefono: p.p_telefono });
    const loc = LOCATIONS[S.loc];
    $("#passLogo").src = loc.logo;
    $("#passLoc").textContent = loc.title;
    $("#passCode").textContent = codigo;
    $("#copied").textContent = "";
    $("#mapsBtn").href = loc.maps;
    const firstName = p.p_nombre.split(/\s+/)[0];
    $("#doneSub").textContent = `Te esperamos, ${firstName}. ${DEMO ? "(Reserva de prueba: no se ha guardado.)" : ""}`.trim();
    const late = isLate(p.p_hora) && groupOf(p.p_hora) === "madrugada";
    const items = [
      ["Día", cap(fmtLong(p.p_fecha)) + (late ? " (madrugada)" : "")],
      ["Hora", p.p_hora],
      ["Personas", `${p.p_personas} ${p.p_personas === 1 ? "persona" : "personas"}`],
      ["A nombre de", p.p_nombre],
    ];
    if (p.p_notas) items.push(["Peticiones", p.p_notas, "wide"]);
    $("#passGrid").innerHTML = items.map(([k, v, c]) => `<div class="${c || ""}"><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");

    // limpiar la selección para una próxima reserva (los datos de contacto se quedan)
    S.people = null; S.more = false; S.date = null; S.hour = null; S.tags.clear();
    fNotas.value = "";
    lastSummary = "";
    renderPeople(); renderDays(); renderTags(); renderHours(); updateCount();
    S.step = 1;
    steps.forEach((s) => s.classList.toggle("is-current", s.dataset.step === "1"));

    bookSection.hidden = true;
    doneSection.hidden = false;
    document.body.classList.remove("is-booking");
    measureBar();
    try { history.pushState({ done: true }, "", window.location.href); } catch (e) { /* nada */ }
    window.scrollTo({ top: 0, behavior: "auto" });
    $("#doneTitle").focus({ preventScroll: true });
    confetti();
  };
  const confetti = () => {
    if (reducedMotion) return;
    const box = $("#confetti");
    const colors = ["#ffcf00", "#e21b1b", "#ff9500", "#fbeee0", "#0033ff", "#603b2a"];
    box.innerHTML = Array.from({ length: 42 }, (_, i) => {
      const left = Math.random() * 100;
      const x = (Math.random() - 0.5) * 160;
      const r = 360 + Math.random() * 540;
      const d = 2.2 + Math.random() * 1.4;
      const w = Math.random() * 0.5;
      const shape = i % 3 === 0 ? "border-radius:50%;height:9px" : "";
      return `<i style="left:${left}%;background:${colors[i % colors.length]};--x:${x.toFixed(0)}px;--r:${r.toFixed(0)}deg;--d:${d.toFixed(2)}s;--w:${w.toFixed(2)}s;${shape}"></i>`;
    }).join("");
    setTimeout(() => { box.innerHTML = ""; }, 4500);
  };
  const hideDone = () => { doneSection.hidden = true; };

  // .ics para añadir al calendario (hora de Madrid pasada a UTC)
  const tzOffset = (ts) => {
    const p = madridParts(ts);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ts / 1000) * 1000;
  };
  const madridToUTC = (y, mo, d, h, mi) => {
    const guess = Date.UTC(y, mo - 1, d, h, mi);
    let utc = guess - tzOffset(guess);
    const off2 = tzOffset(utc);
    if (guess - off2 !== utc) utc = guess - off2;
    return new Date(utc);
  };
  const icsStamp = (dt) => dt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const icsEsc = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const icsFold = (line) => {
    const out = [];
    let s = line;
    while (s.length > 74) { out.push(s.slice(0, 74)); s = " " + s.slice(74); }
    out.push(s);
    return out.join("\r\n");
  };
  const downloadIcs = () => {
    const b = lastBooking;
    if (!b) return;
    const loc = LOCATIONS[b.loc];
    const [y, m, d] = b.date.split("-").map(Number);
    const [hh, mm] = b.hour.split(":").map(Number);
    const start = madridToUTC(y, m, d + (hh < 5 ? 1 : 0), hh, mm);
    const end = new Date(start.getTime() + 2 * 3600 * 1000);
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//The Cube del Alma//Reservas//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:${b.codigo}@thecube-reservas`,
      `DTSTAMP:${icsStamp(new Date())}`,
      `DTSTART:${icsStamp(start)}`,
      `DTEND:${icsStamp(end)}`,
      `SUMMARY:${icsEsc(`Mesa en ${loc.title} (${b.people} ${b.people === 1 ? "persona" : "personas"})`)}`,
      `LOCATION:${icsEsc(loc.address)}`,
      `DESCRIPTION:${icsEsc(`Código de reserva: ${b.codigo}\nA nombre de: ${b.nombre}${b.notas ? `\nPeticiones: ${b.notas}` : ""}\nSi no puedes venir, llámanos al ${PHONE} o cancélala con tu código en la web.\nCómo llegar: ${loc.maps}`)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Reserva en The Cube", "TRIGGER:-PT2H", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR",
    ].map(icsFold).join("\r\n") + "\r\n";
    const blob = new Blob([lines], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reserva-the-cube-${b.codigo}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  /* ------------------------------------------------------------------ cancelar */
  const dlg = $("#cancelDlg");
  const cCode = $("#cCode");
  const cTel = $("#cTel");
  const cResult = $("#cancelResult");
  const cSubmit = $("#cancelSubmit");
  const openCancel = (code, tel) => {
    const last = store.get("cube_ultima_reserva") || {};
    cCode.value = code || (lastBooking && lastBooking.codigo) || last.codigo || "";
    cTel.value = tel || (lastBooking && telPretty(lastBooking.tel)) || (last.telefono ? telPretty(last.telefono) : "");
    cResult.textContent = "";
    cResult.className = "dlg__result";
    ["#eCode", "#eCTel"].forEach((s) => { $(s).textContent = ""; });
    [cCode, cTel].forEach((el) => el.removeAttribute("aria-invalid"));
    cSubmit.disabled = false;
    cSubmit.textContent = "Cancelar reserva";
    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
    (cCode.value ? cTel : cCode).focus();
  };
  const closeCancel = () => { if (typeof dlg.close === "function") dlg.close(); else dlg.removeAttribute("open"); };
  const normCode = (v) => {
    const t = String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const body = t.startsWith("R") && t.length === 6 ? t.slice(1) : t;
    return body.length === 5 ? `R-${body}` : String(v || "").trim().toUpperCase();
  };
  const submitCancel = async (e) => {
    e.preventDefault();
    const code = normCode(cCode.value);
    const tel = telNorm(cTel.value);
    let bad = false;
    if (!/^R-[A-Z0-9]{5}$/.test(code)) { $("#eCode").textContent = "El código tiene esta forma: R-ABCDE."; cCode.setAttribute("aria-invalid", "true"); bad = true; }
    else { $("#eCode").textContent = ""; cCode.removeAttribute("aria-invalid"); }
    if (tel.replace(/\D/g, "").length < 9) { $("#eCTel").textContent = "Escribe el teléfono de la reserva."; cTel.setAttribute("aria-invalid", "true"); bad = true; }
    else { $("#eCTel").textContent = ""; cTel.removeAttribute("aria-invalid"); }
    if (bad) { (cCode.getAttribute("aria-invalid") ? cCode : cTel).focus(); return; }
    cCode.value = code;
    cSubmit.disabled = true;
    cSubmit.textContent = "Cancelando…";
    cResult.textContent = "";
    let r = null;
    try { r = await api.cancel(code, tel); } catch (err) { r = null; }
    cSubmit.disabled = false;
    cSubmit.textContent = "Cancelar reserva";
    if (r && r.ok) {
      cResult.className = "dlg__result is-ok";
      cResult.innerHTML = `Reserva ${esc(code)} cancelada. Gracias por avisarnos, así la mesa le llega a otra persona.`;
      cSubmit.disabled = true;
      if (lastBooking && lastBooking.codigo === code) lastBooking.cancelled = true;
      if (S.loc && S.date) loadAvail(S.loc, S.date, true);
    } else if (r) {
      cResult.className = "dlg__result is-bad";
      cResult.innerHTML = `No encontramos una reserva activa con ese código y teléfono (o ya era de un día pasado). Revisa los datos o llámanos al <a href="${PHONE_HREF}">${PHONE}</a>.`;
    } else {
      cResult.className = "dlg__result is-bad";
      cResult.innerHTML = `Ahora mismo no podemos cancelar online. Llámanos al <a href="${PHONE_HREF}">${PHONE}</a> y lo hacemos nosotros.`;
    }
  };

  /* ------------------------------------------------------------------ elegir local (con transiciones) */
  let currentLocation = null;
  let isTransitioning = false;
  const canViewTransition = typeof document.startViewTransition === "function" && !reducedMotion;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);

  const clearViewTransitionNames = () => {
    document.documentElement.classList.remove("vt-active");
    bookLogo.style.viewTransitionName = "";
    bookName.style.viewTransitionName = "";
    pickCards.forEach((card) => {
      const logo = card.querySelector(".card-loc__logo");
      const label = card.querySelector("b");
      if (logo) logo.style.viewTransitionName = "";
      if (label) label.style.viewTransitionName = "";
    });
  };
  const triggerEnter = (section) => {
    section.classList.remove("is-entering", "is-leaving");
    void section.offsetWidth;
    section.classList.add("is-entering");
  };
  const setVideo = (loc) => {
    hero.style.backgroundImage = `url("${loc.poster}")`;
    if (reducedMotion || saveData) { bookVideo.removeAttribute("src"); bookVideo.hidden = true; return; }
    bookVideo.hidden = false;
    if (bookVideo.getAttribute("src") !== loc.video) {
      bookVideo.src = loc.video;
      bookVideo.poster = loc.poster;
    }
    const pr = bookVideo.play();
    if (pr && typeof pr.catch === "function") pr.catch(() => {});
  };

  const applyLocation = (key, updateUrl = true, animate = true) => {
    const loc = LOCATIONS[key];
    if (!loc) return;
    const changed = S.loc !== key;
    currentLocation = key;
    S.loc = key;
    document.body.dataset.loc = key;
    bookName.textContent = loc.name;
    bookLogo.src = loc.logo;
    bookLogo.alt = "";
    bookNote.textContent = loc.note;
    setVideo(loc);
    document.title = `${loc.title} · Reservar mesa`;

    hideDone();
    pickSection.hidden = true;
    pickSection.classList.remove("is-leaving", "is-entering");
    pickCards.forEach((c) => c.classList.remove("is-chosen"));
    bookSection.hidden = false;
    bookSection.classList.remove("is-leaving", "is-entering");
    if (animate) triggerEnter(bookSection);

    if (changed) {
      S.hour = null;
      [1, 2, 3].forEach((n) => setMsg(n, ""));
      showAlert("");
      if (S.people && S.people > maxPeople()) S.people = null;
      if (S.date && dayClosed(S.date)) S.date = null;
      lastSummary = "";
    }
    renderNotice();
    renderPeople();
    renderDays();
    if (S.date) loadAvail(key, S.date);
    renderHours();
    if (calendar.hidden === false) renderCalendar();
    S.step = Math.min(S.step || 1, firstIncomplete());
    goStep(S.step, { focus: false, push: false });
    renderAll();
    measureBar();

    if (updateUrl) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("loc", key);
        window.history.replaceState(null, "", url);
      } catch (e) { /* nada */ }
    }
    window.scrollTo({ top: 0, behavior: !animate || reducedMotion ? "auto" : "smooth" });
  };

  const setLocation = (key, updateUrl = true, clickedCard = null) => {
    if (!LOCATIONS[key] || isTransitioning) return;
    const card = clickedCard || document.querySelector(`.card-loc[data-loc="${key}"]`);
    if (!pickSection.hidden && canViewTransition && card) {
      isTransitioning = true;
      clearViewTransitionNames();
      pickSection.classList.remove("is-entering", "is-leaving");
      bookSection.classList.remove("is-entering", "is-leaving");
      document.documentElement.classList.add("vt-active");
      const cardLogo = card.querySelector(".card-loc__logo");
      const cardName = card.querySelector("b");
      if (cardLogo) cardLogo.style.viewTransitionName = "loc-logo";
      if (cardName) cardName.style.viewTransitionName = "loc-name";
      const transition = document.startViewTransition(async () => {
        if (cardLogo) cardLogo.style.viewTransitionName = "";
        if (cardName) cardName.style.viewTransitionName = "";
        applyLocation(key, updateUrl, false);
        bookLogo.style.viewTransitionName = "loc-logo";
        bookName.style.viewTransitionName = "loc-name";
        if (typeof bookLogo.decode === "function") await bookLogo.decode().catch(() => {});
      });
      if (transition.ready) transition.ready.catch(() => {});
      transition.finished.catch(() => {}).then(() => { clearViewTransitionNames(); isTransitioning = false; });
      return;
    }
    if (!pickSection.hidden && !reducedMotion) {
      isTransitioning = true;
      document.body.dataset.loc = key;
      pickCards.forEach((c) => c.classList.toggle("is-chosen", c === card));
      pickSection.classList.remove("is-entering");
      pickSection.classList.add("is-leaving");
      setTimeout(() => { applyLocation(key, updateUrl, true); isTransitioning = false; }, 280);
      return;
    }
    applyLocation(key, updateUrl, true);
  };

  const applyPicker = (animate = true) => {
    currentLocation = null;
    document.body.dataset.loc = "";
    document.body.classList.remove("is-booking");
    bookSection.hidden = true;
    hideDone();
    bookSection.classList.remove("is-leaving", "is-entering");
    pickSection.hidden = false;
    pickSection.classList.remove("is-leaving", "is-entering");
    if (animate) triggerEnter(pickSection);
    document.title = "Reservar mesa · The Cube del Alma";
    bookVideo.pause();
    measureBar();
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("loc");
      window.history.replaceState(null, "", url);
    } catch (e) { /* nada */ }
    window.scrollTo({ top: 0, behavior: !animate || reducedMotion ? "auto" : "smooth" });
  };

  const showPicker = () => {
    if (isTransitioning) return;
    if (!bookSection.hidden && canViewTransition && currentLocation) {
      const targetCard = document.querySelector(`.card-loc[data-loc="${currentLocation}"]`);
      if (targetCard) {
        isTransitioning = true;
        clearViewTransitionNames();
        bookSection.classList.remove("is-entering", "is-leaving");
        pickSection.classList.remove("is-entering", "is-leaving");
        document.documentElement.classList.add("vt-active");
        bookLogo.style.viewTransitionName = "loc-logo";
        bookName.style.viewTransitionName = "loc-name";
        const transition = document.startViewTransition(() => {
          bookLogo.style.viewTransitionName = "";
          bookName.style.viewTransitionName = "";
          applyPicker(false);
          const cardLogo = targetCard.querySelector(".card-loc__logo");
          const cardName = targetCard.querySelector("b");
          if (cardLogo) cardLogo.style.viewTransitionName = "loc-logo";
          if (cardName) cardName.style.viewTransitionName = "loc-name";
        });
        if (transition.ready) transition.ready.catch(() => {});
      transition.finished.catch(() => {}).then(() => { clearViewTransitionNames(); isTransitioning = false; });
        return;
      }
    }
    if (!bookSection.hidden && !reducedMotion) {
      isTransitioning = true;
      document.body.dataset.loc = "";
      bookSection.classList.remove("is-entering");
      bookSection.classList.add("is-leaving");
      setTimeout(() => { applyPicker(true); isTransitioning = false; }, 250);
      return;
    }
    applyPicker(true);
  };

  /* ------------------------------------------------------------------ eventos */
  pickCards.forEach((card) => card.addEventListener("click", () => setLocation(card.dataset.loc, true, card)));
  $("#changeLoc").addEventListener("click", showPicker);

  // Se avanza solo de paso cuando se elige con el dedo o el ratón (con el teclado, las flechas no deben saltar de paso).
  flow.addEventListener("pointerdown", () => { pointerPick = true; }, true);
  flow.addEventListener("keydown", () => { pointerPick = false; }, true);

  peopleChips.addEventListener("change", (e) => {
    const v = e.target.value;
    if (v === "mas") {
      S.more = true;
      S.people = maxPeople() > 8 ? Math.min(Math.max(S.moreVal, 9), maxPeople()) : null;
      renderMore();
      setPeople(S.people, false);
      if (S.people === null) showMissing(1);
    } else {
      S.more = false;
      renderMore();
      setPeople(Number(v), pointerPick);
    }
  });
  lessBtn.addEventListener("click", () => { S.moreVal = Math.max(9, S.moreVal - 1); renderMore(); setPeople(S.moreVal, false); });
  plusBtn.addEventListener("click", () => { S.moreVal = Math.min(maxPeople(), S.moreVal + 1); renderMore(); setPeople(S.moreVal, false); });

  dayChips.addEventListener("change", (e) => setDate(e.target.value, pointerPick));
  $("#daysPrev").addEventListener("click", () => dayChips.scrollBy({ left: -dayChips.clientWidth * 0.8, behavior: reducedMotion ? "auto" : "smooth" }));
  $("#daysNext").addEventListener("click", () => dayChips.scrollBy({ left: dayChips.clientWidth * 0.8, behavior: reducedMotion ? "auto" : "smooth" }));
  calToggle.addEventListener("click", () => toggleCalendar());
  $("#calPrev").addEventListener("click", () => shiftMonth(-1));
  $("#calNext").addEventListener("click", () => shiftMonth(1));
  calGrid.addEventListener("click", (e) => {
    const b = e.target.closest(".cal__day");
    if (!b || b.disabled) return;
    toggleCalendar(false);
    setDate(b.dataset.date, false);
    calToggle.focus({ preventScroll: true });
    autoAdvance(2);
  });
  calGrid.addEventListener("keydown", (e) => {
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (!(e.key in moves)) return;
    const all = $$(".cal__day:not(.is-pad)", calGrid);
    const i = all.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    let j = i + moves[e.key];
    while (all[j] && all[j].disabled) j += Math.sign(moves[e.key]);
    if (all[j]) all[j].focus();
  });
  calendar.addEventListener("keydown", (e) => { if (e.key === "Escape") { toggleCalendar(false); calToggle.focus(); } });

  hoursEl.addEventListener("change", (e) => {
    S.hour = e.target.value;
    setMsg(3, "");
    renderAll();
    if (pointerPick) autoAdvance(3);
  });

  Object.keys(FIELDS).forEach((k) => {
    const el = FIELDS[k].el;
    el.addEventListener("input", () => { delete serverErr[k]; validateField(k, false); setMsg(4, ""); renderAll(); });
    el.addEventListener("blur", () => {
      if (el.value.trim()) touched.add(k);
      if (k === "telefono" && telOk(telNorm(el.value))) el.value = telPretty(el.value);
      if (k === "nombre") el.value = el.value.replace(/\s+/g, " ").trimStart();
      validateField(k, false);
      renderAll();
    });
  });
  fNotas.addEventListener("input", () => { updateCount(); renderAll(); });
  tagsEl.addEventListener("click", (e) => {
    const b = e.target.closest(".tag");
    if (!b) return;
    const t = b.dataset.tag;
    if (S.tags.has(t)) S.tags.delete(t); else S.tags.add(t);
    b.setAttribute("aria-pressed", String(S.tags.has(t)));
    renderAll();
  });
  // Enter en los campos: pasa al siguiente campo y, en el último, sigue.
  flow.addEventListener("submit", (e) => {
    e.preventDefault();
    const order = [fNombre, fTel, fEmail];
    const i = order.indexOf(document.activeElement);
    if (i >= 0 && i < order.length - 1) { order[i + 1].focus(); return; }
    if (isWizard() && S.step < 5) next();
    else submit();
  });
  [fNombre, fTel, fEmail].forEach((el) => el.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); flow.requestSubmit ? flow.requestSubmit() : flow.dispatchEvent(new Event("submit", { cancelable: true })); }
  }));

  const next = () => {
    if (S.step >= 5) { submit(); return; }
    if (!isDone(S.step)) { showMissing(S.step); return; }
    goStep(S.step + 1);
  };
  ctaBar.addEventListener("click", next);
  barBack.addEventListener("click", () => {
    if (S.step <= 1) return;
    if (history.state && history.state.step === S.step) history.back();
    else goStep(S.step - 1, { push: false });
  });
  ctaSide.addEventListener("click", submit);
  progressBtns.forEach((b) => b.addEventListener("click", () => goStep(Number(b.dataset.go), { push: false })));
  [sideTicket, reviewTicket].forEach((tk) => tk.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (b) goToStepUI(Number(b.dataset.go));
  }));

  // Pasar de móvil a escritorio (o al revés) sin perder nada
  const onMode = () => {
    if (isWizard()) goStep(Math.min(S.step, firstIncomplete()), { focus: false, push: false });
    renderAll();
    measureBar();
  };
  if (desktopMq.addEventListener) desktopMq.addEventListener("change", onMode); else desktopMq.addListener(onMode);
  window.addEventListener("resize", measureBar, { passive: true });

  // Botón atrás del navegador: vuelve al paso anterior en vez de salir
  window.addEventListener("popstate", (e) => {
    if (dlg.open) closeCancel();
    const loc = new URLSearchParams(window.location.search).get("loc");
    const st = e.state || {};
    if (loc && LOCATIONS[loc]) {
      if (!doneSection.hidden) { hideDone(); bookSection.hidden = false; renderNotice(); }
      if (S.loc !== loc || bookSection.hidden) applyLocation(loc, false, true);
      goStep(st.step || 1, { push: false });
    } else if (pickSection.hidden) {
      applyPicker(true);
    }
  });

  // Reserva hecha
  $("#icsBtn").addEventListener("click", downloadIcs);
  $("#copyCode").addEventListener("click", async () => {
    const code = $("#passCode").textContent;
    let ok = false;
    try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { ok = false; }
    $("#copied").textContent = ok ? "Código copiado" : "Mantén pulsado el código para copiarlo";
  });
  $("#doneCancel").addEventListener("click", () => openCancel());
  $("#againBtn").addEventListener("click", () => {
    hideDone();
    applyLocation(S.loc || "day", true, true);
  });

  // Cancelar
  $$("[data-cancel]").forEach((b) => b.addEventListener("click", () => openCancel()));
  $("#cancelForm").addEventListener("submit", submitCancel);
  $("#cancelClose").addEventListener("click", closeCancel);
  $("#cancelBack").addEventListener("click", closeCancel);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) closeCancel(); });
  cCode.addEventListener("blur", () => { if (cCode.value.trim()) cCode.value = normCode(cCode.value); });

  /* ------------------------------------------------------------------ arranque */
  const saved = store.get("cube_reserva_datos");
  if (saved) {
    fNombre.value = saved.nombre || "";
    fTel.value = saved.telefono || "";
    fEmail.value = saved.email || "";
    Object.keys(FIELDS).forEach((k) => validateField(k, false));
  }
  renderTags();
  updateCount();
  if (DEMO) $("#demoBadge").hidden = false;

  const initialLocation = params.get("loc");
  const arrivedWithFlag = document.documentElement.classList.contains("flag-enter");
  if (initialLocation && LOCATIONS[initialLocation]) {
    applyLocation(initialLocation, false);
    if (arrivedWithFlag && !reducedMotion) {
      bookSection.classList.remove("is-entering");
      setTimeout(() => triggerEnter(bookSection), 200);
    }
  } else {
    applyPicker();
    if (arrivedWithFlag && !reducedMotion) {
      pickSection.classList.remove("is-entering");
      setTimeout(() => triggerEnter(pickSection), 200);
    }
  }
  try { history.replaceState({ step: S.step }, "", window.location.href); } catch (e) { /* nada */ }
  loadConfig();
  playFlagReveal();
  const cancelParam = params.get("cancelar");
  if (cancelParam) openCancel(normCode(cancelParam));

  // Refresca las horas libres si la pestaña vuelve a estar visible un rato después
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && S.loc && S.date && !bookSection.hidden) {
      const a = availFor(S.loc, S.date);
      if (!a || Date.now() - a.t > 60000) { loadAvail(S.loc, S.date, true); renderHours(); }
    }
  });
})();
