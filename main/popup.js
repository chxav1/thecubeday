/*
 * Pop-up de la portada: el post del blog que Quim marca como "Pop Up en la web" en el panel.
 * Sale al entrar (cuando termina la intro), una vez al día por persona y post.
 * Los datos los trae boot.js en window.CUBE_SITE.posts.
 */
(() => {
  'use strict';
  const posts = (window.CUBE_SITE && window.CUBE_SITE.posts) || [];
  const ahora = Date.now();
  const p = posts.find((x) => x.popup && (!x.popup_hasta || new Date(x.popup_hasta).getTime() > ahora));
  if (!p) return;

  const KEY = 'cube_popup_' + p.slug;
  try {
    const visto = +localStorage.getItem(KEY) || 0;
    if (ahora - visto < 864e5) return; // ya lo vio hoy
  } catch (e) { /* sin localStorage: se muestra */ }

  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => (/^(https?:\/\/|\/|#)/.test(String(u || '')) ? String(u) : '');
  const extra = p.boton_texto && safeUrl(p.boton_url) ? `<a class="cp-btn cp-alt" href="${esc(p.boton_url)}"${/^https?:/.test(p.boton_url) ? ' target="_blank" rel="noopener"' : ''}>${esc(p.boton_texto)}</a>` : '';

  const css = document.createElement('style');
  css.textContent = `
  .cp{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;padding:20px;background:rgba(42,26,20,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transition:opacity .35s ease}
  .cp.open{opacity:1}
  .cp-card{position:relative;width:min(420px,100%);max-height:calc(100dvh - 40px);overflow:auto;border-radius:28px;background:#2a1a14;color:#fbeee0;box-shadow:0 40px 80px -20px rgba(0,0,0,.6);transform:translateY(30px) scale(.94);transition:transform .55s cubic-bezier(.2,1.3,.3,1)}
  .cp.open .cp-card{transform:none}
  .cp-img{aspect-ratio:16/11;overflow:hidden;background:#3a251c}
  .cp-img img{width:100%;height:100%;object-fit:cover}
  .cp-txt{padding:22px 24px 24px;display:flex;flex-direction:column;gap:12px}
  .cp-tag{align-self:flex-start;padding:5px 11px;border-radius:999px;background:#ffcf00;color:#2a1a14;font:800 11px/1.2 'Unbounded',sans-serif;letter-spacing:.02em}
  .cp-txt h2{font:900 clamp(22px,6vw,28px)/1.05 'Unbounded',sans-serif;letter-spacing:-.03em}
  .cp-txt p{font:500 16px/1.5 'Hanken Grotesk',system-ui,sans-serif;color:#f1dcc8}
  .cp-acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:4px}
  .cp-btn{flex:1 1 auto;text-align:center;padding:14px 18px;border-radius:999px;background:#e21b1b;color:#fff;font:800 15px/1.2 'Hanken Grotesk',system-ui,sans-serif;text-decoration:none}
  .cp-alt{background:transparent;color:#fbeee0;box-shadow:inset 0 0 0 2px rgba(251,238,224,.4)}
  .cp-x{position:absolute;top:12px;right:12px;width:42px;height:42px;border-radius:50%;border:0;background:rgba(42,26,20,.75);color:#fbeee0;cursor:pointer;display:grid;place-items:center}
  .cp-x::before,.cp-x::after{content:"";position:absolute;width:16px;height:2.5px;border-radius:2px;background:currentColor;transform:rotate(45deg)}
  .cp-x::after{transform:rotate(-45deg)}
  @media (prefers-reduced-motion:reduce){.cp,.cp-card{transition:none}}`;
  document.head.appendChild(css);

  const el = document.createElement('div');
  el.className = 'cp';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'cpTitle');
  el.innerHTML = `
    <article class="cp-card">
      <button class="cp-x" aria-label="Cerrar"></button>
      ${p.portada ? `<div class="cp-img"><img src="${esc(p.portada)}" alt=""></div>` : ''}
      <div class="cp-txt">
        ${p.etiqueta ? `<span class="cp-tag">${esc(p.etiqueta)}</span>` : ''}
        <h2 id="cpTitle">${esc(p.titulo)}</h2>
        ${p.resumen ? `<p>${esc(p.resumen)}</p>` : ''}
        <div class="cp-acts"><a class="cp-btn" href="/blog/${encodeURIComponent(p.slug)}">Leer más</a>${extra}</div>
      </div>
    </article>`;

  function cerrar() {
    el.classList.remove('open');
    setTimeout(() => el.remove(), 350);
    document.removeEventListener('keydown', tecla, true);
  }
  function tecla(e) { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } }

  function abrir() {
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* nada */ }
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('open'));
    el.querySelector('.cp-x').focus({ preventScroll: true });
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.cp-x')) cerrar(); });
    document.addEventListener('keydown', tecla, true);
  }

  // Esperar a que termine la intro de la portada (body.locked) y un respiro
  const t0 = Date.now();
  (function esperar() {
    if (document.body.classList.contains('locked') && Date.now() - t0 < 15000) return setTimeout(esperar, 400);
    setTimeout(abrir, 1200);
  })();
})();
