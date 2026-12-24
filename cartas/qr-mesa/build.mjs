// Genera la carta "solo carta" (para el QR de mesa): sin enlaces a la web principal
// ni "Crea tu propia arepa". Vercel la construye desde esta carpeta (proyecto aparte)
// y publica solo dist/: los archivos de la web principal no se suben.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..');                 // cartas/
const assets = join(here, '..', '..', 'assets'); // fotos compartidas
const out = join(here, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

for (const f of ['carta.css', 'carta.js', 'carta-i18n.js', 'menu.js', 'carta-datos.js']) cpSync(join(src, f), join(out, f));
cpSync(join(src, '..', 'main', 'cube-config.js'), join(out, 'cube-config.js')); // la carta sale de la base del panel
cpSync(join(assets, 'img'), join(out, 'img'), { recursive: true });

let html = readFileSync(join(src, 'carta.html'), 'utf8');
const must = (re, to, what) => {
  if (!re.test(html)) throw new Error(`build-carta: no encuentro ${what} en carta.html`);
  html = html.replace(re, to);
};
// el emblema deja de ser un enlace a la web
must(/<a class="back" href="\.\/"[^>]*>([\s\S]*?)<\/a>/, '<span class="back" aria-hidden="true">$1</span>', 'el enlace del emblema');
// fuera el "Volver a la web" del pie
must(/\s*<a href="\.\/" data-t="Volver a la web">[^<]*<\/a>/, '', 'el enlace "Volver a la web"');
// modo solo carta: lo lee carta.js
must(/(<script src="\.\/menu\.js)/, '<script>window.CARTA_SOLO = true;</script>\n  $1', 'el script de menu.js');
if (/href="\.\/"|href="\/"|index\.html/.test(html)) throw new Error('build-carta: queda algún enlace a la web principal');
// rutas absolutas para que cualquier dirección (/loquesea/otra) cargue bien la carta
html = html.replace(/(src|href)="\.\//g, '$1="/').replace(/(src|href)="img\//g, '$1="/img/');
writeFileSync(join(out, 'index.html'), html);
console.log('carta-solo: dist/ listo');
