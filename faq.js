/* Preguntas frecuentes: lista de preguntas con icono + tarjeta con la respuesta.
   Datos en body.html, dentro de .faq-src:
     data-q   = pregunta
     data-ico = icono (símbolo #fq-<ico> del mismo panel)
     data-cta = botón de la respuesta, "atributos|texto" (p. ej. data-open-reserva|Reservar mesa)
   En escritorio la respuesta sale en la tarjeta grande; en móvil se abre debajo de cada pregunta. */
(() => {
  'use strict';
  const root = document.getElementById('faq');
  if (!root) return;

  const items = [...root.querySelectorAll('.faq-src > div')].map((el) => {
    const [attrs, label] = (el.dataset.cta || '').split('|');
    return { q: el.dataset.q, ico: el.dataset.ico, html: el.innerHTML, attrs, label };
  });
  const list = root.querySelector('.faq-list');
  const card = root.querySelector('.faq-card');
  const cardIcon = card.querySelector('.faq-card-ico use');
  const cardQ = card.querySelector('.faq-card-q');
  const cardA = card.querySelector('.faq-card-a');
  const cardCta = card.querySelector('.faq-card-cta');
  const isMobile = () => matchMedia('(max-width: 860px)').matches;

  const ctaHtml = ({ attrs, label }) => {
    if (!attrs) return '';
    const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13.5M13 6.5 18.5 12 13 17.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return attrs.startsWith('href=')
      ? `<a class="faq-cta" ${attrs}>${label}${arrow}</a>`
      : `<button class="faq-cta" type="button" ${attrs}>${label}${arrow}</button>`;
  };

  const rows = items.map((item, index) => {
    const row = document.createElement('div');
    row.className = 'faq-row';
    row.innerHTML =
      `<button class="faq-q" type="button" role="tab" aria-selected="false" aria-controls="faqCard">` +
      `<span class="faq-ico"><svg aria-hidden="true"><use href="#fq-${item.ico}"/></svg></span>` +
      `<span class="faq-q-txt"></span><i class="faq-chev" aria-hidden="true"></i></button>` +
      `<div class="faq-inline"><p>${item.html}</p>${ctaHtml(item)}</div>`;
    row.querySelector('.faq-q-txt').textContent = item.q;
    row.querySelector('.faq-q').addEventListener('click', () => select(index, true));
    list.appendChild(row);
    return row;
  });

  let current = -1;
  function select(index, fromClick) {
    if (fromClick && isMobile() && index === current) {
      rows[index].classList.remove('on');
      rows[index].querySelector('.faq-q').setAttribute('aria-selected', 'false');
      current = -1;
      return;
    }
    rows.forEach((row, i) => {
      row.classList.toggle('on', i === index);
      row.querySelector('.faq-q').setAttribute('aria-selected', String(i === index));
    });
    current = index;
    const item = items[index];
    cardIcon.setAttribute('href', `#fq-${item.ico}`);
    cardQ.textContent = item.q;
    cardA.innerHTML = item.html;
    cardCta.innerHTML = ctaHtml(item);
    card.classList.remove('swap');
    void card.offsetWidth; // reinicia la animación de cambio
    card.classList.add('swap');
  }

  // En escritorio la tarjeta empieza con la primera pregunta; en móvil todo cerrado.
  if (isMobile()) {
    const first = items[0];
    cardQ.textContent = first.q;
  } else {
    select(0, false);
  }
})();
