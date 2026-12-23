/* The Cube del Alma — capa de pedido (/pedir) sobre la carta de /carta.
   La carta, la mesa, las hojas, los idiomas y las animaciones las pone carta.js;
   aquí solo va lo propio de entrega/recogida: cortina de bandera, resumen del
   pedido, envío gratis, total con envío y confirmación. */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const storage = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
  };

  const PREF_KEY = "cube_domicilio_pref";
  const CART_KEY = "cube_domicilio_cart";
  const LOCALE = { es: "es-ES", en: "en-IE", ca: "ca-ES", fr: "fr-FR", de: "de-DE", it: "it-IT" };

  function getLang() {
    const l = storage.get("cube_lang", "es");
    return LOCALE[l] ? l : "es";
  }
  function T(s) {
    const l = getLang();
    if (!l || l === "es") return s;
    return ((window.I18N || {})[l] || {})[s] || s;
  }
  function fmt(p) {
    if (p == null) return "";
    return new Intl.NumberFormat(LOCALE[getLang()] || "es-ES", { style: "currency", currency: "EUR" }).format(p);
  }

  /* ==================================================================
     CORTINA DE LA BANDERA VENEZOLANA (igual que / y /domicilio)
     ================================================================== */
  let flagNavLocked = false;

  function prepareFlagOut() {
    const box = $("#fx");
    const stars = $("#fxStars");
    if (!box) return null;
    clearTimeout(window.__cubeFlagTimer);
    box.classList.remove("fx--out");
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
    if (reduceMotion) {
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
    gsap.timeline({ onComplete: () => { window.location.href = url; } })
      .set(strips, { x: 0, xPercent: -101 })
      .set(starTargets, { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 })
      .to(strips, { xPercent: 0, duration: 0.5, ease: "power3.inOut", stagger: 0.08 })
      .add(() => starTargets.forEach((star, i) => {
        const a = (20 * i - 70) * Math.PI / 180;
        gsap.fromTo(star, { x: 0, y: 0, scale: 0, rotate: -180 }, {
          x: Math.sin(a) * spread,
          y: -Math.cos(a) * spread + 0.55 * spread,
          scale: 1,
          rotate: 0,
          duration: 0.45,
          ease: "back.out(2.2)",
          delay: 0.035 * i,
        });
      }), "-=.12")
      .to({}, { duration: 0.55 });
  }

  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    flagNavLocked = false;
    delete document.body.dataset.flagNav;
    const box = $("#fx");
    const stars = $("#fxStars");
    if (box) box.classList.remove("fx--out", "fx-cover");
    if (stars) stars.innerHTML = "";
    if (window.gsap) gsap.set("#fx i", { clearProps: "all" });
  });

  // Volver al inicio o ir a entrega/recogida con la cortina de la bandera
  $$('a[href="/"], a[href="/domicilio/index.html"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      goWithFlag(a.getAttribute("href"));
    });
  });

  /* ==================================================================
     CONTEXTO DEL PEDIDO (ENTREGA / RECOGIDA)
     ================================================================== */
  const DATA = window.DOMICILIO || {};
  const STORES = DATA.stores || [];
  const pref = storage.get(PREF_KEY, null);
  const store = STORES.find((s) => s.id === pref?.storeId) || STORES[0] || {
    id: "day", name: "The Cube Day", fee: 2.5, freeOver: 25, eta: "25–35 min", prep: 20, address: "Tarragona",
  };

  const SCOOTER = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="17" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="17" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 17h6l2-9h-3M5 14 3 8h5M14 8h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const BAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l1 13H5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8a3 3 0 0 1 6 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  function dateLabel(iso) {
    if (!iso) return "";
    const [y, m, d] = String(iso).split("-").map(Number);
    const dt = y && m && d ? new Date(y, m - 1, d) : new Date(iso);
    if (isNaN(dt)) return iso;
    try {
      return new Intl.DateTimeFormat(LOCALE[getLang()] || "es-ES", { weekday: "short", day: "numeric", month: "short" }).format(dt);
    } catch { return iso; }
  }

  function renderOrderContext() {
    const ico = $("#ctxIco");
    const title = $("#ctxTitle");
    const sub = $("#ctxSub");
    const edit = $("#ctxEdit");
    if (!title || !sub || !ico) return;

    if (pref?.mode === "pickup") {
      ico.className = "order-ctx__ico is-pickup";
      ico.innerHTML = BAG;
      title.textContent = `${T("Recogida en")} ${store.name}`;
      const when = pref.asap
        ? `${T("Lo antes posible")} (~${store.prep || 20} min)`
        : [dateLabel(pref.date), pref.time].filter(Boolean).join(" · ");
      sub.textContent = `${when} · ${store.address}`;
      if (edit) edit.hidden = false;
    } else if (pref?.mode === "delivery") {
      ico.className = "order-ctx__ico";
      ico.innerHTML = SCOOTER;
      title.textContent = `${T("Entrega")} · ${store.name}`;
      sub.textContent = `${pref.address || ""}${pref.door ? `, ${pref.door}` : ""}${pref.cp ? ` (${pref.cp})` : ""} · ${store.eta}`;
      if (edit) edit.hidden = false;
    } else {
      ico.className = "order-ctx__ico";
      ico.innerHTML = BAG;
      title.textContent = T("Elige tu comida");
      sub.textContent = T("Al finalizar elegirás recogida en tienda o envío a domicilio.");
      if (edit) edit.hidden = true;
    }
  }

  /* ==================================================================
     ENVÍO, SUBTOTAL, TOTAL Y CONFIRMACIÓN
     ================================================================== */
  let lastSummary = { count: 0, subtotal: 0, fee: 0, total: 0 };

  function totals(mesaList) {
    const count = mesaList.reduce((a, l) => a + (l.qty || 0), 0);
    const subtotal = mesaList.reduce((a, l) => a + (l.unit || 0) * (l.qty || 0), 0);
    const isDelivery = pref?.mode === "delivery";
    const freeOver = store.freeOver || 25;
    const fee = !isDelivery || subtotal === 0 || subtotal >= freeOver ? 0 : (store.fee || 2.5);
    return { count, subtotal, fee, total: subtotal + fee, isDelivery, freeOver };
  }

  function syncPedido(mesaList) {
    const c = totals(Array.isArray(mesaList) ? mesaList : []);
    lastSummary = c;

    const sumRows = $("#sumRows");
    const totalEl = $("#mesaTotal");
    const freeBar = $("#freeBar");
    if (totalEl) totalEl.textContent = fmt(c.total);

    if (sumRows) {
      sumRows.hidden = c.count === 0;
      if (c.count) {
        const feeLabel = pref?.mode
          ? (c.isDelivery ? T("Envío") : T("Recogida en local"))
          : T("Entrega o recogida");
        const feeValue = pref?.mode
          ? (c.fee === 0 ? T("Gratis") : fmt(c.fee))
          : T("En el siguiente paso");
        sumRows.innerHTML = `
          <div><span>${esc(T("Subtotal"))}</span><span>${fmt(c.subtotal)}</span></div>
          <div><span>${esc(feeLabel)}</span><span class="${pref?.mode && c.fee === 0 ? "is-free" : ""}">${esc(feeValue)}</span></div>`;
      } else {
        sumRows.innerHTML = "";
      }
    }

    if (freeBar) {
      if (c.isDelivery && c.count > 0) {
        const pct = Math.min(100, (c.subtotal / c.freeOver) * 100);
        const left = Math.max(0, c.freeOver - c.subtotal);
        freeBar.hidden = false;
        freeBar.innerHTML = left > 0
          ? `${esc(T("Te faltan"))} <b>${fmt(left)}</b> ${esc(T("para el envío gratis"))}<div class="free-bar__track"><i style="width:${pct}%"></i></div>`
          : `<b>${esc(T("¡Genial! Tienes el envío gratis en este pedido."))}</b><div class="free-bar__track"><i style="width:100%"></i></div>`;
      } else {
        freeBar.hidden = true;
        freeBar.innerHTML = "";
      }
    }

    renderMiniCart();
  }

  /* ==================================================================
     MINI-POPUP DE RESUMEN (aparece al añadir un producto)
     ================================================================== */
  const miniEl = $("#miniCart");
  const miniCountEl = $("#miniCartCount");
  const miniTotalEl = $("#miniCartTotal");
  const miniBtn = $("#miniCartBtn");
  let miniShown = false;
  let miniPending = 0;

  function renderMiniCart() {
    if (!miniEl) return;
    const c = lastSummary;
    if (miniCountEl) miniCountEl.textContent = `${c.count} ${T(c.count === 1 ? "artículo" : "artículos")}`;
    if (miniTotalEl) miniTotalEl.textContent = fmt(c.total);
  }

  function showMiniCartNow() {
    if (!miniEl) return;
    renderMiniCart();
    const wasShown = miniShown;
    miniEl.classList.add("is-on");
    miniEl.setAttribute("aria-hidden", "false");
    document.body.classList.add("has-mini-cart");
    miniShown = true;
    // Cada producto nuevo vuelve a dar el toque de entrada al popup
    if (wasShown && !reduceMotion) {
      miniEl.classList.remove("is-pop");
      void miniEl.offsetWidth;
      miniEl.classList.add("is-pop");
    }
  }

  // Si hay una hoja abierta o cerrándose (p. ej. la ficha del producto), espera a que
  // termine para que el popup no quede tapado y se vea aparecer al cerrarse la ficha.
  function showMiniCart() {
    if (!miniEl) return;
    if (!document.querySelector(".sheet.open, .sheet.closing")) {
      clearInterval(miniPending);
      miniPending = 0;
      showMiniCartNow();
      return;
    }
    renderMiniCart();
    if (miniPending) return;
    miniPending = setInterval(() => {
      if (document.querySelector(".sheet.open, .sheet.closing")) return;
      clearInterval(miniPending);
      miniPending = 0;
      if (lastSummary.count) showMiniCartNow();
    }, 60);
  }

  function hideMiniCart() {
    clearInterval(miniPending);
    miniPending = 0;
    if (!miniEl) return;
    miniEl.classList.remove("is-on", "is-pop");
    miniEl.setAttribute("aria-hidden", "true");
    document.body.classList.remove("has-mini-cart");
    miniShown = false;
  }

  /* ---------- hoja de elección: entrega a domicilio o recogida ---------- */
  const modeSheet = $("#modeSheet");

  function updateModeSheet() {
    const c = lastSummary;
    const countEl = $("#modeCount");
    const totalEl = $("#modeTotal");
    const freeEl = $("#modeFreeTag");
    if (countEl) countEl.textContent = `${c.count} ${T(c.count === 1 ? "artículo" : "artículos")}`;
    if (totalEl) totalEl.textContent = fmt(c.subtotal);
    if (freeEl) freeEl.textContent = `${T("Envío gratis desde")} ${fmt(store.freeOver || 25)}`;
  }

  function openModeSheet() {
    if (!modeSheet) {
      goWithFlag("/domicilio/index.html");
      return;
    }
    updateModeSheet();

    modeSheet.classList.remove("closing");
    modeSheet.classList.add("open");
    modeSheet.setAttribute("aria-hidden", "false");
    document.body.classList.add("sheet-open", "mode-open");
    const f = modeSheet.querySelector(".sheet-x");
    if (f) setTimeout(() => f.focus({ preventScroll: true }), 60);
  }

  if (modeSheet) {
    // El cierre (botón, fondo, Escape) lo gestiona carta.js; aquí solo soltamos el bloqueo de scroll
    modeSheet.querySelectorAll("[data-close]").forEach((b) => {
      b.addEventListener("click", () => document.body.classList.remove("mode-open"));
    });
    addEventListener("keydown", (e) => {
      if (e.key === "Escape") document.body.classList.remove("mode-open");
    });
    modeSheet.querySelectorAll("[data-mode-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.modeOpt;
        if (mode !== "delivery" && mode !== "pickup") return;
        const prev = storage.get(PREF_KEY, {}) || {};
        storage.set(PREF_KEY, { ...prev, mode });
        goWithFlag(`/domicilio/index.html?mode=${mode}`);
      });
    });
  }

  if (miniBtn) {
    miniBtn.addEventListener("click", () => {
      if (!lastSummary.count) return;
      // Abre la hoja de resumen del pedido (la misma que el botón de la bolsa)
      const bag = $("#mesaBtn");
      if (bag) bag.click();
    });
  }

  let toastT = 0;
  function toast(msg) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 2200);
  }

  let lastCount = 0;
  let cartReady = false;
  let lastMesa = [];
  document.addEventListener("carta:mesa", (e) => {
    lastMesa = e.detail?.mesa || [];
    syncPedido(lastMesa);
    const c = lastSummary;
    if (!c.count) {
      hideMiniCart();
    } else if (cartReady && c.count > lastCount) {
      showMiniCart();
    } else if (miniShown) {
      renderMiniCart();
    }
    lastCount = c.count;
    cartReady = true;
  });
  document.addEventListener("carta:lang", () => {
    renderOrderContext();
    syncPedido(lastMesa);
    updateModeSheet();
  });

  const cont = $("#cartContinue");
  if (cont) {
    cont.addEventListener("click", () => {
      if (!lastSummary.count) return;
      openModeSheet();
    });
  }

  /* ---------- burbujas rápidas tipo Glovo ---------- */
  const hubBtns = $$("#glovoHub [data-jump]");
  hubBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.jump;
      const target = id ? document.getElementById(id) : null;
      hubBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      if (target) {
        target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      }
    });
  });

  /* ---------- arranque ---------- */
  renderOrderContext();
  lastMesa = storage.get(CART_KEY, []);
  if (!Array.isArray(lastMesa)) lastMesa = [];
  syncPedido(lastMesa);
  // El carrito guardado ya cuenta como punto de partida: así el primer producto que
  // se añade después de cargar la página también dispara el popup.
  lastCount = lastSummary.count;
  cartReady = true;
  updateModeSheet();
})();
