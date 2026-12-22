// Servidor local de desarrollo (sin build): sirve las carpetas fuente tal cual
// (igual que las junta scripts/build.mjs en producción) y recarga la página al guardar.
//
// URLs públicas -> archivo fuente:
//   /                        -> main/index.html   (boot.js pide ./body.html, ./styles.css, ./menu.js...)
//   /carta                   -> cartas/carta.html
//   /blog, /blog/<slug>      -> main/blog/blog.html
//   /admin                   -> admin/admin.html
//   /reservas                -> reservas/index.html
//   /domicilio               -> domicilio/index.html
//   /img, /vid, /qr          -> assets/...
//   /<archivo>               -> se busca por nombre en main, cartas, main/blog, main/ruleta, admin, reservas, domicilio
//
// Las respuestas se sirven en crudo (sin que Vite transforme CSS/JS), porque el sitio
// es HTML/CSS/JS clásico y boot.js hace fetch() de los archivos y los inyecta tal cual.
// Solo se añade /@vite/client al HTML para la recarga automática.
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

const routes = {
  '': 'main/index.html',
  'index.html': 'main/index.html',
  'carta': 'cartas/carta.html',
  'blog': 'main/blog/blog.html',
  'admin': 'admin/admin.html',
  'reservas': 'reservas/index.html',
  'domicilio': 'domicilio/index.html',
  'domicilio/index.html': 'domicilio/index.html',
  'domicilio/pedir.html': 'domicilio/pedir.html',
  'domicilio/checkout.html': 'domicilio/checkout.html',
  'checkout': 'domicilio/checkout.html',
  'ruleta': 'main/index.html',
};

// Carpetas donde buscar un archivo pedido por su nombre público.
const folders = ['main', 'cartas', 'main/blog', 'main/ruleta', 'admin', 'reservas', 'domicilio'];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
};

function isFile(rel) {
  try {
    return statSync(join(root, rel)).isFile();
  } catch {
    return false;
  }
}

function resolve(urlPath) {
  let p;
  try {
    p = decodeURIComponent(urlPath).replace(/^\/+/, '');
  } catch {
    return null;
  }
  if (p.includes('..') || p.includes('\0')) return null;
  if (p) p = normalize(p).split(sep).join('/');

  if (Object.prototype.hasOwnProperty.call(routes, p)) return routes[p];

  // /img/..., /vid/..., /qr/... -> assets/...
  if (/^(img|vid|qr)\//.test(p) && isFile(`assets/${p}`)) return `assets/${p}`;

  // /blog/<slug> -> main/blog/blog.html (igual que el rewrite de vercel.json)
  if (p.startsWith('blog/') && !extname(p)) return 'main/blog/blog.html';

  // Archivo suelto pedido en la raíz pública (menu.js, styles.css, app.js, ...)
  for (const dir of folders) {
    const rel = `${dir}/${p}`;
    if (isFile(rel)) return rel;
  }

  // HTML sin extensión (p. ej. /carta.html) y rutas con barra final (/carta/)
  if (!extname(p) || p.endsWith('/')) {
    const clean = p.replace(/\/+$/, '');
    if (Object.prototype.hasOwnProperty.call(routes, clean)) return routes[clean];
    if (clean) {
      for (const dir of folders) {
        if (isFile(`${dir}/${clean}.html`)) return `${dir}/${clean}.html`;
      }
    }
  }

  return null;
}

// Añade el cliente de Vite (recarga automática) al HTML servido en navegación.
const CLIENT = '<script type="module" src="/@vite/client"></script>';

function withViteClient(html) {
  if (html.includes(CLIENT)) return html;
  const i = html.lastIndexOf('</body>');
  if (i === -1) return html + CLIENT;
  return html.slice(0, i) + CLIENT + '\n' + html.slice(i);
}

function send(res, status, headers, body) {
  res.writeHead(status, headers);
  res.end(body);
}

function serveRaw(req, res, target) {
  const abs = join(root, target);
  let stats;
  try {
    stats = statSync(abs);
  } catch {
    return false;
  }
  if (!stats.isFile()) return false;

  const type = MIME[extname(abs).toLowerCase()] || 'application/octet-stream';
  const isNav = target.endsWith('.html') && String(req.headers.accept || '').includes('text/html');
  const size = stats.size;

  // Navegación a una página: HTML crudo + cliente de Vite para recargar al guardar.
  if (isNav) {
    let body = readFileSync(abs, 'utf8');
    body = withViteClient(body);
    send(res, 200, {
      'Content-Type': type,
      'Content-Length': Buffer.byteLength(body),
      'Cache-Control': 'no-store',
    }, req.method === 'HEAD' ? undefined : body);
    return true;
  }

  const headers = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  };

  // Soporte de Range (vídeos que se reproducen o saltan de tiempo).
  const range = req.headers.range;
  let start = 0;
  let end = size - 1;
  let status = 200;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
    if (m) {
      if (m[1] === '' && m[2] !== '') {
        start = Math.max(0, size - Number(m[2]));
      } else {
        start = Number(m[1] || 0);
        if (m[2] !== '') end = Math.min(Number(m[2]), size - 1);
      }
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= size) {
        send(res, 416, { 'Content-Range': `bytes */${size}` });
        return true;
      }
      status = 206;
      headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
    }
  }
  headers['Content-Length'] = size === 0 ? 0 : end - start + 1;

  res.writeHead(status, headers);
  if (req.method === 'HEAD' || size === 0) {
    res.end();
    return true;
  }
  const stream = createReadStream(abs, { start, end });
  stream.on('error', () => res.destroy());
  stream.pipe(res);
  return true;
}

const cubeDev = {
  name: 'cube-dev-source-routing',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
      let url;
      try {
        url = new URL(req.url, 'http://localhost');
      } catch {
        return next();
      }
      // No tocar los recursos internos de Vite (cliente HMR, módulos virtuales...).
      if (url.pathname.startsWith('/@') || url.pathname.startsWith('/__vite')) return next();

      const target = resolve(url.pathname);
      if (!target) return next();
      if (serveRaw(req, res, target)) return;
      next();
    });

    // Recarga completa al guardar cualquier archivo del proyecto (aunque Vite no lo
    // tenga en su grafo de módulos, porque lo servimos en crudo).
    let last = 0;
    const reload = (file) => {
      const rel = String(file).replace(/\\/g, '/');
      if (/\/(node_modules|dist|\.git)\//.test(rel)) return;
      const now = Date.now();
      if (now - last < 80) return;
      last = now;
      server.ws.send({ type: 'full-reload' });
    };
    server.watcher.on('change', reload);
    server.watcher.on('add', reload);
    server.watcher.on('unlink', reload);
  },
};

export default {
  appType: 'custom',
  root,
  publicDir: false,
  plugins: [cubeDev],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
    watch: {
      ignored: ['**/dist/**', '**/.git/**', '**/node_modules/**'],
    },
  },
};
