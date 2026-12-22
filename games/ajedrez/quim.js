/*
 * The Cube Games · Quim, el rival
 * -------------------------------
 * - SpriteQuim: Quim en pixel art animado (atlas de SpriteKiln en sprites/quim.png + quim.json; la fuente
 *   YAML está en sprites/fuente/). Una animación por cara: idle (neutral), pensando, guino, sorprendido,
 *   riendo, comiendo, celebra, molesto. Se dibuja en <canvas> con escalado entero: nunca borroso.
 * - avatarQuim(): retrato SVG de reserva (si el atlas no carga), con 6 caras por data-cara.
 * - avatarJugador, banderaVenezuela: dibujos pequeños de la interfaz.
 * Las frases están en comentarios.js.
 */

export const CARAS = ['neutral', 'pensando', 'guino', 'sorprendido', 'riendo', 'comiendo', 'celebra', 'molesto'];

const PIEL = '#f2c29b';
const PIEL_SOMBRA = '#dfa47c';
const PELO = '#2b1c15';
const GORRO = '#d3bb85';
const GORRO_SOMBRA = '#b99f66';
const GORRO_RAYA = '#a38a55';
const LINEA = '#3a2419';
const BOCA = '#6b2a1e';

// grupos que solo se ven con ciertas caras
const xp = (caras, contenido) => `<g class="xp ${caras.split(' ').map((c) => 'xp-' + c).join(' ')}">${contenido}</g>`;

function ojoAbierto(cx, cy, { rx = 4.3, ry = 3.5, iris = 2.45, dx = 0, dy = 0 } = {}) {
  return (
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff"/>` +
    `<circle cx="${cx + dx}" cy="${cy + dy}" r="${iris}" fill="#3b2417"/>` +
    `<circle cx="${cx + dx + 0.9}" cy="${cy + dy - 0.9}" r="0.85" fill="#fff"/>` +
    `<path d="M${cx - rx - 0.4} ${cy - 0.6}Q${cx} ${cy - ry - 2.2} ${cx + rx + 0.4} ${cy - 0.6}" fill="none" stroke="${LINEA}" stroke-width="1.5" stroke-linecap="round"/>`
  );
}
// ojo cerrado: feliz (curva hacia arriba) o guiño
const ojoFeliz = (cx, cy) => `<path d="M${cx - 4.4} ${cy + 1.2}Q${cx} ${cy - 3.6} ${cx + 4.4} ${cy + 1.2}" fill="none" stroke="${LINEA}" stroke-width="1.8" stroke-linecap="round"/>`;
const ojoGuino = (cx, cy) => `<path d="M${cx - 4.4} ${cy - 0.4}Q${cx} ${cy + 2.8} ${cx + 4.4} ${cy - 0.4}" fill="none" stroke="${LINEA}" stroke-width="1.8" stroke-linecap="round"/><path d="M${cx + 4.2} ${cy - 0.6}l1.6 -1.2" stroke="${LINEA}" stroke-width="1.3" stroke-linecap="round"/>`;
const ceja = (d) => `<path d="${d}" fill="none" stroke="${PELO}" stroke-width="2.4" stroke-linecap="round"/>`;

const AREPA =
  // manos + arepa rellena delante de la boca (como en su foto)
  `<g>` +
  `<path d="M34 104c-1-10 2-18 8-21l7 3c-4 5-5 11-4 18z" fill="${PIEL}"/>` +
  `<path d="M86 104c1-10-2-18-8-21l-7 3c4 5 5 11 4 18z" fill="${PIEL}"/>` +
  `<path d="M42.5 81.5v6c0 5 7.8 8.2 17.5 8.2s17.5-3.2 17.5-8.2v-6z" fill="#dc9a26"/>` +
  `<path d="M43.5 84.6c3 3.2 30 3.2 33 0" fill="none" stroke="#fff3cf" stroke-width="2.2" stroke-linecap="round"/>` +
  `<path d="M45 85.4c5 2 25 2 30 0" fill="none" stroke="#6aa84f" stroke-width="1.3" stroke-linecap="round" opacity=".9"/>` +
  `<ellipse cx="60" cy="81.5" rx="17.5" ry="7.6" fill="#f6c443"/>` +
  `<ellipse cx="57" cy="80.4" rx="10" ry="3.6" fill="#fbd86a" opacity=".7"/>` +
  `<g fill="#c4801f" opacity=".7"><ellipse cx="51.5" cy="80" rx="2.4" ry=".95"/><ellipse cx="64" cy="78.2" rx="1.9" ry=".75"/><ellipse cx="69.4" cy="82.6" rx="2.2" ry=".85"/><ellipse cx="57.6" cy="84" rx="1.5" ry=".6"/></g>` +
  `<g fill="${PIEL}" stroke="${PIEL_SOMBRA}" stroke-width=".9">` +
  `<rect x="39.4" y="77.6" width="7" height="4.2" rx="2.1"/><rect x="38.6" y="81.4" width="7.4" height="4.2" rx="2.1"/><rect x="39" y="85.2" width="7" height="4.2" rx="2.1"/><rect x="40.4" y="89" width="6.2" height="4" rx="2"/>` +
  `<rect x="73.6" y="77.6" width="7" height="4.2" rx="2.1"/><rect x="74" y="81.4" width="7.4" height="4.2" rx="2.1"/><rect x="74" y="85.2" width="7" height="4.2" rx="2.1"/><rect x="73.4" y="89" width="6.2" height="4" rx="2"/>` +
  `</g>` +
  `</g>`;

/**
 * Devuelve el SVG del avatar. `uid` hace únicos los ids (puede haber varios en la página).
 * Se usa dentro de un contenedor con class="quim" y data-cara="...".
 */
export function avatarQuim(uid = 'q') {
  const g = `qf-${uid}`;
  return (
    `<svg class="lienzo quim-svg" viewBox="0 0 120 120" aria-hidden="true" focusable="false">` +
    `<defs>` +
    `<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f6fe0"/><stop offset="1" stop-color="#1b43b7"/></linearGradient>` +
    `</defs>` +
    // fondo azul The Cube Day con un halo
    `<rect width="120" height="120" fill="url(#${g})"/>` +
    `<circle cx="60" cy="56" r="46" fill="#fff" opacity=".07"/>` +
    `<circle cx="60" cy="56" r="32" fill="#fff" opacity=".06"/>` +
    `<g transform="translate(60 66) scale(1.16) translate(-60 -60)">` +
    // camiseta negra y cuello
    `<path d="M4 124c2-18 17-28 36-31l20 6 20-6c19 3 34 13 36 31z" fill="#18181b"/>` +
    `<path d="M50 82h20v12c-3 5-17 5-20 0z" fill="${PIEL_SOMBRA}"/>` +
    `<path d="M44 94c5 7 27 7 32 0" fill="none" stroke="#2c2c31" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M22 109c4-3 9-4 13-4M98 109c-4-3-9-4-13-4" fill="none" stroke="#2c2c31" stroke-width="1.6" stroke-linecap="round"/>` +
    // orejas y pendiente
    `<ellipse cx="36.4" cy="64" rx="4.6" ry="7" fill="${PIEL}"/>` +
    `<ellipse cx="83.6" cy="64" rx="4.6" ry="7" fill="${PIEL}"/>` +
    `<path d="M37 60.5c-1.6 1-1.8 4.6 0 6" fill="none" stroke="${PIEL_SOMBRA}" stroke-width="1.3" stroke-linecap="round"/>` +
    `<path d="M83 60.5c1.6 1 1.8 4.6 0 6" fill="none" stroke="${PIEL_SOMBRA}" stroke-width="1.3" stroke-linecap="round"/>` +
    `<circle cx="35.4" cy="71.4" r="1.8" fill="none" stroke="#ecebe7" stroke-width="1.2"/>` +
    // cara
    `<path d="M60 35c14.5 0 23.5 10 23.5 25.5C83.5 78 73 91 60 91S36.5 78 36.5 60.5C36.5 45 45.5 35 60 35z" fill="${PIEL}"/>` +
    `<path d="M40.5 73c3 10 10 16.6 19.5 17.6-8.6 1.2-17.8-4.2-21-15.6z" fill="${PIEL_SOMBRA}" opacity=".5"/>` +
    // pelo oscuro ondulado asomando bajo el gorro
    `<path d="M35 48C32.2 54 32.6 61 35.2 66c1.2-1.8 3-1.6 3.8-3.8-1.4-2.4-.4-4.8 1.4-6-1-2.4.2-4.6 2-5.6-.6-1.6 0-2.4.8-2.8z" fill="${PELO}"/>` +
    `<path d="M85 48c2.8 6 2.4 13-.2 18-1.2-1.8-3-1.6-3.8-3.8 1.4-2.4.4-4.8-1.4-6 1-2.4-.2-4.6-2-5.6.6-1.6 0-2.4-.8-2.8z" fill="${PELO}"/>` +
    `<path d="M40 50.5c3 4.4 5.6 1.8 8.2 4.2 2.4-2.6 5 .2 7.6-1.8 2.4 2.4 5.2-.2 7.6 1.8 2.4-2.2 5 .4 7.6-1.6 2.4 2 5 .6 7-2.6V49H40z" fill="${PELO}"/>` +
    // gorro de pescador de pana: copa redondeada + ala caída
    `<path d="M38.8 41C37.6 28.5 46.4 19 60 19s22.4 9.5 21.2 22z" fill="${GORRO}"/>` +
    `<path d="M69.4 20.8c7 3.2 11.8 10.2 11.8 20.2h-5.6c.2-8.6-1.8-15-6.2-20.2z" fill="${GORRO_SOMBRA}" opacity=".65"/>` +
    `<g fill="none" stroke="${GORRO_RAYA}" stroke-width=".85" stroke-linecap="round" opacity=".7">` +
    `<path d="M44.6 39c-.4-6 1-11.4 4.4-15.4M50.4 39.4c-.2-6.8.8-12.6 3.4-17.2M56.2 39.6c0-7 .6-13 2.2-17.8M62 39.6c.2-7-.2-13-1.6-17.8M67.8 39.4c.4-6.8-.4-12.6-3-17.2M73.6 39c.6-6-.4-11.4-3.6-15.4M78.4 38.4c.4-4.8-.4-9-2.4-12.2"/>` +
    `</g>` +
    `<path d="M39.6 36.6c7.6-2.2 33.2-2.2 40.8 0" fill="none" stroke="${GORRO_SOMBRA}" stroke-width="2.4"/>` +
    `<path d="M39.8 38.4c6.6-2.2 33.8-2.2 40.4 0 5.6 2.8 9.8 6.8 12.4 11.6-7.8 3-19.6 4.2-32.6 4.2s-24.8-1.2-32.6-4.2c2.6-4.8 6.8-8.8 12.4-11.6z" fill="${GORRO}"/>` +
    `<path d="M27.4 50c7.8 3 19.6 4.2 32.6 4.2s24.8-1.2 32.6-4.2c-.8 2.8-13.6 6.2-32.6 6.2S28.2 52.8 27.4 50z" fill="${GORRO_SOMBRA}"/>` +
    `<g fill="none" stroke="${GORRO_RAYA}" stroke-width=".85" stroke-linecap="round" opacity=".7">` +
    `<path d="M34.6 43.4l-2.8 6M39.6 40.6l-2 9.8M45.2 39.2l-1.2 12.4M51.2 38.4l-.6 14.4M57.4 38l-.2 15.8M63.6 38l.2 15.8M69.4 38.4l.6 14.4M75.2 39.2l1.2 12.4M80.6 40.6l2 9.8M85.4 43.4l2.8 6"/>` +
    `</g>` +
    // rasgos (un poco más abajo que el ala)
    `<g transform="translate(0 2.6)">` +
    `<path d="M60.5 60.5c-.8 3.6-2.6 6-2 7.6.6 1.2 2.6 1.4 4 .6" fill="none" stroke="${PIEL_SOMBRA}" stroke-width="1.7" stroke-linecap="round"/>` +
    // mejillas (risa, guiño, comiendo)
    xp('riendo guino comiendo', `<ellipse cx="45" cy="70" rx="4.2" ry="2.6" fill="#f08f80" opacity=".45"/><ellipse cx="75" cy="70" rx="4.2" ry="2.6" fill="#f08f80" opacity=".45"/>`) +
    // ---- cejas
    xp('neutral', ceja('M44.5 54.4q5-2.6 10 0') + ceja('M65.5 54.4q5-2.6 10 0')) +
    xp('pensando', ceja('M44.5 52.6q5-3.6 10-.6') + ceja('M65.5 55q5-1 10 .4')) +
    xp('guino comiendo', ceja('M44.5 56q5-1.4 10 .6') + ceja('M65.5 53q5-3.4 10-.2')) +
    xp('sorprendido', ceja('M44.5 52.2q5-4 10-.6') + ceja('M65.5 51.6q5-3.6 10 .6')) +
    xp('riendo', ceja('M44.5 53.4q5-3.4 10-.4') + ceja('M65.5 53q5-3 10 .4')) +
    // ---- ojos (los abiertos parpadean)
    xp('neutral', `<g class="parpadeo">${ojoAbierto(50, 61)}${ojoAbierto(70, 61)}</g>`) +
    xp('pensando', `<g class="parpadeo">${ojoAbierto(50, 61, { dx: 1.2, dy: -1.3 })}${ojoAbierto(70, 61, { dx: 1.2, dy: -1.3 })}</g>`) +
    xp('guino comiendo', ojoGuino(50, 61) + `<g class="parpadeo">${ojoAbierto(70, 61, { ry: 2.9, dy: 0.2 })}</g>`) +
    xp('sorprendido', `<g class="parpadeo">${ojoAbierto(50, 60.6, { rx: 4.8, ry: 4.6, iris: 2.1 })}${ojoAbierto(70, 60.6, { rx: 4.8, ry: 4.6, iris: 2.1 })}</g>`) +
    xp('riendo', ojoFeliz(50, 61.4) + ojoFeliz(70, 61.4)) +
    // ---- bigote fino (en todas)
    `<path d="M52.4 73.6C55 71.4 58 71.6 60 72.5c2-.9 5-1.1 7.6 1.1-2.6-.6-5.2-.4-7.6.4-2.4-.8-5-1-7.6-.4z" fill="${PELO}"/>` +
    // ---- bocas
    xp('neutral', `<path d="M54.4 77.6q5.6 3.4 11.2 0" fill="none" stroke="${BOCA}" stroke-width="1.8" stroke-linecap="round"/>`) +
    xp('pensando', `<path d="M56 78.4q3.6-.8 8 .6" fill="none" stroke="${BOCA}" stroke-width="1.8" stroke-linecap="round"/>`) +
    xp('guino', `<path d="M54 77q7 4.6 13.2-1.4" fill="none" stroke="${BOCA}" stroke-width="1.9" stroke-linecap="round"/>`) +
    xp('sorprendido', `<ellipse cx="60" cy="79" rx="3" ry="3.8" fill="${BOCA}"/><ellipse cx="60" cy="80.8" rx="1.8" ry="1.3" fill="#d9574f"/>`) +
    xp('riendo', `<path d="M52.4 76q7.6 1.2 15.2 0-1.6 9.6-7.6 9.6t-7.6-9.6z" fill="${BOCA}"/><path d="M53.4 76.4q6.6.9 13.2 0l-.5 2.2q-6.1 1-12.2 0z" fill="#fff"/><ellipse cx="60" cy="83" rx="3.4" ry="1.7" fill="#d9574f"/>`) +
    xp('comiendo', AREPA) +
    `</g>` +
    `</g>` +
    `</svg>`
  );
}

/** Avatar genérico del jugador (silueta gris, como el de un perfil sin foto). */
export const avatarJugador =
  `<svg class="lienzo" viewBox="0 0 120 120" aria-hidden="true" focusable="false">` +
  `<rect width="120" height="120" fill="#e4e2df"/>` +
  `<circle cx="60" cy="47" r="21" fill="#8a8784"/>` +
  `<path d="M18 120c3-26 20-38 42-38s39 12 42 38z" fill="#8a8784"/>` +
  `</svg>`;

/** Bandera de Venezuela, pequeña (al lado del nombre, como el país en un perfil). */
export const banderaVenezuela =
  `<svg class="lienzo" viewBox="0 0 30 20" aria-hidden="true" focusable="false"><rect width="30" height="20" fill="#cf142b"/><rect width="30" height="13.34" fill="#00247d"/><rect width="30" height="6.67" fill="#ffcc00"/>` +
  `<g fill="#fff">${[...Array(8)].map((_, i) => {
    const a = Math.PI * (0.18 + (i * 0.64) / 7);
    return `<circle cx="${(15 - Math.cos(a) * 4.2).toFixed(2)}" cy="${(12 - Math.sin(a) * 3.2).toFixed(2)}" r=".55"/>`;
  }).join('')}</g></svg>`;

// ------------------------------------------------------------------ sprite animado (SpriteKiln)
const SPRITE_URL = '/games/ajedrez/sprites/quim.png';
const DATOS_URL = '/games/ajedrez/sprites/quim.json';
const FRAME = 128;
// cara (estado del juego) -> animación del atlas
const CLIP = { neutral: 'idle', pensando: 'pensando', guino: 'guino', sorprendido: 'sorprendido', riendo: 'riendo',
  comiendo: 'comiendo', celebra: 'celebra', molesto: 'molesto' };
// si el atlas no carga, el SVG de reserva solo tiene 6 caras
const CARA_SVG = { celebra: 'riendo', molesto: 'pensando' };

let carga = null;
function cargarAtlas() {
  if (!carga) {
    carga = (async () => {
      const [datos, img] = await Promise.all([
        fetch(DATOS_URL).then((r) => { if (!r.ok) throw new Error('json ' + r.status); return r.json(); }),
        new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('png')); i.src = SPRITE_URL; }),
      ]);
      const lista = Object.values(datos.frames);
      const clips = {};
      for (const tag of datos.meta.frameTags) {
        const nombre = tag.name.replace(/_s$/, '');
        clips[nombre] = lista.slice(tag.from, tag.to + 1).map((f) => ({ x: f.frame.x, y: f.frame.y, ms: f.duration || 150 }));
      }
      return { img, clips };
    })();
  }
  return carga;
}

const reducido = matchMedia('(prefers-reduced-motion: reduce)');
const instancias = new Set();

/**
 * Quim animado en un <canvas>: pixel art con escalado entero en píxeles del dispositivo (siempre nítido).
 * El contenedor da el tamaño deseado en CSS con la variable --quim (px); se elige el múltiplo entero de
 * 128 px físicos más cercano. Si el atlas no carga, se pone el avatar SVG.
 */
export class SpriteQuim {
  constructor(host, uid) {
    this.host = host;
    this.uid = uid;
    this.cara = host.dataset.cara || 'neutral';
    this.clip = null;
    this.i = 0;
    this.t = null;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'quim-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d');
    host.classList.add('quim-sprite');
    host.append(this.canvas);
    this.medir();
    instancias.add(this);
    cargarAtlas().then((a) => { this.atlas = a; this.poner(this.cara, true); }, () => this.reserva());
  }
  medir() {
    const dpr = window.devicePixelRatio || 1;
    const quiero = parseFloat(getComputedStyle(this.host).getPropertyValue('--quim')) || 128;
    const n = Math.max(1, Math.round((quiero * dpr) / FRAME));
    this.n = n;
    this.canvas.width = this.canvas.height = FRAME * n;
    const css = (FRAME * n) / dpr;
    this.canvas.style.width = this.canvas.style.height = css + 'px';
    this.host.style.setProperty('--quim-real', css + 'px');
    if (this.host.parentElement) this.host.parentElement.style.setProperty('--quim-real', css + 'px'); // el bloque que lo contiene reserva su alto
    this.ctx.imageSmoothingEnabled = false;
    if (this.atlas) this.dibujar();
  }
  reserva() {
    this.canvas.remove();
    this.host.classList.remove('quim-sprite');
    this.host.classList.add('quim');
    this.host.insertAdjacentHTML('beforeend', avatarQuim(this.uid));
    this.host.dataset.cara = CARA_SVG[this.cara] || this.cara;
    this.fallo = true;
  }
  /** Cambia de cara/animación (reinicia el clip si cambia). */
  poner(cara, forzar = false) {
    if (!CLIP[cara]) cara = 'neutral';
    const cambia = cara !== this.cara;
    this.cara = cara;
    this.host.dataset.cara = this.fallo ? CARA_SVG[cara] || cara : cara;
    if (this.fallo || !this.atlas) return;
    if (!cambia && !forzar) return;
    this.clip = this.atlas.clips[CLIP[cara]] || this.atlas.clips.idle;
    this.i = 0;
    clearTimeout(this.t);
    this.dibujar();
    this.programar();
  }
  dibujar() {
    if (!this.clip) return;
    const f = this.clip[this.i];
    const s = FRAME * this.n;
    this.ctx.clearRect(0, 0, s, s);
    this.ctx.drawImage(this.atlas.img, f.x, f.y, FRAME, FRAME, 0, 0, s, s);
  }
  programar() {
    clearTimeout(this.t);
    if (reducido.matches || this.clip.length < 2) return;
    this.t = setTimeout(() => {
      if (document.hidden) { this.programar(); return; }
      this.i = (this.i + 1) % this.clip.length;
      this.dibujar();
      this.programar();
    }, this.clip[this.i].ms);
  }
}
addEventListener('resize', () => { for (const q of instancias) q.medir(); });
