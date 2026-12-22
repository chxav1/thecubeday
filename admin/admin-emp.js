/*
 * Panel del equipo (/emp) · pantalla de inicio y frases.
 * Solo la carga emp.html. admin.js la arranca con window.PanelEmp(ctx) y usa:
 *   render()      pinta el saludo, la frase del día y marca lo último que se abrió
 *   remember(v)   guarda la última sección elegida ('reservas' | 'codigos')
 *   phrase(k)     una frase del día (k cambia de frase para no repetir la del saludo)
 * Las frases cambian cada día. Quim cuida mucho a su equipo: tono cálido, corto y sincero.
 */
(function () {
  'use strict';

  // Frase de bienvenida (una al día). Tono familiar y motivador.
  const FRASES = [
    'Hoy es una nueva oportunidad para crecer.',
    'Tu actitud transforma tu día. Tu energía transforma el equipo.',
    'No dejes de aprender. No dejes de evolucionar.',
    'Las grandes cosas empiezan por las personas.',
    'Crecer individualmente. Brillar colectivamente.',
    'Cada día cuenta. Cada persona suma.',
    'La energía que aportas también construye.',
    'No compitas con los demás. Supérate a ti mismo.',
    'El éxito se construye juntos.',
    'Sé parte del cambio que quieres crear.',
    'Gracias por formar parte de esta familia.',
    'Un buen equipo hace un gran día.'
  ];
  const KEY = 'emp-ultimo';

  function PanelEmp(ctx) {
    const { root, DTF, cap } = ctx;
    const $ = (s) => root.querySelector(s);

    // número del día (hora local): la frase cambia a medianoche
    const dayNum = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); };
    const phrase = (k = 0) => FRASES[(dayNum() + k * 7) % FRASES.length];

    function render() {
      const now = new Date();
      const h = now.getHours();
      const saludo = h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
      $('#emp-fecha').textContent = cap(DTF.long.format(now));
      $('#h-inicio').textContent = `${saludo}, equipo`;
      $('#emp-frase').textContent = phrase(0);
      const last = localStorage.getItem(KEY);
      root.querySelectorAll('[data-choice]').forEach((a) => a.classList.toggle('is-last', a.dataset.choice === last));
      fillPhrases();
    }
    // cualquier <p data-phrase="k"> del panel lleva la frase k del día
    function fillPhrases() {
      document.querySelectorAll('[data-phrase]').forEach((el) => { el.textContent = phrase(+el.dataset.phrase || 0); });
    }

    function remember(v) {
      if (v === 'reservas' || v === 'codigos') { try { localStorage.setItem(KEY, v); } catch (e) { /* sin memoria */ } }
    }

    fillPhrases();
    return { render, remember, phrase };
  }

  window.PanelEmp = PanelEmp;
})();
