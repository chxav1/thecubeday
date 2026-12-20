/*
 * The Cube Games · piezas de ajedrez
 * Juego de piezas propio (dibujado a mano en SVG para The Cube): siluetas redondeadas y robustas,
 * contorno oscuro grueso y una banda de sombra abajo para dar volumen.
 *
 * Cada pieza es una lista de formas que se pintan en tres pasadas:
 *   1) las formas con trazo grueso del color del contorno (solo se ve la mitad exterior),
 *   2) las mismas formas rellenas encima (así no quedan líneas internas entre formas),
 *   3) sombra y detalles recortados a la silueta.
 * En el tablero se usan como sprite SVG en línea (<use>), siempre vectoriales; en iconos pequeños y
 * estáticos (capturas, portada) como data URL.
 */

const COLORES = {
  w: { cuerpo: '#f9f9f9', sombra: '#d8d4cf', brillo: '#ffffff', borde: '#3a3836', detalle: '#3a3836' },
  b: { cuerpo: '#565352', sombra: '#3c3a39', brillo: '#6d6a68', borde: '#1f1e1d', detalle: '#1f1e1d' },
};

// Base común: peana ancha y redondeada
const BASE = '<rect x="9.5" y="33.6" width="26" height="6.4" rx="3.2"/>';

const FORMAS = {
  p: {
    formas: [
      '<circle cx="22.5" cy="12.6" r="5.7"/>',
      '<rect x="16.2" y="18.3" width="12.6" height="3.6" rx="1.8"/>',
      '<path d="M18.6 21.4C18.6 26.2 16 30.2 13.2 34H31.8C29 30.2 26.4 26.2 26.4 21.4Z"/>',
      '<rect x="11" y="33.4" width="23" height="6.4" rx="3.2"/>',
    ],
    sombraY: 33.6,
    lineas: ['M17.4 21.7H27.6', 'M12.6 33.9H32.4'],
    brillo: '<ellipse cx="20.6" cy="10.6" rx="1.7" ry="1.2"/>',
  },
  r: {
    formas: [
      '<path d="M11.3 7.8H16.3V10.8H19.9V7.8H25.1V10.8H28.7V7.8H33.7V15.2L31 17.8H14L11.3 15.2Z"/>',
      '<path d="M15 17.6H30L31.1 30.6H13.9Z"/>',
      '<rect x="12" y="29.8" width="21" height="4.4" rx="1.6"/>',
      BASE,
    ],
    sombraY: 33.6,
    lineas: ['M14.2 17.8H30.8', 'M13 30.2H32', 'M12.4 33.9H32.6'],
    brillo: '<rect x="16.4" y="19.4" width="2" height="8.6" rx="1"/>',
  },
  n: {
    formas: [
      '<path d="M31.6 33.8C32.8 26.4 33.2 19.4 29.8 13.8C28.1 11 25.9 9.4 24 8.8L23.3 5.2L20.3 8.3C16.6 9.3 14.1 11.8 12.6 15.4C11.4 18.2 10.3 20.4 9.9 22.4C9.5 24.1 10.6 25.5 12.3 25.4C14.5 25.3 16.3 24.3 18 23.1C19.4 22.2 20.7 22.3 20.9 23.6C20.4 26.6 17.6 29.7 15.2 33.8Z"/>',
      BASE,
    ],
    sombraY: 33.6,
    // banda más oscura en la crin (lomo del caballo)
    extra: (c) => `<path d="M24.6 8.6C29.6 11.4 33.6 18.6 31.8 34" fill="none" stroke="${c.sombra}" stroke-width="4.4"/>`,
    lineas: ['M12.4 33.9H32.6', 'M10.7 24C12 24.1 13.1 23.8 14 23.3'],
    puntos: ['<ellipse cx="18.4" cy="14.4" rx="1.45" ry="1.6"/>', '<circle cx="11.9" cy="21.9" r="0.75"/>'],
    brillo: '<path d="M15.2 15.4C16 13.2 17.4 11.8 19.2 11" fill="none" stroke-width="1.2" stroke-linecap="round"/>',
  },
  b: {
    formas: [
      '<circle cx="22.5" cy="7.6" r="2.7"/>',
      '<path d="M22.5 9.8C16.5 13.5 14.8 18.5 16.2 22.8C17 25 19 26.1 22.5 26.1C26 26.1 28 25 28.8 22.8C30.2 18.5 28.5 13.5 22.5 9.8Z"/>',
      '<rect x="15.8" y="25.2" width="13.4" height="3.6" rx="1.8"/>',
      '<path d="M18.4 28.4C18 30.8 16 32.6 13 34.2H32C29 32.6 27 30.8 26.6 28.4Z"/>',
      '<rect x="10.5" y="33.4" width="24" height="6.4" rx="3.2"/>',
    ],
    sombraY: 33.6,
    lineas: ['M17 25.6H28', 'M17.6 28.6H27.4', 'M12.2 33.9H32.8'],
    corte: 'M25.9 13.9L21.3 19.3',
    brillo: '<path d="M18.6 19.6C18.4 17.6 19 15.8 20.2 14.2" fill="none" stroke-width="1.2" stroke-linecap="round"/>',
  },
  q: {
    formas: [
      '<circle cx="8.9" cy="13.2" r="2.4"/>',
      '<circle cx="15.4" cy="9.6" r="2.4"/>',
      '<circle cx="22.5" cy="7.9" r="2.6"/>',
      '<circle cx="29.6" cy="9.6" r="2.4"/>',
      '<circle cx="36.1" cy="13.2" r="2.4"/>',
      '<path d="M9.4 14.6L13.4 27.6H31.6L35.6 14.6L28.8 21.8L29.5 11.3L24.7 20.4L22.5 10.2L20.3 20.4L15.5 11.3L16.2 21.8Z"/>',
      '<rect x="12.4" y="26.7" width="20.2" height="3.8" rx="1.9"/>',
      '<path d="M13.8 30.2C13.5 31.6 12.6 33 11 34.2H34C32.4 33 31.5 31.6 31.2 30.2Z"/>',
      BASE,
    ],
    sombraY: 33.6,
    lineas: ['M13.6 27.2H31.4', 'M13.8 30.3H31.2', 'M12.4 33.9H32.6'],
    brillo: '<circle cx="21.6" cy="7.1" r="0.9"/>',
  },
  k: {
    formas: [
      '<rect x="21.2" y="2.8" width="2.6" height="9" rx="0.9"/>',
      '<rect x="18.5" y="5.2" width="8" height="2.7" rx="0.9"/>',
      '<ellipse cx="22.5" cy="15.4" rx="3.7" ry="4.1"/>',
      '<path d="M22.5 21.2C18 15.4 10.4 14 9.5 19.7C8.9 23.6 11.9 26.1 13.6 28.2H31.4C33.1 26.1 36.1 23.6 35.5 19.7C34.6 14 27 15.4 22.5 21.2Z"/>',
      '<rect x="12.6" y="27.3" width="19.8" height="3.8" rx="1.9"/>',
      '<path d="M14 30.8C13.6 32 12.6 33.2 11 34.2H34C32.4 33.2 31.4 32 31 30.8Z"/>',
      BASE,
    ],
    sombraY: 33.6,
    lineas: ['M22.5 21.4V27.2', 'M13.8 27.8H31.2', 'M14 30.9H31', 'M12.4 33.9H32.6'],
    brillo: '<path d="M12.2 20.6C12.6 18.8 14 18 15.8 18.4" fill="none" stroke-width="1.2" stroke-linecap="round"/>',
  },
};

/** Dentro de una pieza (sin la etiqueta <svg>); `id` hace único el recorte para poder repetirlo en la página. */
function partesPieza(tipo, color, id) {
  const f = FORMAS[tipo];
  const c = COLORES[color];
  const formas = f.formas.join('');
  const lineas = (f.lineas || []).map((d) => `<path d="${d}"/>`).join('');
  const puntos = (f.puntos || []).join('');
  const corte = f.corte ? `<path d="${f.corte}" fill="none" stroke="${c.detalle}" stroke-width="2" stroke-linecap="round"/>` : '';
  const brillo = f.brillo
    ? `<g fill="${c.brillo}" stroke="${c.brillo}" opacity="${color === 'w' ? 0.9 : 0.55}">${f.brillo}</g>`
    : '';
  return {
    defs: `<clipPath id="${id}">${formas}</clipPath>`,
    cuerpo:
      `<g fill="${c.borde}" stroke="${c.borde}" stroke-width="3.3" stroke-linejoin="round">${formas}</g>` +
      `<g fill="${c.cuerpo}">${formas}</g>` +
      `<g clip-path="url(#${id})">` +
      `<rect x="0" y="${f.sombraY}" width="45" height="12" fill="${c.sombra}"/>` +
      (f.extra ? f.extra(c) : '') +
      brillo +
      `</g>` +
      `<g fill="none" stroke="${c.detalle}" stroke-width="1.15" stroke-linecap="round" opacity=".85">${lineas}</g>` +
      `<g fill="${c.detalle}">${puntos}</g>` +
      corte,
  };
}

function svgPieza(tipo, color) {
  const { defs, cuerpo } = partesPieza(tipo, color, 's');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45"><defs>${defs}</defs>${cuerpo}</svg>`;
}

const CODIGOS = ['w', 'b'].flatMap((c) => Object.keys(FORMAS).map((t) => c + t));

/** Devuelve { wp: 'data:image/svg+xml,...', bk: ... } con las 12 piezas (para iconos pequeños y estáticos). */
export function urlsPiezas() {
  const out = {};
  for (const code of CODIGOS) out[code] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgPieza(code[1], code[0]));
  return out;
}

/**
 * Sprite SVG en línea con las 12 piezas como <symbol id="pz-wk">...
 * El tablero las pinta con <svg><use href="#pz-wk"/></svg>: son vectores que el navegador dibuja
 * a la resolución real de la pantalla (nítidas a cualquier tamaño, zoom y devicePixelRatio),
 * en vez de un mapa de bits reescalado.
 */
export function spritePiezas() {
  let defs = '';
  let simbolos = '';
  for (const code of CODIGOS) {
    const { defs: d, cuerpo } = partesPieza(code[1], code[0], `pzc-${code}`);
    defs += d;
    simbolos += `<symbol id="pz-${code}" viewBox="0 0 45 45">${cuerpo}</symbol>`;
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" focusable="false" ` +
    `style="position:absolute;width:0;height:0;overflow:hidden"><defs>${defs}</defs>${simbolos}</svg>`
  );
}

/** <svg> que usa el símbolo de una pieza. */
export const svgUso = (code, clase = '') =>
  `<svg class="lienzo ${clase}" viewBox="0 0 45 45" aria-hidden="true" focusable="false"><use href="#pz-${code}"/></svg>`;

/**
 * Figuritas para la lista de jugadas, como máscaras (se colorean con currentColor desde CSS):
 * hueca = jugadas de blancas, maciza = jugadas de negras (como en las anotaciones impresas).
 */
export function mascarasFigurinas() {
  const out = {};
  for (const tipo of ['k', 'q', 'r', 'b', 'n', 'p']) {
    const f = FORMAS[tipo];
    const formas = f.formas.join('');
    const lineas = (f.lineas || []).map((d) => `<path d="${d}"/>`).join('');
    const maciza =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 1 41 41"><g fill="#fff" stroke="#fff" stroke-width="2.4" stroke-linejoin="round">${formas}</g></svg>`;
    const hueca =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 1 41 41"><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="45" height="45">` +
      `<g fill="#fff" stroke="#fff" stroke-width="6.4" stroke-linejoin="round">${formas}</g>` +
      `<g fill="#000">${formas}</g>` +
      `<g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round">${lineas}</g>` +
      `</mask></defs><rect width="45" height="45" fill="#fff" mask="url(#m)"/></svg>`;
    const url = (s) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
    out['w' + tipo] = url(hueca);
    out['b' + tipo] = url(maciza);
  }
  return out;
}

export { svgPieza };
