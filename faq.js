/* Preguntas frecuentes en formato chat.
   Las preguntas y respuestas están en body.html, dentro de .faq-src (data-q = pregunta, contenido = respuesta). */
(() => {
  'use strict';
  const root = document.getElementById('faq');
  if (!root) return;

  const answers = [...root.querySelectorAll('.faq-src > div')];
  const chips = root.querySelector('.faq-chips');
  const log = root.querySelector('.faq-log');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let busy = false;

  const scrollToEnd = () => log.scrollTo({ top: log.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' });

  const addMessage = (who) => {
    const msg = document.createElement('div');
    msg.className = `faq-msg ${who}`;
    log.appendChild(msg);
    scrollToEnd();
    return msg;
  };

  const ask = (index, chip) => {
    if (busy || chip.classList.contains('done')) return;
    busy = true;
    chip.classList.add('done');
    chip.setAttribute('aria-pressed', 'true');

    const question = addMessage('me');
    question.innerHTML = '<p></p>';
    question.firstChild.textContent = answers[index].dataset.q;

    const reply = addMessage('them typing');
    reply.innerHTML = '<span class="faq-dots" aria-label="Escribiendo"><i></i><i></i><i></i></span>';

    const delay = reduceMotion ? 0 : 600 + Math.min(900, answers[index].textContent.length * 5);
    setTimeout(() => {
      reply.classList.remove('typing');
      reply.innerHTML = `<p>${answers[index].innerHTML}</p>`;
      scrollToEnd();
      busy = false;
    }, delay);
  };

  answers.forEach((answer, index) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'faq-chip';
    chip.textContent = answer.dataset.q;
    chip.setAttribute('aria-pressed', 'false');
    chip.addEventListener('click', () => ask(index, chip));
    chips.appendChild(chip);
  });

  // La primera vez que se ve la sección, respondemos la primera pregunta para que se entienda cómo funciona.
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    setTimeout(() => chips.firstChild && ask(0, chips.firstChild), 450);
  }, { threshold: 0.45 });
  observer.observe(root);
})();
