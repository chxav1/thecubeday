/* The Cube del Alma — Entrega y recogida (/domicilio).
   Primera fase: selector de modo (Entrega / Recogida), mapa interactivo con ubicación
   actual para entrega y flujo de recogida (hoy a una semana + lo antes posible)
   inspirado directamente en /reservas. */
(() => {
  "use strict";

  const DATA = window.DOMICILIO || {};
  const STORES = DATA.stores || [];
  const ZONES = new Set(DATA.zones || ["43001", "43002", "43003", "43004", "43005", "43006", "43007", "43008"]);
  const ADDRESSES = DATA.addresses || [];
  const STORAGE_KEY = "cube_domicilio_pref";

  // Coordenadas aproximadas de Tarragona centro y los 3 locales
  const TARRAGONA_CENTER = [41.1189, 1.2445];
  const MAX_RADIUS_KM = 5.0;
  const STORE_META = {
    day: {
      coords: [41.1165, 1.2450],
      video: "/vid/day.mp4",
      heroNote: "Luces cálidas, techo vegetal y arepas que no paran de salir del budare.",
    },
    fusion: {
      coords: [41.1108, 1.2468],
      video: "/vid/fusion.mp4",
      heroNote: "Barra de madera, coctelería y picoteo hasta la madrugada.",
    },
    font: {
      coords: [41.1167, 1.2537],
      video: "/vid/font.mp4",
      heroNote: "El de las bravas: mesas largas, cerveza fría y abierto hasta tarde.",
    },
  };

  const DELIVERY_TAGS = ["Dejar en portería", "Llamar al llegar", "Sin timbre", "Esquina / portal visible"];
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const DIAS_C = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const MESES_C = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

  const ICON = {
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    scooter: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="17" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="17" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 17h6l2-9h-3M5 14 3 8h5M14 8h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    store: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9 5 4h14l2 5M4 9v11h16V9M9 20v-6h6v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    note: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v12l-4 4H5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 9h6M9 13h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  };

  /* ------------------------------------------------------------------ utilidades */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const pad = (n) => String(n).padStart(2, "0");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktopMq = window.matchMedia("(min-width: 960px)");
  const isMobile = () => !desktopMq.matches;

  const storage = {
    get() {
      try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch { return null; }
    },
    set(val) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(val)); } catch { /* ignore */ }
    },
  };

  let toastTimer = 0;
  function toast(msg) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-on"), 2900);
  }

  // Fechas y horas siempre en Europe/Madrid
  let madridFmt = null;
  try {
    madridFmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Madrid",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    });
  } catch { madridFmt = null; }

  function madridNow() {
    if (!madridFmt) {
      const d = new Date();
      return {
        date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        min: d.getHours() * 60 + d.getMinutes(),
        dow: d.getDay(),
      };
    }
    const o = {};
    madridFmt.formatToParts(new Date()).forEach((p) => { o[p.type] = p.value; });
    const iso = `${o.year}-${o.month}-${o.day}`;
    return {
      date: iso,
      min: (+o.hour % 24) * 60 + +o.minute,
      dow: toUTC(iso).getUTCDay(),
    };
  }

  const toUTC = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  };
  const isoOf = (dt) => `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
  const addDays = (iso, n) => {
    const d = toUTC(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return isoOf(d);
  };
  const today = () => madridNow().date;
  const relDay = (iso) => (iso === today() ? "Hoy" : iso === addDays(today(), 1) ? "Mañana" : "");
  const fmtShort = (iso) => {
    const d = toUTC(iso);
    return `${DIAS_C[d.getUTCDay()]} ${d.getUTCDate()} ${MESES_C[d.getUTCMonth()]}`;
  };
  const fmtLong = (iso) => {
    const d = toUTC(iso);
    return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
  };
  const dayLabel = (iso) => {
    const r = relDay(iso);
    return r ? `${r}, ${fmtShort(iso)}` : fmtShort(iso);
  };
  const minToHHMM = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
  const haversineKm = (a, b) => {
    const R = 6371;
    const dLat = ((b[0] - a[0]) * Math.PI) / 180;
    const dLon = ((b[1] - a[1]) * Math.PI) / 180;
    const lat1 = (a[0] * Math.PI) / 180;
    const lat2 = (b[0] * Math.PI) / 180;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  const getStore = (id) => STORES.find((s) => s.id === id) || STORES[0];
  const getStoreHours = (store, iso) => {
    const dow = toUTC(iso).getUTCDay(); // 0=dom ... 6=sáb
    // En DOMICILIO.stores[].hours se usa 0=lun ... 6=dom
    const idx = dow === 0 ? 6 : dow - 1;
    const pair = store.hours?.[idx] || [12, 23.5];
    return [pair[0] * 60, pair[1] * 60];
  };
  function isStoreOpenNow(store) {
    const now = madridNow();
    const [openM, closeM] = getStoreHours(store, now.date);
    if (now.min >= openM && now.min <= closeM - (store.prep || 15)) return true;
    // Comprueba cierre de madrugada del día anterior
    const yest = addDays(now.date, -1);
    const [, yClose] = getStoreHours(store, yest);
    if (yClose > 1440 && now.min < yClose - 1440 - (store.prep || 15)) return true;
    return false;
  }

  /* ------------------------------------------------------------------ cortina bandera venezolana */
  let flagExitTimer = 0;
  let flagRevealRaf = 0;
  let flagNavLocked = false;

  // Revela la cortina al llegar (misma animación que / y /reservas).
  // Se ejecuta al final de los scripts, con la página ya montada detrás.
  function initFlagCurtain() {
    const arrivedWithFlag = document.documentElement.classList.contains("flag-enter");
    if (!arrivedWithFlag) return;
    const box = $("#fx");
    const stars = $("#fxStars");
    if (!box || !stars) return;
    const radius = Math.min(0.3 * window.innerWidth, 0.14 * window.innerHeight);
    stars.innerHTML = Array.from({ length: 8 }, (_, i) => {
      const a = ((20 * i - 70) * Math.PI) / 180;
      const sx = (Math.sin(a) * radius).toFixed(1);
      const sy = (-Math.cos(a) * radius + 0.55 * radius).toFixed(1);
      return `<b style="--sx:${sx}px;--sy:${sy}px;transition-delay:${i * 20}ms">★</b>`;
    }).join("");
    if (reducedMotion) {
      document.documentElement.classList.remove("flag-enter");
      box.style.display = "none";
      return;
    }
    flagRevealRaf = requestAnimationFrame(() => {
      flagRevealRaf = requestAnimationFrame(() => {
        if (flagNavLocked) return;
        box.classList.add("fx--out");
        document.documentElement.classList.remove("flag-enter");
        clearTimeout(flagExitTimer);
        flagExitTimer = setTimeout(() => {
          box.classList.remove("fx--out");
          if (!flagNavLocked) stars.innerHTML = "";
        }, 950);
      });
    });
  }

  // Deja la cortina lista para cubrir la pantalla (misma animación que la portada).
  function prepareFlagOut() {
    const box = $("#fx");
    const stars = $("#fxStars");
    if (!box) return null;
    cancelAnimationFrame(flagRevealRaf);
    clearTimeout(flagExitTimer);
    box.classList.remove("fx--out");
    document.documentElement.classList.remove("flag-enter");
    if (stars) {
      const radius = Math.min(window.innerWidth * 0.3, window.innerHeight * 0.14);
      stars.innerHTML = Array.from({ length: 8 }, (_, i) => {
        const a = ((20 * i - 70) * Math.PI) / 180;
        const sx = (Math.sin(a) * radius).toFixed(1);
        const sy = (-Math.cos(a) * radius + 0.55 * radius).toFixed(1);
        return `<b style="--sx:${sx}px;--sy:${sy}px">★</b>`;
      }).join("");
    }
    return { box, strips: $$("#fx i"), stars: $$("#fxStars b") };
  }

  function goWithFlag(url) {
    if (flagNavLocked) return;
    if (reducedMotion) {
      flagNavLocked = true;
      window.location.href = url;
      return;
    }
    flagNavLocked = true;
    document.body.dataset.flagNav = "1";
    try { sessionStorage.setItem("cube_flag_in", "1"); } catch (e) {}

    const parts = prepareFlagOut();
    if (!parts) {
      window.location.href = url;
      return;
    }
    const { strips, stars: starTargets } = parts;
    const spread = Math.min(window.innerWidth * 0.3, window.innerHeight * 0.14);

    if (typeof window.gsap === "undefined") {
      parts.box.classList.add("fx-cover");
      setTimeout(() => { window.location.href = url; }, 600);
      return;
    }

    gsap.killTweensOf([...strips, ...starTargets]);
    gsap.timeline({
      onComplete: () => { window.location.href = url; },
    })
      .set(strips, { x: 0, xPercent: -101 })
      .set(starTargets, { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 })
      .to(strips, { xPercent: 0, duration: 0.5, ease: "power3.inOut", stagger: 0.08 })
      .add(() => starTargets.forEach((star, i) => {
        const a = (20 * i - 70) * Math.PI / 180;
        gsap.fromTo(star,
          { x: 0, y: 0, scale: 0, rotate: -180 },
          {
            x: Math.sin(a) * spread,
            y: -Math.cos(a) * spread + 0.55 * spread,
            scale: 1,
            rotate: 0,
            duration: 0.45,
            ease: "back.out(2.2)",
            delay: 0.035 * i,
          },
        );
      }), "-=.12")
      .to({}, { duration: 0.68 });
  }

  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    flagNavLocked = false;
    delete document.body.dataset.flagNav;
    cancelAnimationFrame(flagRevealRaf);
    clearTimeout(flagExitTimer);
    document.documentElement.classList.remove("flag-enter");
    const box = $("#fx");
    const stars = $("#fxStars");
    if (box) { box.classList.remove("fx--out", "fx-cover"); box.style.display = ""; }
    if (stars) stars.innerHTML = "";
    if (window.gsap) gsap.set("#fx i", { clearProps: "all" });
  });

  /* ------------------------------------------------------------------ estado global */
  const saved = storage.get();
  const state = {
    view: "pick", // pick | delivery | pickup | done
    lastMode: saved?.mode || null,
    // Entrega
    delivery: {
      coords: saved?.mode === "delivery" && Array.isArray(saved.coords) ? saved.coords : [...TARRAGONA_CENTER],
      hasPicked: Boolean(saved?.mode === "delivery" && saved.address),
      address: saved?.mode === "delivery" ? saved.address || "" : "",
      cp: saved?.mode === "delivery" ? saved.cp || "" : "",
      door: saved?.mode === "delivery" ? saved.door || "" : "",
      ref: saved?.mode === "delivery" ? saved.ref || "" : "",
      tags: [],
      storeId: saved?.mode === "delivery" && saved.storeId ? saved.storeId : "day",
      zoneOk: true,
      zoneReason: "",
    },
    // Recogida
    pickup: {
      step: 1, // 1: local, 2: día, 3: hora
      storeId: saved?.mode === "pickup" && saved.storeId ? saved.storeId : "day",
      date: today(),
      asap: true,
      time: "",
    },
  };

  let map = null;
  let pinMarker = null;
  let mapReady = false;
  let reverseAbort = null;
  let searchTimer = 0;

  /* ------------------------------------------------------------------ navegación / vistas */
  function setThemeLoc(loc) {
    document.body.dataset.loc = loc || "";
  }

  function updateBarHeight() {
    const bar = $("#bar");
    if (!bar) return;
    const h = isMobile() && (state.view === "delivery" || state.view === "pickup") ? bar.offsetHeight : 0;
    document.documentElement.style.setProperty("--bar-h", `${h}px`);
  }

  function switchView(next, { chosenBtn = null } = {}) {
    const currentEl = $(`#${state.view}`);
    const nextEl = $(`#${next}`);
    if (!nextEl || state.view === next) return;

    const finishSwitch = () => {
      if (currentEl) {
        currentEl.hidden = true;
        currentEl.classList.remove("is-leaving", "is-entering");
      }
      state.view = next;
      document.body.dataset.view = next;

      // Tema dinámico según vista
      if (next === "pickup") setThemeLoc(state.pickup.storeId);
      else if (next === "done" && state.lastMode === "pickup") setThemeLoc(state.pickup.storeId);
      else setThemeLoc("");

      nextEl.hidden = false;
      nextEl.classList.add("is-entering");
      setTimeout(() => nextEl.classList.remove("is-entering"), 820);

      if (next === "delivery") {
        initOrRefreshMap();
        renderDeliveryStores();
        renderDeliveryTicket();
      } else if (next === "pickup") {
        applyPickupStoreUI();
        renderPickupStores();
        renderPickupDays();
        renderPickupHours();
        updatePickupWizard();
        renderPickupTicket();
      } else if (next === "pick") {
        pausePickupVideo();
        renderSavedBanner();
      }

      updateMobileBar();
      window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
      requestAnimationFrame(updateBarHeight);
    };

    if (chosenBtn) chosenBtn.classList.add("is-chosen");
    if (currentEl && !reducedMotion) {
      currentEl.classList.add("is-leaving");
      setTimeout(() => {
        if (chosenBtn) chosenBtn.classList.remove("is-chosen");
        finishSwitch();
      }, 240);
    } else {
      if (chosenBtn) chosenBtn.classList.remove("is-chosen");
      finishSwitch();
    }
  }

  function renderSavedBanner() {
    const s = storage.get();
    const banner = $("#savedBanner");
    const text = $("#savedText");
    if (!s || !banner || !text) {
      if (banner) banner.hidden = true;
      return;
    }
    const store = getStore(s.storeId);
    if (s.mode === "delivery" && s.address) {
      text.textContent = `Última entrega guardada: ${s.address}${s.cp ? ` (${s.cp})` : ""} · ${store.name}.`;
      banner.hidden = false;
    } else if (s.mode === "pickup" && s.date) {
      const when = s.asap ? "Lo antes posible" : `${dayLabel(s.date)} a las ${s.time}`;
      text.textContent = `Última recogida guardada: ${store.name} · ${when}.`;
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
  }

  /* ==================================================================
     FLUJO A: ENTREGA A DOMICILIO (MAPA INTERACTIVO + GPS)
     ================================================================== */
  /* Encuadra los 3 stickers dentro de la zona visible del mapa, dejando libre
     la barra inferior (dirección + recentrar) y los chips superiores. */
  function frameStores(animate = false) {
    if (!map) return;
    const pts = STORES.map((s) => STORE_META[s.id]?.coords).filter(Boolean);
    if (!pts.length) return;
    const size = map.getSize();
    const hud = $(".map-hud-bottom");
    const hudH = hud ? hud.offsetHeight + 16 : 80;
    const topPad = Math.min(66, Math.round(size.y * 0.2));
    const bottomPad = Math.min(hudH + 62, Math.round(size.y * 0.46));
    const sidePad = Math.min(62, Math.round(size.x * 0.12));
    map.fitBounds(window.L.latLngBounds(pts), {
      paddingTopLeft: [sidePad, topPad],
      paddingBottomRight: [sidePad, bottomPad],
      maxZoom: 15,
      animate,
    });
  }

  function initOrRefreshMap() {
    const mapEl = $("#deliveryMap");
    const fallback = $("#mapFallback");
    if (!mapEl) return;

    if (mapReady && map) {
      setTimeout(() => {
        map.invalidateSize();
        if (state.delivery.hasPicked) map.setView(state.delivery.coords, 16);
        else frameStores();
      }, 280);
      return;
    }

    if (typeof window.L === "undefined") {
      if (fallback) fallback.hidden = false;
      return;
    }

    try {
      map = window.L.map(mapEl, {
        center: state.delivery.coords,
        zoom: state.delivery.hasPicked ? 16 : 15,
        zoomControl: false,
      });

      window.L.control.zoom({ position: "topright" }).addTo(map);

      // Vista satélite (Esri World Imagery) + capa de rótulos de calles y lugares
      const tiles = window.L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 19,
        attribution: "Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics",
      });
      let tileErrors = 0;
      tiles.on("tileerror", () => {
        tileErrors++;
        if (tileErrors >= 6 && fallback) fallback.hidden = false;
      });
      tiles.on("tileload", () => {
        if (fallback) fallback.hidden = true;
      });
      tiles.addTo(map);

      window.L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 19,
        pane: "overlayPane",
        opacity: 0.92,
      }).addTo(map);

      // Área orientativa de reparto en Tarragona
      window.L.circle(TARRAGONA_CENTER, {
        radius: 3600,
        color: "#ff9500",
        weight: 2,
        dashArray: "7 6",
        fillColor: "#ff9500",
        fillOpacity: 0.08,
      }).addTo(map);

      // Stickers de los 3 locales The Cube sobre el satélite
      STORES.forEach((store) => {
        const meta = STORE_META[store.id];
        if (!meta) return;
        const storeIcon = window.L.divIcon({
          className: "store-sticker-wrap",
          html: `<div class="store-sticker store-sticker--${store.id}"><span class="store-sticker__halo" aria-hidden="true"></span><span class="store-sticker__face"><img src="${esc(store.logo)}" alt="${esc(store.name)}"></span><span class="store-sticker__tag">${esc(store.name)}</span></div>`,
          iconSize: [96, 108],
          iconAnchor: [48, 42],
          popupAnchor: [0, -40],
        });
        window.L.marker(meta.coords, { icon: storeIcon, interactive: true, keyboard: true, zIndexOffset: 500 })
          .addTo(map)
          .bindPopup(`<b>${esc(store.name)}</b><br>${esc(store.address)}<br><small>Reparto: ${esc(store.eta)}</small>`);
      });

      // Pin principal arrastrable del cliente
      const pinIcon = window.L.divIcon({
        className: "",
        html: '<div class="cube-pin"><span class="cube-pin__pulse"></span><span class="cube-pin__head"><b></b></span></div>',
        iconSize: [44, 52],
        iconAnchor: [22, 52],
      });
      pinMarker = window.L.marker(state.delivery.coords, { icon: pinIcon, draggable: true, zIndexOffset: 1000 }).addTo(map);

      pinMarker.on("dragend", () => {
        const pos = pinMarker.getLatLng();
        onMapPointChosen(pos.lat, pos.lng, { doReverse: true });
      });

      map.on("click", (e) => {
        onMapPointChosen(e.latlng.lat, e.latlng.lng, { doReverse: true });
      });

      mapEl.classList.toggle("has-pin", state.delivery.hasPicked);
      mapReady = true;
      setTimeout(() => {
        map.invalidateSize();
        if (!state.delivery.hasPicked) frameStores();
      }, 280);
      evaluateZone();
      updateMapHud();
    } catch {
      if (fallback) fallback.hidden = false;
    }
  }

  function setMapPoint(lat, lng, zoom = 16) {
    state.delivery.coords = [lat, lng];
    $("#deliveryMap")?.classList.add("has-pin");
    if (pinMarker) pinMarker.setLatLng([lat, lng]);
    if (map) map.flyTo([lat, lng], zoom, { duration: reducedMotion ? 0 : 0.75 });
  }

  async function onMapPointChosen(lat, lng, { doReverse = true, zoom = null } = {}) {
    state.delivery.coords = [lat, lng];
    state.delivery.hasPicked = true;
    $("#deliveryMap")?.classList.add("has-pin");
    if (pinMarker) pinMarker.setLatLng([lat, lng]);
    if (map && zoom) map.flyTo([lat, lng], zoom, { duration: reducedMotion ? 0 : 0.75 });

    // Seleccionar el local más cercano automáticamente
    pickNearestStore();
    evaluateZone();
    updateMapHud("Buscando calle exacta…");
    renderDeliveryStores();
    renderDeliveryTicket();

    if (doReverse) {
      await reverseGeocode(lat, lng);
    }
  }

  async function reverseGeocode(lat, lng) {
    if (reverseAbort) reverseAbort.abort();
    reverseAbort = typeof AbortController === "function" ? new AbortController() : null;
    const timer = reverseAbort ? setTimeout(() => reverseAbort.abort(), 5500) : 0;

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: reverseAbort ? reverseAbort.signal : undefined,
      });
      if (!res.ok) throw new Error("nominatim error");
      const data = await res.json();
      const a = data.address || {};
      const road = a.road || a.pedestrian || a.square || a.neighbourhood || a.suburb || "Punto marcado en el mapa";
      const house = a.house_number ? `, ${a.house_number}` : "";
      const city = a.city || a.town || a.village || "Tarragona";
      const postcode = (a.postcode || "").replace(/\D/g, "").slice(0, 5);

      state.delivery.address = `${road}${house}`;
      if (postcode) state.delivery.cp = postcode;
      const addrInput = $("#addrInput");
      const fCp = $("#fCp");
      if (addrInput) addrInput.value = `${state.delivery.address}${postcode ? `, ${postcode}` : ""} · ${city}`;
      if (fCp && postcode) fCp.value = postcode;
      $("#addrClear").hidden = !addrInput?.value;
    } catch {
      if (!state.delivery.address) {
        state.delivery.address = `Ubicación marcada (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
      }
    } finally {
      clearTimeout(timer);
      evaluateZone();
      updateMapHud();
      renderDeliveryStores();
      renderDeliveryTicket();
      updateMobileBar();
    }
  }

  function pickNearestStore() {
    let best = STORES[0];
    let bestDist = Infinity;
    STORES.forEach((s) => {
      const meta = STORE_META[s.id];
      if (!meta) return;
      const d = haversineKm(state.delivery.coords, meta.coords);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    });
    if (best) state.delivery.storeId = best.id;
  }

  function evaluateZone() {
    const dist = haversineKm(state.delivery.coords, TARRAGONA_CENTER);
    const cp = (state.delivery.cp || "").trim();
    const cpInList = cp.length === 5 && ZONES.has(cp);
    const distOk = dist <= MAX_RADIUS_KM;

    let ok = true;
    let title = "";
    let text = "";

    if (cp.length === 5 && !cpInList) {
      ok = false;
      title = `El código postal ${cp} queda fuera de reparto`;
      text = "Repartimos en Tarragona ciudad (43001–43008). Puedes recoger tu pedido sin gastos de envío.";
    } else if (!distOk) {
      ok = false;
      title = "Este punto queda un poco lejos de Tarragona centro";
      text = "Por ahora el reparto cubre unos 5 km alrededor de nuestros locales. Puedes cambiar a recogida.";
    } else if (state.delivery.hasPicked) {
      const store = getStore(state.delivery.storeId);
      title = "Zona de reparto disponible";
      text = `Te lo llevamos desde ${store.name} (${store.eta}) · Envío gratis desde ${store.freeOver} €.`;
    }

    state.delivery.zoneOk = ok;
    state.delivery.zoneReason = title;

    const alertEl = $("#zoneAlert");
    const chipEl = $("#mapChip");
    const chipText = $("#mapChipText");
    const badge = $("#zoneBadge");
    const switchBtn = $("#switchToPickup");

    if (alertEl) {
      if (state.delivery.hasPicked) {
        alertEl.hidden = false;
        alertEl.className = `zone-alert ${ok ? "is-ok" : "is-bad"}`;
        $("#zoneAlertTitle").textContent = title;
        $("#zoneAlertText").textContent = text;
        if (switchBtn) switchBtn.hidden = ok;
      } else {
        alertEl.hidden = true;
      }
    }
    if (chipEl && chipText) {
      chipEl.className = `map-chip ${state.delivery.hasPicked ? (ok ? "is-ok" : "is-bad") : ""}`;
      chipText.textContent = state.delivery.hasPicked
        ? ok ? "Zona cubierta" : "Fuera de zona"
        : "Toca el mapa para fijar tu portal";
    }
    if (badge) {
      badge.textContent = state.delivery.hasPicked ? (ok ? "Tarragona · Cubierto" : "Fuera de zona") : "";
    }
    const step1 = $('[data-dstep="1"]');
    if (step1) step1.classList.toggle("is-done", state.delivery.hasPicked && ok);
    syncCtaLocks();
  }

  function updateMapHud(overrideText = "") {
    const valEl = $("#mapAddrVal");
    const labelEl = $("#mapAddrLabel");
    if (!valEl || !labelEl) return;
    if (overrideText) {
      labelEl.textContent = "Localizando…";
      valEl.textContent = overrideText;
      return;
    }
    if (state.delivery.hasPicked && state.delivery.address) {
      labelEl.textContent = state.delivery.cp ? `CP ${state.delivery.cp}` : "Punto de entrega";
      valEl.textContent = state.delivery.address;
    } else {
      labelEl.textContent = "Punto de entrega";
      valEl.textContent = "Tarragona · Toca el mapa o usa tu ubicación";
    }
  }

  function useCurrentLocation() {
    const btn = $("#gpsBtn");
    const label = $("#gpsLabel");
    const hint = $("#gpsHint");
    if (!navigator.geolocation) {
      if (hint) hint.textContent = "Tu navegador no permite geolocalización. Busca tu calle o pulsa el mapa.";
      toast("Geolocalización no disponible en este navegador");
      return;
    }

    btn.classList.add("is-busy");
    btn.classList.remove("is-ok");
    label.textContent = "Obteniendo ubicación…";
    if (hint) hint.textContent = "Acepta el permiso de ubicación si te lo pide el navegador.";

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        btn.classList.remove("is-busy");
        btn.classList.add("is-ok");
        label.textContent = "Ubicación detectada";
        if (hint) hint.textContent = "Puedes ajustar el pin arrastrándolo en el mapa.";
        setMapPoint(latitude, longitude, 17);
        await onMapPointChosen(latitude, longitude, { doReverse: true });
        toast("Ubicación fijada en el mapa");
      },
      (err) => {
        btn.classList.remove("is-busy");
        label.textContent = "Usar mi ubicación actual";
        const msg = err.code === 1
          ? "No diste permiso de ubicación. Escribe tu calle o toca directamente en el mapa."
          : "No pudimos obtener tu GPS ahora. Escribe tu calle o marca el punto en el mapa.";
        if (hint) hint.textContent = msg;
        toast("No se pudo obtener la ubicación");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }

  // Autocompletado de direcciones (local instantáneo + Nominatim)
  function renderAddressSuggestions(query) {
    const list = $("#addrList");
    const input = $("#addrInput");
    if (!list || !input) return;

    const q = query.trim().toLowerCase();
    if (!q) {
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
      return;
    }

    const localMatches = ADDRESSES.filter((a) =>
      `${a.label} ${a.cp} ${a.area}`.toLowerCase().includes(q)
    ).slice(0, 5);

    const showItems = (items) => {
      if (!items.length) {
        list.hidden = true;
        input.setAttribute("aria-expanded", "false");
        return;
      }
      list.innerHTML = items.map((it, idx) => `
        <li role="option">
          <button type="button" data-idx="${idx}">
            ${ICON.pin}
            <span><b>${esc(it.label)}</b><small>${esc(it.cp ? `${it.cp} · ` : "")}${esc(it.area || "Tarragona")}</small></span>
          </button>
        </li>
      `).join("");
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
      $$("button", list).forEach((b) => {
        b.addEventListener("click", () => {
          const item = items[+b.dataset.idx];
          if (!item) return;
          applySelectedAddress(item);
          list.hidden = true;
          input.setAttribute("aria-expanded", "false");
        });
      });
    };

    showItems(localMatches);

    // Búsqueda remota en Nominatim (Tarragona) si el texto tiene >= 4 chars
    clearTimeout(searchTimer);
    if (q.length >= 4) {
      searchTimer = setTimeout(async () => {
        try {
          const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query + ", Tarragona")}&addressdetails=1&limit=4&countrycodes=es`;
          const res = await fetch(url, { headers: { Accept: "application/json" } });
          if (!res.ok) return;
          const rows = await res.json();
          const remote = rows.map((r) => {
            const a = r.address || {};
            const street = a.road || a.pedestrian || r.name || query;
            const num = a.house_number ? `, ${a.house_number}` : "";
            return {
              label: `${street}${num}`,
              cp: (a.postcode || "").replace(/\D/g, "").slice(0, 5),
              area: a.suburb || a.city || a.town || "Tarragona",
              coords: [parseFloat(r.lat), parseFloat(r.lon)],
            };
          });
          if (remote.length && document.activeElement === input) {
            showItems([...localMatches.slice(0, 2), ...remote].slice(0, 6));
          }
        } catch { /* sin conexión, se mantienen sugerencias locales */ }
      }, 360);
    }
  }

  function applySelectedAddress(item) {
    state.delivery.address = item.label;
    state.delivery.cp = item.cp || state.delivery.cp || "43003";
    state.delivery.hasPicked = true;
    const addrInput = $("#addrInput");
    const fCp = $("#fCp");
    if (addrInput) addrInput.value = `${item.label}${item.cp ? `, ${item.cp}` : ""}`;
    if (fCp) fCp.value = state.delivery.cp;
    $("#addrClear").hidden = false;
    $("#dMsg1").textContent = "";

    // Usar coords del ítem o aproximar alrededor de Tarragona si es sugerencia local
    let coords = item.coords;
    if (!coords) {
      const storeMatch = STORES.find((s) => s.address === item.label);
      if (storeMatch && STORE_META[storeMatch.id]) coords = STORE_META[storeMatch.id].coords;
      else coords = TARRAGONA_CENTER;
    }
    setMapPoint(coords[0], coords[1], 16);
    pickNearestStore();
    evaluateZone();
    updateMapHud();
    renderDeliveryStores();
    renderDeliveryTicket();
    updateMobileBar();
  }

  function renderDeliveryTags() {
    const box = $("#deliveryTags");
    if (!box) return;
    box.innerHTML = DELIVERY_TAGS.map((t) =>
      `<button type="button" class="tag" aria-pressed="${state.delivery.tags.includes(t)}" data-tag="${esc(t)}">${esc(t)}</button>`
    ).join("");
    $$(".tag", box).forEach((btn) => {
      btn.addEventListener("click", () => {
        const tag = btn.dataset.tag;
        const on = state.delivery.tags.includes(tag);
        state.delivery.tags = on
          ? state.delivery.tags.filter((x) => x !== tag)
          : [...state.delivery.tags, tag];
        btn.setAttribute("aria-pressed", String(!on));
        renderDeliveryTicket();
      });
    });
  }

  function renderDeliveryStores() {
    const box = $("#deliveryStores");
    if (!box) return;
    const withDist = STORES.map((s) => ({
      store: s,
      dist: haversineKm(state.delivery.coords, STORE_META[s.id]?.coords || TARRAGONA_CENTER),
    })).sort((a, b) => a.dist - b.dist);
    const nearestId = withDist[0]?.store.id;

    box.innerHTML = withDist.map(({ store, dist }) => {
      const checked = store.id === state.delivery.storeId;
      const open = isStoreOpenNow(store);
      return `
        <label class="store-opt">
          <input type="radio" name="dStore" value="${esc(store.id)}" ${checked ? "checked" : ""}>
          <span class="store-opt__face">
            <span class="store-opt__top">
              <img src="${esc(store.logo)}" alt="">
              <b>${esc(store.short)}</b>
            </span>
            <span class="store-opt__addr">${esc(store.address)} · ${dist.toFixed(1).replace(".", ",")} km</span>
            <span class="store-opt__meta">
              ${store.id === nearestId ? '<span class="store-pill store-pill--near">Más cercano</span>' : ""}
              <span class="store-pill">${esc(store.eta)}</span>
              <span class="store-pill ${open ? "store-pill--open" : "store-pill--closed"}">${open ? "Abierto" : "Cerrado"}</span>
            </span>
          </span>
        </label>
      `;
    }).join("");

    $$('input[name="dStore"]', box).forEach((inp) => {
      inp.addEventListener("change", () => {
        state.delivery.storeId = inp.value;
        evaluateZone();
        renderDeliveryTicket();
        updateMobileBar();
      });
    });
  }

  function renderDeliveryTicket() {
    const box = $("#deliveryTicket");
    if (!box) return;
    const store = getStore(state.delivery.storeId);
    const notes = [...state.delivery.tags, state.delivery.ref.trim()].filter(Boolean).join(" · ");
    const addrText = state.delivery.hasPicked
      ? `${state.delivery.address}${state.delivery.door ? `, ${state.delivery.door}` : ""}${state.delivery.cp ? ` (${state.delivery.cp})` : ""}`
      : "";

    box.innerHTML = `
      <div class="tk__in">
        <div class="tk__head">
          <img src="${esc(store.logo)}" alt="">
          <div>
            <small>Entrega a domicilio</small>
            <b>${esc(store.name)}</b>
          </div>
        </div>
        <ul class="tk__rows">
          <li class="tk__row ${addrText ? "" : "is-empty"}">
            ${ICON.pin}
            <div><span class="tk__k">Dirección</span><span class="tk__v">${esc(addrText || "Marca tu ubicación en el mapa")}</span></div>
          </li>
          <li class="tk__row">
            ${ICON.scooter}
            <div><span class="tk__k">Tiempo estimado</span><span class="tk__v">${esc(store.eta)} · Envío ${store.fee.toFixed(2).replace(".", ",")} €</span></div>
          </li>
          <li class="tk__row ${notes ? "" : "is-empty"}">
            ${ICON.note}
            <div><span class="tk__k">Indicaciones</span><span class="tk__v">${esc(notes || "Sin notas extra")}</span></div>
          </li>
        </ul>
        <p class="tk__note">Envío gratis en pedidos desde ${store.freeOver} € · Pedido mínimo ${store.min} €.</p>
      </div>
    `;
  }

  /* ==================================================================
     CAMPOS OBLIGATORIOS: bloqueo del CTA + aviso de lo que falta
     ================================================================== */
  const joinEs = (arr) =>
    arr.length <= 1 ? (arr[0] || "") : `${arr.slice(0, -1).join(", ")} y ${arr[arr.length - 1]}`;

  function shakeEl(el) {
    if (!el) return;
    el.classList.remove("is-shake");
    void el.offsetWidth;
    el.classList.add("is-shake");
    clearTimeout(el.__shakeT);
    el.__shakeT = setTimeout(() => el.classList.remove("is-shake"), reducedMotion ? 40 : 560);
  }

  function scrollToEl(el, block = "center") {
    el?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block });
  }

  function pickupDaysRange() {
    const base = today();
    return Array.from({ length: 8 }, (_, i) => addDays(base, i));
  }

  function deliveryIssues() {
    const d = state.delivery;
    const missing = [];
    const errors = [];
    const hasAddr = Boolean(d.hasPicked && d.address);
    if (!hasAddr) missing.push("ubicación en el mapa");
    if (!String(d.door || "").trim()) missing.push("piso, puerta o bloque");

    const cp = String(d.cp || "").trim();
    const cp5 = /^\d{5}$/.test(cp);
    if (!cp5) {
      missing.push("código postal");
    } else if (!ZONES.has(cp)) {
      errors.push({ key: "cp", text: `El código postal ${cp} está fuera de nuestra zona de reparto (43001–43008).` });
    } else if (hasAddr && !d.zoneOk) {
      errors.push({ key: "zone", text: "Esta dirección queda fuera de nuestra zona de reparto (unos 5 km alrededor de Tarragona). Puedes cambiar a recogida." });
    }
    return { valid: !missing.length && !errors.length, missing, errors };
  }

  function pickupIssues() {
    const p = state.pickup;
    const missing = [];
    if (!STORES.some((s) => s.id === p.storeId)) missing.push("local de recogida");
    if (!pickupDaysRange().includes(p.date)) missing.push("día de recogida");
    if (!p.asap && !p.time) missing.push("hora de recogida");
    return { valid: !missing.length, missing, errors: [] };
  }

  function setCtaLock(el, locked) {
    if (!el) return;
    el.classList.toggle("is-locked", locked);
    el.setAttribute("aria-disabled", String(locked));
  }

  function renderHint(el, issues) {
    if (!el) return;
    const txt = issues.missing.length
      ? `Falta completar: ${joinEs(issues.missing)}.`
      : issues.errors.length
        ? issues.errors[0].text
        : "";
    el.textContent = txt;
    el.hidden = !txt;
  }

  function syncCtaLocks() {
    const dIss = deliveryIssues();
    const pIss = pickupIssues();

    // Botones de escritorio
    setCtaLock($("#ctaDelivery"), !dIss.valid);
    setCtaLock($("#ctaPickup"), !pIss.valid);

    // Botón de la barra móvil
    let barLocked = false;
    if (state.view === "delivery") barLocked = !dIss.valid;
    else if (state.view === "pickup") barLocked = state.pickup.step >= 3 && !pIss.valid;
    setCtaLock($("#ctaBar"), barLocked);

    // Aviso bajo cada botón (escritorio)
    renderHint($("#ctaDeliveryHint"), dIss);
    renderHint($("#ctaPickupHint"), pIss);

    // Si el campo se corrige, se limpia solo la marca de error
    const hasAddr = Boolean(state.delivery.hasPicked && state.delivery.address);
    if (hasAddr) {
      $(".addr-search")?.classList.remove("is-invalid");
      const msg = $("#dMsg1");
      if (msg && !dIss.errors.length) msg.textContent = "";
    }
    if (String(state.delivery.door || "").trim()) {
      $("#fDoor")?.closest(".field")?.classList.remove("is-invalid");
      const doorErr = $("#eDoor");
      if (doorErr) doorErr.textContent = "";
    }
    const cp = String(state.delivery.cp || "").trim();
    if (/^\d{5}$/.test(cp) && ZONES.has(cp) && hasAddr) {
      $("#fCp")?.closest(".field")?.classList.remove("is-invalid");
      const cpErr = $("#eCp");
      if (cpErr) cpErr.textContent = "";
    }
    if (pIss.valid) {
      $("#asapWrap")?.classList.remove("is-invalid");
      $("#pickupHours")?.classList.remove("is-invalid");
    }
  }

  function confirmDelivery(fromBar = false) {
    const msg = $("#dMsg1");
    const addrBox = $(".addr-search");
    const doorField = $("#fDoor")?.closest(".field");
    const doorErr = $("#eDoor");
    const cpField = $("#fCp")?.closest(".field");
    const cpErr = $("#eCp");
    const issues = deliveryIssues();

    if (!issues.valid) {
      const hasAddr = Boolean(state.delivery.hasPicked && state.delivery.address);
      const hasDoor = Boolean(String(state.delivery.door || "").trim());
      const cp = String(state.delivery.cp || "").trim();
      const missCp = !/^\d{5}$/.test(cp);
      const cpOut = !missCp && !ZONES.has(cp);

      addrBox?.classList.toggle("is-invalid", !hasAddr);
      doorField?.classList.toggle("is-invalid", !hasDoor);
      if (doorErr && !hasDoor) doorErr.textContent = "Indica tu piso, puerta o bloque.";
      cpField?.classList.toggle("is-invalid", missCp || cpOut);
      if (cpErr && (missCp || cpOut)) {
        cpErr.textContent = missCp
          ? "Indica tu código postal (5 dígitos)."
          : "Este CP está fuera de Tarragona (43001–43008).";
      }

      const feedback = issues.missing.length
        ? `Faltan datos obligatorios: ${joinEs(issues.missing)}.`
        : issues.errors[0].text;
      if (msg) msg.textContent = feedback;
      toast(feedback);

      shakeEl(fromBar ? $("#ctaBar") : $("#ctaDelivery"));
      if (!hasAddr) {
        shakeEl($(".addr-search__box"));
        scrollToEl(addrBox || msg, "center");
        $("#addrInput")?.focus({ preventScroll: true });
      } else if (!hasDoor) {
        shakeEl($("#fDoor"));
        scrollToEl(doorField || msg, "center");
        $("#fDoor")?.focus({ preventScroll: true });
      } else if (missCp || cpOut) {
        shakeEl($("#fCp"));
        scrollToEl(cpField || msg, "center");
        if (missCp) $("#fCp")?.focus({ preventScroll: true });
      } else {
        const zoneAlert = $("#zoneAlert");
        shakeEl(zoneAlert);
        scrollToEl(zoneAlert && !zoneAlert.hidden ? zoneAlert : msg, "center");
      }
      return;
    }
    if (msg) msg.textContent = "";

    const store = getStore(state.delivery.storeId);
    const payload = {
      mode: "delivery",
      storeId: store.id,
      address: state.delivery.address,
      cp: state.delivery.cp,
      door: state.delivery.door,
      ref: [...state.delivery.tags, state.delivery.ref.trim()].filter(Boolean).join(" · "),
      coords: state.delivery.coords,
      updatedAt: new Date().toISOString(),
    };
    storage.set(payload);
    state.lastMode = "delivery";
    goWithFlag("/domicilio/pedir.html");
  }

  /* ==================================================================
     FLUJO B: RECOGIDA EN LOCAL (ESTILO /RESERVAS)
     ================================================================== */
  function pausePickupVideo() {
    const v = $("#pickupVideo");
    if (v) v.pause();
  }

  function applyPickupStoreUI() {
    const store = getStore(state.pickup.storeId);
    const meta = STORE_META[store.id] || {};
    setThemeLoc(store.id);

    const logo = $("#pickupLogo");
    const name = $("#pickupName");
    const note = $("#pickupNote");
    const hero = $("#pickupHero");
    const video = $("#pickupVideo");

    if (logo) logo.src = store.logo;
    if (name) name.textContent = store.short;
    if (note) note.textContent = meta.heroNote || store.note || "";
    if (hero) hero.style.backgroundImage = `url("${store.hero}")`;

    if (video && meta.video && !reducedMotion) {
      if (video.dataset.src !== meta.video) {
        video.dataset.src = meta.video;
        video.src = meta.video;
        video.poster = store.hero;
      }
      video.play().catch(() => {});
    }
  }

  function renderPickupStores() {
    const box = $("#pickupStores");
    if (!box) return;
    box.innerHTML = STORES.map((store) => {
      const checked = store.id === state.pickup.storeId;
      const open = isStoreOpenNow(store);
      return `
        <label class="store-opt">
          <input type="radio" name="pStore" value="${esc(store.id)}" ${checked ? "checked" : ""}>
          <span class="store-opt__face">
            <span class="store-opt__top">
              <img src="${esc(store.logo)}" alt="">
              <b>${esc(store.short)}</b>
            </span>
            <span class="store-opt__addr">${esc(store.address)}</span>
            <span class="store-opt__meta">
              <span class="store-pill">~${store.prep || 20} min</span>
              <span class="store-pill ${open ? "store-pill--open" : "store-pill--closed"}">${open ? "Abierto ahora" : "Cerrado ahora"}</span>
            </span>
          </span>
        </label>
      `;
    }).join("");

    $('[data-pstep="1"]')?.classList.add("is-done");
    $$('input[name="pStore"]', box).forEach((inp) => {
      inp.addEventListener("change", () => {
        state.pickup.storeId = inp.value;
        state.pickup.time = "";
        applyPickupStoreUI();
        renderPickupHours();
        renderPickupTicket();
        updateMobileBar();
        if (isMobile()) goPickupStep(2);
      });
    });
  }

  function renderPickupDays() {
    const box = $("#pickupDays");
    if (!box) return;
    const base = today();
    // Exactamente de hoy a una semana de margen (8 días: hoy + 7 días)
    const days = Array.from({ length: 8 }, (_, i) => addDays(base, i));
    if (!days.includes(state.pickup.date)) state.pickup.date = base;

    box.innerHTML = days.map((iso) => {
      const d = toUTC(iso);
      const rel = relDay(iso);
      const checked = iso === state.pickup.date;
      return `
        <label class="chip ${rel ? "chip--rel" : ""}">
          <input type="radio" name="pDay" value="${iso}" ${checked ? "checked" : ""}>
          <span class="chip__face">
            <small>${rel || DIAS_C[d.getUTCDay()]}</small>
            <b>${d.getUTCDate()}</b>
            <em>${MESES_C[d.getUTCMonth()]}</em>
          </span>
        </label>
      `;
    }).join("");

    $('[data-pstep="2"]')?.classList.add("is-done");
    $$('input[name="pDay"]', box).forEach((inp) => {
      inp.addEventListener("change", () => {
        state.pickup.date = inp.value;
        if (inp.value !== today()) {
          state.pickup.asap = false;
        }
        state.pickup.time = "";
        renderPickupHours();
        renderPickupTicket();
        updateMobileBar();
        if (isMobile()) goPickupStep(3);
      });
    });
  }

  function buildSlotsForDay(store, iso) {
    const [openM, closeM] = getStoreHours(store, iso);
    const isToday = iso === today();
    const nowMin = madridNow().min;
    const minLead = store.prep || 20;
    const step = 30;
    const out = [];

    for (let m = openM; m <= closeM - 30; m += step) {
      if (isToday && m < nowMin + minLead) continue;
      out.push(m);
    }
    return out;
  }

  function renderPickupHours() {
    const asapWrap = $("#asapWrap");
    const box = $("#pickupHours");
    const ctx = $("#pickupHourCtx");
    const msg = $("#pMsg3");
    if (!asapWrap || !box) return;

    asapWrap.classList.remove("is-invalid");
    box.classList.remove("is-invalid");

    const store = getStore(state.pickup.storeId);
    const isToday = state.pickup.date === today();
    const openNow = isToday && isStoreOpenNow(store);
    const slots = buildSlotsForDay(store, state.pickup.date);

    if (ctx) ctx.textContent = dayLabel(state.pickup.date);
    if (msg) msg.textContent = "";

    if (!isToday && state.pickup.asap) state.pickup.asap = false;
    if (isToday && !openNow && state.pickup.asap) state.pickup.asap = false;

    // Opción destacada: Lo antes posible
    asapWrap.innerHTML = `
      <label class="asap-chip">
        <input type="radio" name="pTime" value="ASAP" ${state.pickup.asap ? "checked" : ""} ${openNow ? "" : "disabled"}>
        <span class="asap-chip__face">
          <span class="asap-chip__ico">${ICON.bolt}</span>
          <span class="asap-chip__txt">
            <b>Lo antes posible</b>
            <small>${openNow
              ? `En marcha ahora · listo en aprox. ${store.prep || 20} min`
              : isToday
                ? "Ahora mismo está cerrado: elige una hora disponible abajo"
                : "Solo disponible para pedidos de hoy"}</small>
          </span>
          <span class="asap-chip__badge">${openNow ? `~${store.prep || 20} min` : "No disponible"}</span>
        </span>
      </label>
    `;

    if (!slots.length) {
      box.innerHTML = `<div class="hours__empty">No quedan franjas disponibles para hoy en ${esc(store.name)}. Elige mañana o cualquier otro día de la semana.</div>`;
    } else {
      const groups = {
        comida: { title: "Mediodía", sub: "Antes de las 17:00", icon: ICON.sun, items: [] },
        cena: { title: "Tarde y cena", sub: "17:00 – 00:00", icon: ICON.moon, items: [] },
        madrugada: { title: "Madrugada", sub: "Después de medianoche", icon: ICON.star, items: [] },
      };

      slots.forEach((m) => {
        const key = m < 1020 ? "comida" : m < 1440 ? "cena" : "madrugada";
        groups[key].items.push(minToHHMM(m));
      });

      box.innerHTML = Object.values(groups)
        .filter((g) => g.items.length)
        .map((g) => `
          <div class="hours__group">
            <h3>${g.icon}<span>${g.title}</span><small>${g.sub}</small></h3>
            <div class="slots">
              ${g.items.map((hhmm) => {
                const checked = !state.pickup.asap && state.pickup.time === hhmm;
                return `
                  <label class="chip">
                    <input type="radio" name="pTime" value="${hhmm}" ${checked ? "checked" : ""}>
                    <span class="chip__face"><b>${hhmm}</b></span>
                  </label>
                `;
              }).join("")}
            </div>
          </div>
        `).join("");
    }

    const doneStep3 = state.pickup.asap || Boolean(state.pickup.time);
    $('[data-pstep="3"]')?.classList.toggle("is-done", doneStep3);

    $$('input[name="pTime"]', $("#pickup")).forEach((inp) => {
      inp.addEventListener("change", () => {
        if (inp.value === "ASAP") {
          state.pickup.asap = true;
          state.pickup.time = "";
        } else {
          state.pickup.asap = false;
          state.pickup.time = inp.value;
        }
        if (msg) msg.textContent = "";
        $('[data-pstep="3"]')?.classList.add("is-done");
        renderPickupTicket();
        updateMobileBar();
      });
    });

    syncCtaLocks();
  }

  function renderPickupTicket() {
    const box = $("#pickupTicket");
    if (!box) return;
    const store = getStore(state.pickup.storeId);
    const whenVal = state.pickup.asap
      ? `Lo antes posible (~${store.prep || 20} min)`
      : state.pickup.time
        ? `${state.pickup.time}`
        : "";

    box.innerHTML = `
      <div class="tk__in">
        <div class="tk__head">
          <img src="${esc(store.logo)}" alt="">
          <div>
            <small>Recogida en el local</small>
            <b>${esc(store.name)}</b>
          </div>
        </div>
        <ul class="tk__rows">
          <li class="tk__row">
            ${ICON.store}
            <div><span class="tk__k">Local</span><span class="tk__v">${esc(store.address)}</span></div>
          </li>
          <li class="tk__row">
            ${ICON.cal}
            <div><span class="tk__k">Día</span><span class="tk__v">${esc(fmtLong(state.pickup.date))}</span></div>
          </li>
          <li class="tk__row ${whenVal ? "" : "is-empty"}">
            ${state.pickup.asap ? ICON.bolt : ICON.clock}
            <div><span class="tk__k">Hora de recogida</span><span class="tk__v">${esc(whenVal || "Elige una franja horaria")}</span></div>
          </li>
        </ul>
        <p class="tk__note">Sin gastos de envío ni pedido mínimo para recoger en barra.</p>
      </div>
    `;
  }

  function goPickupStep(n) {
    const prev = state.pickup.step;
    state.pickup.step = Math.max(1, Math.min(3, n));
    updatePickupWizard(prev > state.pickup.step);
    updateMobileBar();
  }

  function updatePickupWizard(isBack = false) {
    const lbl = $("#pProgressLabel");
    if (lbl) lbl.textContent = `Paso ${state.pickup.step} de 3`;
    $$("#pickup .step").forEach((sec) => {
      const n = +sec.dataset.pstep;
      const isCur = n === state.pickup.step;
      sec.classList.toggle("is-current", isCur);
      sec.classList.toggle("is-back", isCur && isBack);
    });
    $$("#pProgress [data-pgo]").forEach((btn) => {
      const n = +btn.dataset.pgo;
      btn.classList.toggle("is-done", n < state.pickup.step);
      btn.classList.toggle("is-current", n === state.pickup.step);
    });
  }

  function confirmPickup(fromBar = false) {
    const msg = $("#pMsg3");
    const asapWrap = $("#asapWrap");
    const hoursBox = $("#pickupHours");
    const issues = pickupIssues();

    if (!issues.valid) {
      // En móvil, si aún está en los pasos 1 o 2, primero avanza el asistente
      if (isMobile() && state.pickup.step < 3 && issues.missing.every((m) => m === "hora de recogida")) {
        goPickupStep(state.pickup.step + 1);
        return;
      }
      const feedback = `Faltan datos obligatorios: ${joinEs(issues.missing)}.`;
      if (msg) msg.textContent = feedback;
      toast(feedback);
      if (issues.missing.includes("hora de recogida")) {
        asapWrap?.classList.add("is-invalid");
        hoursBox?.classList.add("is-invalid");
        shakeEl(asapWrap);
      }
      shakeEl(fromBar ? $("#ctaBar") : $("#ctaPickup"));

      const target = issues.missing.includes("local de recogida")
        ? $('[data-pstep="1"]')
        : issues.missing.includes("día de recogida")
          ? $('[data-pstep="2"]')
          : $('[data-pstep="3"]');
      scrollToEl(msg && !msg.hidden ? msg : target || msg, "center");
      const firstTime = $('#pickup input[name="pTime"]:not(:disabled)');
      if (issues.missing.every((m) => m === "hora de recogida") && firstTime) {
        firstTime.focus({ preventScroll: true });
      }
      return;
    }
    if (msg) msg.textContent = "";
    asapWrap?.classList.remove("is-invalid");
    hoursBox?.classList.remove("is-invalid");

    const store = getStore(state.pickup.storeId);
    const payload = {
      mode: "pickup",
      storeId: store.id,
      date: state.pickup.date,
      asap: state.pickup.asap,
      time: state.pickup.asap ? "" : state.pickup.time,
      updatedAt: new Date().toISOString(),
    };
    storage.set(payload);
    state.lastMode = "pickup";
    goWithFlag("/domicilio/pedir.html");
  }

  /* ==================================================================
     BARRA INFERIOR MÓVIL
     ================================================================== */
  function updateMobileBar() {
    syncCtaLocks();
    const sumEl = $("#barSum");
    const ctaText = $("#ctaBar .cta__text");
    if (!sumEl || !ctaText) return;

    if (state.view === "delivery") {
      sumEl.textContent = state.delivery.hasPicked
        ? `${state.delivery.address}${state.delivery.cp ? ` · ${state.delivery.cp}` : ""}`
        : "Marca tu dirección en el mapa";
      ctaText.textContent = "Siguiente";
    } else if (state.view === "pickup") {
      const store = getStore(state.pickup.storeId);
      const when = state.pickup.asap ? "Lo antes posible" : state.pickup.time || "Elige hora";
      sumEl.textContent = `${store.short} · ${dayLabel(state.pickup.date)} · ${when}`;
      ctaText.textContent = "Siguiente";
    }
  }

  /* ==================================================================
     PANTALLA DE CONFIRMACIÓN (.done)
     ================================================================== */
  function burstConfetti() {
    if (reducedMotion) return;
    const layer = $("#confetti");
    if (!layer) return;
    layer.innerHTML = "";
    const colors = ["#ffcf00", "#ff9500", "#e21b1b", "#0033ff", "#fbeee0", "#4ade80"];
    for (let i = 0; i < 36; i++) {
      const piece = document.createElement("i");
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty("--d", `${2.1 + Math.random() * 1.3}s`);
      piece.style.setProperty("--w", `${Math.random() * 0.35}s`);
      piece.style.setProperty("--x", `${(Math.random() - 0.5) * 180}px`);
      piece.style.setProperty("--r", `${360 + Math.random() * 540}deg`);
      layer.appendChild(piece);
    }
    setTimeout(() => { layer.innerHTML = ""; }, 3800);
  }

  function showDone(payload, store) {
    pausePickupVideo();
    $("#doneLogo").src = store.logo;
    $("#doneStore").textContent = store.name;

    if (payload.mode === "delivery") {
      $("#doneKicker").textContent = "Entrega a domicilio";
      $("#doneTitle").textContent = "¡Dirección guardada!";
      $("#doneSub").textContent = `Todo listo para repartir desde ${store.name} en unos ${store.eta}.`;
      $("#doneHeadline").textContent = payload.address;
      $("#doneGrid").innerHTML = `
        <div><dt>Código postal</dt><dd>${esc(payload.cp || "Tarragona")}</dd></div>
        <div><dt>Tiempo estimado</dt><dd>${esc(store.eta)}</dd></div>
        ${payload.door ? `<div><dt>Piso / puerta</dt><dd>${esc(payload.door)}</dd></div>` : ""}
        <div><dt>Envío gratis desde</dt><dd>${store.freeOver} €</dd></div>
        ${payload.ref ? `<div class="wide"><dt>Notas para el repartidor</dt><dd>${esc(payload.ref)}</dd></div>` : ""}
      `;
    } else {
      const when = payload.asap ? `Lo antes posible (~${store.prep || 20} min)` : `${payload.time} h`;
      $("#doneKicker").textContent = "Recogida en local";
      $("#doneTitle").textContent = "¡Recogida lista!";
      $("#doneSub").textContent = `Te esperamos en ${store.name} (${store.address}).`;
      $("#doneHeadline").textContent = when;
      $("#doneGrid").innerHTML = `
        <div><dt>Día</dt><dd>${esc(fmtLong(payload.date))}</dd></div>
        <div><dt>Hora</dt><dd>${esc(when)}</dd></div>
        <div class="wide"><dt>Dirección del local</dt><dd>${esc(store.address)}</dd></div>
      `;
    }

    switchView("done");
    burstConfetti();
    toast("Preferencia guardada correctamente");
  }

  /* ------------------------------------------------------------------ eventos */
  function bindEvents() {
    // Selector inicial
    $$("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.mode, { chosenBtn: btn }));
    });
    $("#resumeSaved")?.addEventListener("click", () => {
      const s = storage.get();
      if (s?.mode === "delivery" || s?.mode === "pickup") switchView(s.mode);
    });

    // Botones volver
    $$('[data-back="pick"]').forEach((btn) => btn.addEventListener("click", () => switchView("pick")));
    $("#switchToPickup")?.addEventListener("click", () => switchView("pickup"));

    // Entrega
    $("#gpsBtn")?.addEventListener("click", useCurrentLocation);
    $("#mapRecenter")?.addEventListener("click", useCurrentLocation);

    const addrInput = $("#addrInput");
    const addrClear = $("#addrClear");
    addrInput?.addEventListener("input", () => {
      if (addrClear) addrClear.hidden = !addrInput.value;
      $(".addr-search")?.classList.remove("is-invalid");
      renderAddressSuggestions(addrInput.value);
    });
    addrInput?.addEventListener("focus", () => {
      if (addrInput.value.trim()) renderAddressSuggestions(addrInput.value);
    });
    addrClear?.addEventListener("click", () => {
      addrInput.value = "";
      addrClear.hidden = true;
      $("#addrList").hidden = true;
      addrInput.focus();
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".addr-search")) {
        const list = $("#addrList");
        if (list) list.hidden = true;
      }
    });

    $("#fDoor")?.addEventListener("input", (e) => {
      state.delivery.door = e.target.value.trim();
      e.target.closest(".field")?.classList.remove("is-invalid");
      renderDeliveryTicket();
      syncCtaLocks();
    });
    $("#fCp")?.addEventListener("input", (e) => {
      const clean = e.target.value.replace(/\D/g, "").slice(0, 5);
      e.target.value = clean;
      state.delivery.cp = clean;
      const ok = clean.length === 5 && ZONES.has(clean);
      e.target.closest(".field")?.classList.toggle("is-ok", ok);
      e.target.closest(".field")?.classList.remove("is-invalid");
      $("#eCp").textContent = clean.length === 5 && !ok ? "Este CP está fuera de Tarragona (43001–43008)." : "";
      evaluateZone();
      renderDeliveryTicket();
    });
    $("#fRef")?.addEventListener("input", (e) => {
      state.delivery.ref = e.target.value;
      renderDeliveryTicket();
    });

    $("#ctaDelivery")?.addEventListener("click", () => confirmDelivery(false));
    $("#ctaPickup")?.addEventListener("click", () => confirmPickup(false));

    // Progreso recogida móvil
    $$("#pProgress [data-pgo]").forEach((btn) => {
      btn.addEventListener("click", () => goPickupStep(+btn.dataset.pgo));
    });

    // Barra fija móvil
    $("#barBack")?.addEventListener("click", () => {
      if (state.view === "pickup" && state.pickup.step > 1) goPickupStep(state.pickup.step - 1);
      else switchView("pick");
    });
    $("#ctaBar")?.addEventListener("click", () => {
      if (state.view === "delivery") confirmDelivery(true);
      else if (state.view === "pickup") {
        if (state.pickup.step < 3) goPickupStep(state.pickup.step + 1);
        else confirmPickup(true);
      }
    });

    // Confirmación
    $("#editChoiceBtn")?.addEventListener("click", () => {
      switchView(state.lastMode === "pickup" ? "pickup" : "delivery");
    });
    $("#restartBtn")?.addEventListener("click", () => switchView("pick"));

    window.addEventListener("resize", () => {
      updateBarHeight();
      if (state.view === "pickup") updatePickupWizard();
    });
  }

  /* ------------------------------------------------------------------ arranque */
  renderSavedBanner();
  renderDeliveryTags();
  bindEvents();
  syncCtaLocks();

  // Animación inicial de la portada de selección
  const pickEl = $("#pick");
  if (pickEl) {
    pickEl.classList.add("is-entering");
    setTimeout(() => pickEl.classList.remove("is-entering"), 900);
  }

  // Cortina de llegada cuando se viene de otra página con la bandera
  initFlagCurtain();
})();
