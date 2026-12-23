/* The Cube del Alma — Finalizar pedido (/checkout) */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const storage = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };

  const PREF_KEY = "cube_domicilio_pref";
  const CART_KEY = "cube_domicilio_cart";
  const CUSTOMER_KEY = "cube_domicilio_customer";
  const LOCALE = { es: "es-ES", en: "en-IE", ca: "ca-ES", fr: "fr-FR", de: "de-DE", it: "it-IT" };

  function getLang() {
    const l = storage.get("cube_lang", "es");
    return LOCALE[l] ? l : "es";
  }
  function fmt(p) {
    return new Intl.NumberFormat(LOCALE[getLang()] || "es-ES", { style: "currency", currency: "EUR" }).format(p || 0);
  }
  function T(s, vars) {
    const l = getLang();
    let out = l && l !== "es" ? (((window.I18N || {})[l] || {})[s] || s) : s;
    if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return out;
  }
  function applyStatic() {
    document.documentElement.lang = getLang();
    $$("[data-t]").forEach((el) => { el.textContent = T(el.getAttribute("data-t")); });
    $$("[data-th]").forEach((el) => { el.innerHTML = T(el.getAttribute("data-th")); });
    $$("[data-ta]").forEach((el) => el.setAttribute("aria-label", T(el.getAttribute("data-ta"))));
    $$("[data-tp]").forEach((el) => el.setAttribute("placeholder", T(el.getAttribute("data-tp"))));
  }
  applyStatic();

  /* ==================================================================
     CORTINA DE LA BANDERA VENEZOLANA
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
      .to({}, { duration: 0.5 });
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

  $$("[data-flag-link]").forEach((a) => {
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const href = a.getAttribute("data-flag-link");
      if (!href) return;
      e.preventDefault();
      goWithFlag(href);
    });
  });

  /* ==================================================================
     DATOS DE ENTREGA / RECOGIDA Y CARRITO
     ================================================================== */
  const DATA = window.DOMICILIO || {};
  const STORES = DATA.stores || [];
  const pref = storage.get(PREF_KEY, null);
  // Volver y Editar llevan directamente al modo en el que estabas (domicilio o recogida)
  const backMode = pref?.mode === "delivery" || pref?.mode === "pickup" ? pref.mode : "";
  if (backMode) {
    const modeUrl = `/domicilio/index.html?mode=${backMode}`;
    $$(".ck-back, .ck-info__edit").forEach((a) => {
      a.setAttribute("href", modeUrl);
      a.setAttribute("data-flag-link", modeUrl);
    });
  }
  const rawCart = storage.get(CART_KEY, []);
  const cart = (Array.isArray(rawCart) ? rawCart : []).filter((l) => l && (l.name || l.n) && (l.qty || 0) > 0);
  const store = STORES.find((s) => s.id === pref?.storeId) || STORES[0] || {
    id: "day", name: "The Cube Day", fee: 2.5, freeOver: 25, eta: "25–35 min", prep: 20, address: "C/ Castellers de Tarragona, 1",
  };

  // En entrega el checkout usa la estética blanco y negro de /domicilio;
  // en recogida se mantiene el tema del local.
  const mode = pref?.mode === "delivery" ? "delivery" : pref?.mode === "pickup" ? "pickup" : "";
  if (mode) document.body.dataset.view = mode;
  if (mode !== "delivery" && pref?.storeId && ["day", "fusion", "font"].includes(pref.storeId)) {
    document.body.dataset.loc = pref.storeId;
  }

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

  function renderInfo() {
    const ico = $("#ckInfoIco");
    const tag = $("#ckInfoTag");
    const place = $("#ckInfoPlace");
    const timeTxt = $("#ckInfoTimeTxt");
    const storeTxt = $("#ckInfoStoreTxt");

    if (pref?.mode === "pickup") {
      ico.className = "ck-info__ico is-pickup";
      ico.innerHTML = BAG;
      tag.textContent = T("Recogida en local");
      place.textContent = store.address;
      timeTxt.textContent = pref.asap
        ? T("Lo antes posible (~{min} min)", { min: store.prep || 20 })
        : [dateLabel(pref.date), pref.time].filter(Boolean).join(" · ") || T("En ~{min} min", { min: store.prep || 20 });
      storeTxt.textContent = store.name;
    } else if (pref?.mode === "delivery") {
      ico.className = "ck-info__ico";
      ico.innerHTML = SCOOTER;
      tag.textContent = T("Entrega a domicilio");
      const addr = [pref.address, pref.door].filter(Boolean).join(", ");
      place.textContent = `${addr || T("Dirección sin indicar")}${pref.cp ? ` (${pref.cp})` : ""}`;
      timeTxt.textContent = T("Estimado: {eta}", { eta: store.eta || "25–35 min" });
      storeTxt.textContent = T("Sale de {store}", { store: store.name });
    } else {
      ico.className = "ck-info__ico";
      ico.innerHTML = SCOOTER;
      tag.textContent = T("Entrega o recogida");
      place.textContent = T("Aún no has elegido dirección ni local");
      timeTxt.textContent = T("Por definir");
      storeTxt.textContent = T("Pulsa Editar para elegirlo");
    }
  }

  function calcTotals() {
    const count = cart.reduce((a, l) => a + (l.qty || 0), 0);
    const subtotal = cart.reduce((a, l) => a + (l.unit || 0) * (l.qty || 0), 0);
    const isDelivery = pref?.mode === "delivery";
    const freeOver = store.freeOver || 25;
    const fee = !isDelivery || subtotal === 0 || subtotal >= freeOver ? 0 : (store.fee || 2.5);
    return { count, subtotal, fee, total: subtotal + fee, isDelivery };
  }

  const summary = calcTotals();

  function renderSummary() {
    const emptyEl = $("#ckEmpty");
    const gridEl = $("#ckGrid");
    if (!summary.count) {
      emptyEl.hidden = false;
      gridEl.hidden = true;
      return;
    }
    emptyEl.hidden = true;
    gridEl.hidden = false;

    const list = $("#ckItems");
    list.innerHTML = cart.map((l) => {
      const name = T(l.name || l.n || "Producto");
      const picks = Array.isArray(l.picks) && l.picks.length ? l.picks.map((p) => T(p)).join(", ") : (Array.isArray(l.opts) ? l.opts.map((p) => T(p)).join(", ") : "");
      return `
        <li class="ck-item">
          <span class="ck-item__qty">${l.qty}×</span>
          <div class="ck-item__info">
            <b>${esc(name)}</b>
            ${picks ? `<small>${esc(picks)}</small>` : ""}
          </div>
          <span class="ck-item__price">${fmt((l.unit || 0) * l.qty)}</span>
        </li>`;
    }).join("");

    $("#ckSubtotal").textContent = fmt(summary.subtotal);
    $("#ckFeeLabel").textContent = summary.isDelivery ? T("Envío") : T("Recogida en local");
    const feeEl = $("#ckFee");
    feeEl.textContent = summary.fee === 0 ? T("Gratis") : fmt(summary.fee);
    feeEl.classList.toggle("is-free", summary.fee === 0);
    $("#ckTotal").textContent = fmt(summary.total);
    $("#ckPayLabel").textContent = T("Pagar {total}", { total: fmt(summary.total) });
  }

  /* ==================================================================
     FORMULARIO, FORMATO DE TELÉFONO Y VALIDACIÓN
     ================================================================== */
  const form = $("#ckForm");
  const nameIn = $("#ckName");
  const emailIn = $("#ckEmail");
  const phoneIn = $("#ckPhone");
  const privacyIn = $("#ckPrivacy");
  const termsIn = $("#ckTerms");
  const payBtn = $("#ckPay");

  // Restaurar datos previos si el usuario volvió para editar
  const saved = storage.get(CUSTOMER_KEY, null);
  if (saved) {
    if (saved.name) nameIn.value = saved.name;
    if (saved.email) emailIn.value = saved.email;
    if (saved.phone) phoneIn.value = formatPhone(saved.phone);
  }

  function formatPhone(val) {
    const digits = String(val || "").replace(/\D/g, "").slice(0, 9);
    const parts = [];
    if (digits.length > 0) parts.push(digits.slice(0, 3));
    if (digits.length > 3) parts.push(digits.slice(3, 6));
    if (digits.length > 6) parts.push(digits.slice(6, 9));
    return parts.join(" ");
  }

  phoneIn.addEventListener("input", () => {
    phoneIn.value = formatPhone(phoneIn.value);
    if (phoneIn.closest(".ck-field").classList.contains("is-invalid")) validateField("phone");
  });

  function setError(key, msg) {
    const errEl = $(`[data-err="${key}"]`);
    if (errEl) {
      errEl.textContent = msg || "";
      errEl.hidden = !msg;
    }
    if (key === "privacy" || key === "terms") {
      const lbl = $(`label[for="ck${key === "privacy" ? "Privacy" : "Terms"}"]`);
      if (lbl) lbl.classList.toggle("is-invalid", Boolean(msg));
    } else {
      const input = key === "name" ? nameIn : key === "email" ? emailIn : phoneIn;
      const field = input.closest(".ck-field");
      if (field) {
        field.classList.toggle("is-invalid", Boolean(msg));
        field.classList.toggle("is-valid", !msg && input.value.trim().length > 0);
      }
    }
  }

  function validateField(key) {
    if (key === "name") {
      const v = nameIn.value.trim();
      if (v.length < 2) { setError("name", T("Escribe tu nombre.")); return false; }
      setError("name", ""); return true;
    }
    if (key === "email") {
      const v = emailIn.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { setError("email", T("Introduce un correo válido.")); return false; }
      setError("email", ""); return true;
    }
    if (key === "phone") {
      const digits = phoneIn.value.replace(/\D/g, "");
      if (digits.length !== 9) { setError("phone", T("Introduce un móvil válido de 9 dígitos.")); return false; }
      setError("phone", ""); return true;
    }
    if (key === "privacy") {
      if (!privacyIn.checked) { setError("privacy", T("Debes confirmar que has leído la política de privacidad.")); return false; }
      setError("privacy", ""); return true;
    }
    if (key === "terms") {
      if (!termsIn.checked) { setError("terms", T("Debes aceptar los términos y condiciones.")); return false; }
      setError("terms", ""); return true;
    }
    return true;
  }

  [["name", nameIn], ["email", emailIn], ["phone", phoneIn]].forEach(([k, el]) => {
    el.addEventListener("blur", () => { if (el.value.trim()) validateField(k); });
    el.addEventListener("input", () => {
      if (el.closest(".ck-field").classList.contains("is-invalid")) validateField(k);
    });
  });
  privacyIn.addEventListener("change", () => validateField("privacy"));
  termsIn.addEventListener("change", () => validateField("terms"));

  /* ==================================================================
     MODALES LEGALES Y CONFIRMACIÓN
     ================================================================== */
  const legalModal = $("#legalModal");
  const doneModal = $("#doneModal");

  function openLegal(key) {
    const item = (DATA.legal || {})[key];
    if (!item) return;
    $("#legalTitle").textContent = T(item.title);
    $("#legalBody").textContent = T(item.body);
    legalModal.classList.add("open");
    legalModal.setAttribute("aria-hidden", "false");
  }
  function closeLegal() {
    legalModal.classList.remove("open");
    legalModal.setAttribute("aria-hidden", "true");
  }

  $$("[data-legal]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openLegal(btn.dataset.legal);
    });
  });
  $$("[data-close-modal]", legalModal).forEach((el) => el.addEventListener("click", closeLegal));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && legalModal.classList.contains("open")) closeLegal();
  });

  function launchConfetti() {
    if (reduceMotion) return;
    const box = $("#ckConfetti");
    if (!box) return;
    const colors = ["#ffcf00", "#0033ff", "#e21b1b", "#ff9500", "#fbeee0", "#51cf66"];
    box.innerHTML = Array.from({ length: 48 }, (_, i) => {
      const left = (Math.random() * 100).toFixed(2);
      const tx = ((Math.random() - 0.5) * 260).toFixed(0);
      const r = (360 + Math.random() * 540).toFixed(0);
      const d = (1.6 + Math.random() * 1.4).toFixed(2);
      const delay = (Math.random() * 0.35).toFixed(2);
      return `<i style="left:${left}%;background:${colors[i % colors.length]};--tx:${tx}px;--r:${r}deg;--d:${d}s;animation-delay:${delay}s"></i>`;
    }).join("");
    setTimeout(() => { box.innerHTML = ""; }, 3500);
  }

  let toastT = 0;
  function toast(msg) {
    const t = $("#ckToast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 2600);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const keys = ["name", "email", "phone", "privacy", "terms"];
    const results = keys.map((k) => validateField(k));
    const firstBad = keys[results.indexOf(false)];

    if (firstBad) {
      payBtn.classList.remove("is-shake");
      void payBtn.offsetWidth;
      payBtn.classList.add("is-shake");
      toast(T("Revisa los campos marcados antes de pagar."));
      const target = firstBad === "name" ? nameIn : firstBad === "email" ? emailIn : firstBad === "phone" ? phoneIn : firstBad === "privacy" ? privacyIn : termsIn;
      target.focus({ preventScroll: false });
      return;
    }

    const customer = {
      name: nameIn.value.trim(),
      email: emailIn.value.trim(),
      phone: phoneIn.value.replace(/\D/g, ""),
      dial: "+34",
      privacy: true,
      terms: true,
    };
    storage.set(CUSTOMER_KEY, customer);

    payBtn.classList.add("is-loading");
    $("#ckPayLabel").textContent = T("Procesando…");

    setTimeout(() => {
      const code = "TC-" + Math.floor(1000 + Math.random() * 9000);
      storage.set("cube_last_order", {
        code,
        customer,
        pref,
        items: cart,
        summary,
        createdAt: new Date().toISOString(),
      });
      storage.del(CART_KEY);

      payBtn.classList.remove("is-loading");
      $("#ckPayLabel").textContent = T("Pagar {total}", { total: fmt(summary.total) });
      $("#doneCode").textContent = T("Pedido #{code}", { code });
      const modeTxt = pref?.mode === "pickup"
        ? T("recogida en {store}", { store: store.name })
        : T("entrega en {store}", { store: pref?.address || store.name });
      $("#doneMsg").textContent = T("Gracias, {name}. Hemos registrado tu pedido por {total} ({mode}). Te enviaremos la confirmación a {email}.", {
        name: customer.name,
        total: fmt(summary.total),
        mode: modeTxt,
        email: customer.email,
      });

      doneModal.classList.add("open");
      doneModal.setAttribute("aria-hidden", "false");
      launchConfetti();
    }, reduceMotion ? 100 : 900);
  });

  /* ---------- arranque y animaciones de entrada ---------- */
  renderInfo();
  renderSummary();

  if (!reduceMotion && window.gsap) {
    gsap.from("[data-anim]", {
      y: 26,
      opacity: 0,
      duration: 0.72,
      stagger: 0.08,
      ease: "power3.out",
      clearProps: "transform,opacity",
      delay: document.documentElement.classList.contains("flag-enter") ? 0.22 : 0.05,
    });
  }
})();
