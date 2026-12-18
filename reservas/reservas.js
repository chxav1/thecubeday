(() => {
  "use strict";

  const LOCATIONS = {
    day: {
      subtitle: "DAY",
      name: "Day",
      title: "The Cube Day",
      logo: "/img/logo-day.webp",
      video: "/vid/day.mp4",
      note: "Luces cálidas, techo vegetal y arepas que no paran de salir del budare.",
    },
    fusion: {
      subtitle: "FUSION",
      name: "Fusion",
      title: "The Cube Fusion",
      logo: "/img/logo-fusion.webp",
      video: "/vid/fusion.mp4",
      note: "Barra de madera, coctelería y happy hour.",
    },
    font: {
      subtitle: "DE LA FONT",
      name: "de la Font",
      title: "The Cube de la Font",
      logo: "/img/logo-font.webp",
      video: "/vid/font.mp4",
      note: "El de las bravas: mesas largas y cerveza fría.",
    },
  };

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fx = document.querySelector("#fx");
  const fxStars = document.querySelector("#fxStars");

  const playFlagReveal = () => {
    const arrivedWithFlag = document.documentElement.classList.contains("flag-enter");
    if (!fx || !fxStars || !arrivedWithFlag) return;

    const radius = Math.min(0.3 * window.innerWidth, 0.14 * window.innerHeight);
    fxStars.innerHTML = Array.from({ length: 8 }, (_, index) => {
      const angle = ((20 * index - 70) * Math.PI) / 180;
      const sx = (Math.sin(angle) * radius).toFixed(1);
      const sy = (-Math.cos(angle) * radius + 0.55 * radius).toFixed(1);
      return `<b style="--sx:${sx}px;--sy:${sy}px;transition-delay:${index * 20}ms">★</b>`;
    }).join("");

    if (reducedMotion) {
      document.documentElement.classList.remove("flag-enter");
      fx.hidden = true;
      return;
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        fx.classList.add("fx--out");
        document.documentElement.classList.remove("flag-enter");
        setTimeout(() => {
          fx.classList.remove("fx--out");
          fxStars.innerHTML = "";
        }, 900);
      });
    });
  };

  const pickSection = document.querySelector("#pick");
  const bookSection = document.querySelector("#book");
  const pickCards = document.querySelectorAll(".card-loc");
  const changeLocBtn = document.querySelector("#changeLoc");

  const bookName = document.querySelector("#bookName");
  const bookLogo = document.querySelector("#bookLogo");
  const bookMediaLogo = document.querySelector("#bookMediaLogo");
  const bookNote = document.querySelector("#bookNote");
  const bookVideo = document.querySelector("#bookVideo");
  const bookVideoSrc = document.querySelector("#bookVideoSrc");

  const form = document.querySelector("#reservaForm");
  const nameInput = document.querySelector("#name");
  const emailInput = document.querySelector("#email");
  const phoneInput = document.querySelector("#phone");
  const peopleInput = document.querySelector("#people");
  const dateInput = document.querySelector("#date");
  const hourSelect = document.querySelector("#hour");
  const allergyInput = document.querySelector("#allergy");

  const errorPopup = document.querySelector("#error");
  const errorMsg = document.querySelector("#errorMsg");
  const okPopup = document.querySelector("#ok");
  const okCloseBtn = document.querySelector("#okClose");

  const defaultHourOption =
    '<option value="" disabled selected>Seleccione una fecha antes</option>';

  let currentLocation = null;
  let errorTimer = null;
  let isTransitioning = false;

  const canViewTransition =
    typeof document.startViewTransition === "function" && !reducedMotion;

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

  const formatDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const today = new Date();
  const oneYearLater = new Date();
  oneYearLater.setFullYear(today.getFullYear() + 1);

  dateInput.min = formatDate(today);
  dateInput.max = formatDate(oneYearLater);

  const resetHourSelect = () => {
    hourSelect.innerHTML = defaultHourOption;
  };

  const showErrorMsg = (msg) => {
    errorMsg.textContent = msg;
    errorPopup.classList.remove("show", "out");
    void errorPopup.offsetWidth;
    errorPopup.classList.add("show");
    clearTimeout(errorTimer);
    errorTimer = setTimeout(() => {
      errorPopup.classList.remove("show");
      errorPopup.classList.add("out");
    }, 2500);
  };

  const getValidHours = (selectedDateStr) => {
    const isDeLaFont = currentLocation === "font";
    const hours = [];

    // Turno de comida: 12:00 a 16:00
    for (let t = 12; t <= 16; t += 0.5) {
      hours.push(t);
    }

    // Turno de cena: 19:00 a 24:00 (00:00)
    for (let t = 19; t <= 24; t += 0.5) {
      hours.push(t);
    }

    // De La Font: Madrugada 00:30 a 04:00 (0.5 a 4.0)
    if (isDeLaFont) {
      for (let t = 0.5; t <= 4; t += 0.5) {
        hours.push(t);
      }
    }

    const formattedHours = hours.map((t) => {
      const actualTime = t >= 24 ? t - 24 : t;
      const h = Math.floor(actualTime);
      const m = t % 1 === 0 ? "00" : "30";
      return `${h.toString().padStart(2, "0")}:${m}`;
    });

    // Si la fecha seleccionada es hoy, filtrar las horas pasadas
    const now = new Date();
    if (selectedDateStr === formatDate(now)) {
      const currentDecimal = now.getHours() + now.getMinutes() / 60;
      return formattedHours.filter((timeStr) => {
        const [hStr, mStr] = timeStr.split(":");
        const hNum = parseInt(hStr, 10);
        const mNum = parseInt(mStr, 10);
        let timeDecimal = hNum + mNum / 60;
        if (isDeLaFont && hNum <= 4) {
          timeDecimal += 24;
        }
        return timeDecimal > currentDecimal + 0.5;
      });
    }

    return formattedHours;
  };

  const handleDateChange = () => {
    if (!dateInput.value) {
      resetHourSelect();
      return;
    }

    const validHours = getValidHours(dateInput.value);
    if (validHours.length === 0) {
      showErrorMsg("Lo sentimos, no hay horas disponibles para el día de hoy.");
      hourSelect.innerHTML =
        '<option value="" disabled selected>No hay horas disponibles</option>';
      return;
    }

    let options =
      '<option value="" disabled selected>Seleccione una hora</option>';
    validHours.forEach((h) => {
      options += `<option value="${h}">${h}</option>`;
    });
    hourSelect.innerHTML = options;
  };

  const applyLocation = (key, updateUrl = true, animate = true) => {
    const locationData = LOCATIONS[key];
    if (!locationData) return;

    currentLocation = key;
    document.body.dataset.loc = key;

    bookName.textContent = locationData.name;
    bookLogo.src = locationData.logo;
    bookLogo.alt = locationData.title;
    bookMediaLogo.src = locationData.logo;
    bookMediaLogo.alt = locationData.title;
    bookNote.textContent = locationData.note;

    bookVideoSrc.src = locationData.video;
    bookVideo.load();
    const playPromise = bookVideo.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }

    document.title = `${locationData.title} · Reservar mesa`;

    pickSection.hidden = true;
    pickSection.classList.remove("is-leaving", "is-entering");
    pickCards.forEach((c) => c.classList.remove("is-chosen"));
    bookSection.hidden = false;
    bookSection.classList.remove("is-leaving", "is-entering");
    if (animate) triggerEnter(bookSection);

    resetHourSelect();
    if (dateInput.value) handleDateChange();

    if (updateUrl) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("loc", key);
        window.history.replaceState(null, "", url);
      } catch (error) {
        console.error(error);
      }
    }

    window.scrollTo({ top: 0, behavior: !animate || reducedMotion ? "auto" : "smooth" });
  };

  const setLocation = (key, updateUrl = true, clickedCard = null) => {
    const locationData = LOCATIONS[key];
    if (!locationData || isTransitioning) return;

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

        if (typeof bookLogo.decode === "function") {
          await bookLogo.decode().catch(() => {});
        }
      });

      transition.finished.finally(() => {
        clearViewTransitionNames();
        isTransitioning = false;
      });
      return;
    }

    if (!pickSection.hidden && !reducedMotion) {
      isTransitioning = true;
      document.body.dataset.loc = key;
      pickCards.forEach((c) => c.classList.toggle("is-chosen", c === card));
      pickSection.classList.remove("is-entering");
      pickSection.classList.add("is-leaving");

      setTimeout(() => {
        applyLocation(key, updateUrl, true);
        isTransitioning = false;
      }, 280);
      return;
    }

    applyLocation(key, updateUrl, true);
  };

  const applyPicker = (animate = true) => {
    currentLocation = null;
    document.body.dataset.loc = "";
    bookSection.hidden = true;
    bookSection.classList.remove("is-leaving", "is-entering");
    pickSection.hidden = false;
    pickSection.classList.remove("is-leaving", "is-entering");
    if (animate) triggerEnter(pickSection);
    document.title = "Reservar mesa · The Cube del Alma";
    resetHourSelect();

    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("loc");
      window.history.replaceState(null, "", url);
    } catch (error) {
      console.error(error);
    }

    window.scrollTo({ top: 0, behavior: !animate || reducedMotion ? "auto" : "smooth" });
  };

  const showPicker = () => {
    if (isTransitioning) return;

    if (!bookSection.hidden && canViewTransition && currentLocation) {
      const prevLoc = currentLocation;
      const targetCard = document.querySelector(`.card-loc[data-loc="${prevLoc}"]`);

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

        transition.finished.finally(() => {
          clearViewTransitionNames();
          isTransitioning = false;
        });
        return;
      }
    }

    if (!bookSection.hidden && !reducedMotion) {
      isTransitioning = true;
      document.body.dataset.loc = "";
      bookSection.classList.remove("is-entering");
      bookSection.classList.add("is-leaving");

      setTimeout(() => {
        applyPicker(true);
        isTransitioning = false;
      }, 250);
      return;
    }

    applyPicker(true);
  };

  pickCards.forEach((card) => {
    card.addEventListener("click", () => setLocation(card.dataset.loc, true, card));
  });

  changeLocBtn.addEventListener("click", showPicker);
  dateInput.addEventListener("change", handleDateChange);

  okCloseBtn.addEventListener("click", () => {
    okPopup.hidden = true;
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentLocation) return;

    const locationData = LOCATIONS[currentLocation];

    const nameValue = nameInput.value.trim();
    const emailValue = emailInput.value.trim();
    const phoneValue = phoneInput.value.trim();
    const peopleValue = peopleInput.value.replace(/\s+/g, "");
    const dateValue = dateInput.value.trim();
    const timeValue = hourSelect.value.trim();
    const allergyValue = allergyInput.value.trim();

    const nameRegex = /^[a-zA-ZÀ-ÿ\u00f1\u00d1\s]+$/;
    const phoneRegex = /^(?:\+34|0034|34)?[6789]\d{8}$/;

    let isValid = true;

    if (nameValue === "" || !nameRegex.test(nameValue)) {
      showErrorMsg("El nombre no puede estar vacío y debe contener solo letras.");
      isValid = false;
    }

    if (isValid && (phoneValue === "" || !phoneRegex.test(phoneValue))) {
      showErrorMsg("El número de teléfono no puede estar vacío y debe ser válido.");
      isValid = false;
    }

    if (isValid && (peopleValue === "" || isNaN(peopleValue) || peopleValue <= 0)) {
      showErrorMsg("El número de personas debe ser un número válido mayor a 0.");
      isValid = false;
    } else if (isValid && parseInt(peopleValue, 10) > 25) {
      showErrorMsg("El número máximo de personas es 25.");
      isValid = false;
    }

    if (isValid && dateValue === "") {
      showErrorMsg("Debe seleccionar una fecha.");
      isValid = false;
    }

    if (isValid && timeValue === "") {
      showErrorMsg("Debe seleccionar una hora.");
      isValid = false;
    } else if (isValid) {
      const validHours = getValidHours(dateValue);
      if (!validHours.includes(timeValue)) {
        showErrorMsg("A esa hora no estamos abiertos.");
        isValid = false;
      }
    }

    if (!isValid) return;

    const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const code = Array.from(
      { length: 14 },
      () => characters[Math.floor(Math.random() * characters.length)],
    ).join("");
    const restaurant = locationData.subtitle;

    okPopup.hidden = false;
    localStorage.setItem("code", code);
    localStorage.setItem("restaurant", restaurant);

    try {
      const res = await fetch("/api/reservation.json", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: nameValue,
          email: emailValue,
          phone: phoneValue,
          people: peopleValue,
          date: dateValue,
          hour: timeValue,
          restaurant: restaurant,
          allergy: allergyValue,
          code: code,
        }),
      });
      const data = await res.json();
      console.log(data);

      setTimeout(() => {
        nameInput.value = "";
        emailInput.value = "";
        phoneInput.value = "";
        peopleInput.value = "";
        dateInput.value = "";
        resetHourSelect();
        allergyInput.value = "";
      }, 1000);
    } catch (err) {
      console.error(err);
    }
  });

  const params = new URLSearchParams(window.location.search);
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

  playFlagReveal();
})();
