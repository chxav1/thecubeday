// Monta la web para Vercel en dist/ a partir de las carpetas del repo.
// Las direcciones públicas no cambian: todo se sirve desde la raíz (/, /carta, /img/..., /vid/...).
//
//   main/          portada (index.html, boot.js, body.html, styles.css, app.js...)
//   main/ruleta/   la ruleta de la portada (ruleta.js)
//   main/blog/     el blog (/blog)
//   admin/         el panel de Quim (/admin), con Supabase
//   cartas/        la carta (carta.html, carta.js, carta.css, carta-i18n.js) y sus datos (menu.js)
//   reservas/      reservas por pasos (/reservas)
//   domicilio/     pedidos a domicilio (/domicilio)
//   assets/        fotos (img/), vídeos (vid/) y QR imprimibles (qr/) compartidos
//   games/         The Cube Games (/games/...), se copia tal cual con sus carpetas
//
// Si dos carpetas traen un archivo con el mismo nombre, el montaje falla en vez de pisarlo.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const sources = [
  ['main', ['ruleta', 'blog']], // archivos sueltos de main/ (sin subcarpetas que se copian aparte)
  ['main/ruleta', []],
  ['main/blog', []],            // /blog y /blog/<post>
  ['admin', []],                // panel de Quim (/admin)
  ['cartas', ['qr-mesa']],      // qr-mesa es otro proyecto de Vercel (la carta del QR)
  ['reservas', ['index.html']], // reservas.css y reservas.js (/reservas)
  ['domicilio', ['index.html']], // domicilio.css y domicilio.js (/domicilio)
];
const seen = new Map();
for (const [dir, skip] of sources) {
  if (!existsSync(join(root, dir))) continue;
  for (const name of readdirSync(join(root, dir))) {
    if (skip.includes(name) || name.startsWith('.') || name === 'README.md') continue;
    const from = join(root, dir, name);
    if (statSync(from).isDirectory()) continue;
    if (seen.has(name)) throw new Error(`build: "${name}" está en ${seen.get(name)} y en ${dir}`);
    seen.set(name, dir);
    cpSync(from, join(out, name));
  }
}
if (existsSync(join(root, 'reservas', 'index.html'))) {
  cpSync(join(root, 'reservas', 'index.html'), join(out, 'reservas.html'));
  seen.set('reservas.html', 'reservas');
}
if (existsSync(join(root, 'domicilio', 'index.html'))) {
  cpSync(join(root, 'domicilio', 'index.html'), join(out, 'domicilio.html'));
  seen.set('domicilio.html', 'domicilio');
}
// Copia también las rutas bajo /domicilio/ como archivos estáticos reales (compatibilidad total con cleanUrls en Vercel)
mkdirSync(join(out, 'domicilio'), { recursive: true });
for (const page of ['index.html', 'pedir.html', 'checkout.html']) {
  const from = join(root, 'domicilio', page);
  if (existsSync(from)) cpSync(from, join(out, 'domicilio', page));
}
// The Cube Games (beta, aún sin enlazar en la web): se copia entera en /games/ manteniendo sus subcarpetas
if (existsSync(join(root, 'games'))) cpSync(join(root, 'games'), join(out, 'games'), { recursive: true });
for (const dir of ['img', 'vid', 'qr']) {
  const from = join(root, 'assets', dir);
  if (existsSync(from)) cpSync(from, join(out, dir), { recursive: true });
}
for (const must of ['index.html', 'boot.js', 'app.js', 'ruleta.js', 'carta.html', 'menu.js', 'reservas.html', 'domicilio.html', 'pedir.html', 'checkout.html']) {
  if (!existsSync(join(out, must))) throw new Error(`build: falta ${must}`);
}
console.log(`build: dist/ listo (${seen.size} archivos + assets) en ${relative(process.cwd(), out) || '.'}`);
