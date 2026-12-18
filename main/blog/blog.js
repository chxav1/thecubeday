/*
 * Blog de The Cube del Alma.
 *   /blog          lista de posts (el destacado, grande arriba)
 *   /blog/<slug>   un post
 * Los posts los escribe Quim en el panel (/admin) y se leen de Supabase (tabla posts, solo los publicados).
 */
(() => {
  'use strict';
  const C = window.CUBE_CONFIG || {};
  const app = document.getElementById('app');
  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => (/^(https?:\/\/|\/|#)/.test(String(u || '')) ? String(u) : '');
  const fecha = (d) => (d ? new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

  // Texto del post, con el mismo formato que la vista previa del panel (admin/admin-blog.js, toHtml):
  // línea en blanco = párrafo · salto de línea = <br> · **negrita** · [texto](https://… | /ruta | #ancla) · URLs sueltas = enlace
  function inline(t) {
    let h = esc(t);
    h = h.replace(/\[([^\]\n]+)\]\(((?:https?:\/\/|\/|#)[^\s)]*)\)/g, (m, x, u) => `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${x}</a>`);
    h = h.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    h = h.replace(/\*\*([^*\n][^*]*?)\*\*/g, '<strong>$1</strong>');
    return h;
  }
  function cuerpo(txt) {
    return String(txt || '').replace(/\r\n?/g, '\n').trim().split(/\n\s*\n/)
      .map((par) => par.trim()).filter(Boolean)
      .map((par) => `<p>${par.split('\n').map(inline).join('<br>')}</p>`).join('');
  }

  function api(q) {
    if (!C.supabaseUrl || !C.supabaseKey) return Promise.reject(new Error('sin-config'));
    return fetch(`${C.supabaseUrl}/rest/v1/${q}`, {
      headers: { apikey: C.supabaseKey, Authorization: `Bearer ${C.supabaseKey}` },
      cache: 'no-store',
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
  }

  const vacio = (titulo, texto) => `
    <section class="b-empty">
      <img src="/img/logo-alma-emblema.webp" alt="">
      <h1>${titulo}</h1>
      <p>${texto}</p>
      <a class="b-btn" href="/">Volver a la web</a>
    </section>`;

  const tag = (p) => (p.etiqueta ? `<span class="b-tag">${esc(p.etiqueta)}</span>` : '');
  const img = (src, alt, cls = '') => (src ? `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">` : `<span class="${cls} b-noimg" aria-hidden="true"></span>`);

  function lista(posts) {
    document.title = 'Novedades · The Cube del Alma';
    if (!posts.length) {
      app.innerHTML = vacio('Pronto, novedades', 'Aquí contaremos los platos nuevos, eventos y sorpresas de The Cube. Vuelve en unos días.');
      return;
    }
    const [top, ...rest] = posts;
    app.innerHTML = `
      <section class="b-hero">
        <p class="b-kicker">Novedades</p>
        <h1>Lo último de The Cube</h1>
        <p class="b-sub">Platos nuevos, eventos y sorpresas en nuestros tres locales de Tarragona.</p>
      </section>
      <a class="b-feat rv" href="/blog/${esc(top.slug)}">
        <div class="b-feat-img">${img(top.portada, top.titulo)}</div>
        <div class="b-feat-txt">
          <div class="b-meta">${tag(top)}<time>${fecha(top.publicado_at)}</time></div>
          <h2>${esc(top.titulo)}</h2>
          ${top.resumen ? `<p>${esc(top.resumen)}</p>` : ''}
          <span class="b-more">Leer más</span>
        </div>
      </a>
      ${rest.length ? `<section class="b-grid">${rest.map((p, i) => `
        <a class="b-card rv" style="--d:${i * 70}ms" href="/blog/${esc(p.slug)}">
          <div class="b-card-img">${img(p.portada, p.titulo)}</div>
          <div class="b-card-txt">
            <div class="b-meta">${tag(p)}<time>${fecha(p.publicado_at)}</time></div>
            <h3>${esc(p.titulo)}</h3>
            ${p.resumen ? `<p>${esc(p.resumen)}</p>` : ''}
          </div>
        </a>`).join('')}</section>` : ''}`;
    revelar();
  }

  function post(p, otros) {
    document.title = `${p.titulo} · The Cube del Alma`;
    const fotos = Array.isArray(p.fotos) ? p.fotos.filter((u) => safeUrl(u)) : [];
    const boton = p.boton_texto && safeUrl(p.boton_url)
      ? `<a class="b-btn" href="${esc(p.boton_url)}"${/^https?:/.test(p.boton_url) ? ' target="_blank" rel="noopener"' : ''}>${esc(p.boton_texto)}</a>` : '';
    app.innerHTML = `
      <article class="b-post">
        <a class="b-back" href="/blog">Todas las novedades</a>
        <header class="b-post-h">
          <div class="b-meta">${tag(p)}<time>${fecha(p.publicado_at)}</time></div>
          <h1>${esc(p.titulo)}</h1>
          ${p.resumen ? `<p class="b-lead">${esc(p.resumen)}</p>` : ''}
        </header>
        ${p.portada ? `<figure class="b-cover">${img(p.portada, p.titulo)}</figure>` : ''}
        <div class="b-body">${cuerpo(p.cuerpo)}</div>
        ${fotos.length ? `<div class="b-gallery">${fotos.map((u) => `<button class="b-ph" data-src="${esc(u)}" aria-label="Ver foto en grande">${img(u, '')}</button>`).join('')}</div>` : ''}
        ${boton ? `<div class="b-actions">${boton}</div>` : ''}
        <div class="b-share">
          <button class="b-share-btn" id="share">Compartir</button>
        </div>
      </article>
      ${otros.length ? `<section class="b-more-posts"><h2>Más novedades</h2><div class="b-grid">${otros.slice(0, 3).map((o) => `
        <a class="b-card" href="/blog/${esc(o.slug)}">
          <div class="b-card-img">${img(o.portada, o.titulo)}</div>
          <div class="b-card-txt"><div class="b-meta">${tag(o)}<time>${fecha(o.publicado_at)}</time></div><h3>${esc(o.titulo)}</h3></div>
        </a>`).join('')}</div></section>` : ''}
      <div class="b-lightbox" id="lb" hidden><button aria-label="Cerrar">×</button><img alt=""></div>`;

    const lb = document.getElementById('lb');
    app.querySelectorAll('.b-ph').forEach((b) => b.addEventListener('click', () => {
      lb.querySelector('img').src = b.dataset.src;
      lb.hidden = false;
    }));
    lb.addEventListener('click', () => { lb.hidden = true; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') lb.hidden = true; });
    document.getElementById('share').addEventListener('click', async () => {
      const data = { title: p.titulo, text: p.resumen || p.titulo, url: location.href };
      try {
        if (navigator.share) await navigator.share(data);
        else { await navigator.clipboard.writeText(location.href); aviso('Enlace copiado'); }
      } catch (e) { /* cancelado */ }
    });
  }

  function aviso(t) {
    let el = document.querySelector('.b-toast');
    if (!el) { el = document.createElement('div'); el.className = 'b-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = t;
    el.classList.add('show');
    clearTimeout(aviso.t);
    aviso.t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function revelar() {
    const els = app.querySelectorAll('.rv');
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach((e) => io.observe(e));
  }

  const campos = 'slug,titulo,resumen,cuerpo,portada,fotos,etiqueta,destacado,boton_texto,boton_url,publicado_at';
  const slug = decodeURIComponent((location.pathname.match(/^\/blog\/([^/?#]+)/) || [])[1] || new URLSearchParams(location.search).get('p') || '');

  api(`posts?publicado=eq.true&select=${campos}&order=destacado.desc,publicado_at.desc.nullslast&limit=60`)
    .then((posts) => {
      if (!slug) return lista(posts);
      const p = posts.find((x) => x.slug === slug);
      if (!p) { app.innerHTML = vacio('No encontramos esta novedad', 'Puede que ya no esté publicada. Mira las demás.').replace('href="/">Volver a la web', 'href="/blog">Ver novedades'); return; }
      post(p, posts.filter((x) => x !== p));
      window.scrollTo(0, 0);
    })
    .catch(() => {
      app.innerHTML = vacio('Pronto, novedades', 'Aquí contaremos los platos nuevos, eventos y sorpresas de The Cube. Vuelve en unos días.');
    });
})();
