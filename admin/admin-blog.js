/*
 * Panel de Quim · Blog (lista de posts, editor, fotos y pop-up).
 * admin.js lo arranca con window.PanelBlog(ctx) y llama a route(), refresh(), isDirty(), discard() y save().
 *
 * Formato del texto (cuerpo) que la web debe interpretar igual (ver PanelBlog.toHtml):
 *   línea en blanco = párrafo nuevo · salto de línea = <br> · **negrita** · [texto](https://... | /ruta | #ancla) · URLs sueltas = enlace
 */
(function () {
  'use strict';

  const TAGS = ['Novedad', 'Evento', 'Carta', 'Promoción'];
  const MAX_FOTOS = 12;
  const URL_OK = /^(https?:\/\/|\/|#)/;
  const SLUG_OK = /^[a-z0-9-]{1,80}$/;

  const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function inline(s) {
    let h = escHtml(s);
    h = h.replace(/\[([^\]\n]+)\]\(((?:https?:\/\/|\/|#)[^\s)]*)\)/g, (m, t, u) => {
      const ext = /^https?:/.test(u);
      return `<a href="${u}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
    });
    h = h.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    h = h.replace(/\*\*([^*\n][^*]*?)\*\*/g, '<strong>$1</strong>');
    return h;
  }
  function toHtml(src) {
    return String(src || '').replace(/\r/g, '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
      .map((p) => `<p>${inline(p).replace(/\n/g, '<br>')}</p>`).join('');
  }

  function slugify(t) {
    let s = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (s.length > 60) s = s.slice(0, 60).replace(/-[^-]*$/, '') || s.slice(0, 60);
    return s;
  }

  /* ---------- fotos: comprimir en el navegador ---------- */
  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')); };
      img.src = url;
    });
  }
  const toBlob = (canvas, type, q) => new Promise((r) => canvas.toBlob(r, type, q));

  async function compress(file, { maxW = 1600, maxH = 2400, quality = 0.8, target = 300 * 1024 } = {}) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { src = await loadImage(file); }
    const w0 = src.width || src.naturalWidth;
    const h0 = src.height || src.naturalHeight;
    let scale = Math.min(1, maxW / w0, maxH / h0);
    let q = quality;
    let type = 'image/webp';
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    let blob = null;
    for (let i = 0; i < 8; i++) {
      canvas.width = Math.max(1, Math.round(w0 * scale));
      canvas.height = Math.max(1, Math.round(h0 * scale));
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
      blob = await toBlob(canvas, type, q);
      if (!blob || blob.type !== type) { type = 'image/jpeg'; blob = await toBlob(canvas, type, q); }
      if (blob && blob.size <= target) break;
      if (q > 0.62) q -= 0.08; else scale *= 0.85;
    }
    if (src.close) src.close();
    if (!blob) throw new Error('compress');
    return blob;
  }

  const BLANK = {
    id: null, slug: '', titulo: '', resumen: '', cuerpo: '', portada: null, fotos: [], etiqueta: '',
    publicado: false, destacado: false, popup: false, popup_hasta: null, boton_texto: '', boton_url: '', publicado_at: null
  };
  const norm = (p) => ({
    slug: p.slug || '', titulo: (p.titulo || '').trim(), resumen: (p.resumen || '').trim(), cuerpo: (p.cuerpo || '').replace(/\s+$/, ''),
    portada: p.portada || null, fotos: (p.fotos || []).slice(), etiqueta: (p.etiqueta || '').trim(), publicado: !!p.publicado,
    destacado: !!p.destacado, popup: !!p.popup, popup_hasta: p.popup_hasta || null, boton_texto: (p.boton_texto || '').trim(),
    boton_url: (p.boton_url || '').trim()
  });

  function PanelBlog(ctx) {
    const { db, root, toast, ask, icon, timeAgo, handleError, DTF, setNavDot } = ctx;
    // barra de guardar: solo sale si hay cambios (la comparte todo el panel)
    const bar = ctx.savebar({ view: 'blog', onSave: () => save(), onUndo: () => undo() });
    const $ = (s, r = root) => r.querySelector(s);
    const $$ = (s, r = root) => Array.from(r.querySelectorAll(s));
    const esc = escHtml;

    let posts = null;
    let loading = false;
    let loadError = false;
    let listFilter = 'todos';
    let ed = null;            // { orig, draft, slugTouched, uploads }
    let pendingRoute = null;
    let previewTab = 'post';
    let pane = 'form';
    let saving = false;

    const popupVivo = (p) => p.popup && p.publicado && !(p.popup_hasta && new Date(p.popup_hasta) < new Date());

    /* ---------- datos ---------- */
    async function refresh(quiet) {
      if (loading) return;
      loading = true;
      try {
        posts = await db.listPosts();
        loadError = false;
      } catch (e) {
        loadError = true;
        if (!quiet) handleError(e, () => refresh());
      } finally {
        loading = false;
      }
      if (pendingRoute != null) { const r = pendingRoute; pendingRoute = null; route(r); return; }
      if (!ed && location.hash.replace(/^#/, '').split('/')[0] === 'blog') renderList();
    }

    function isDirty() {
      if (!ed) return false;
      return JSON.stringify(norm(ed.draft)) !== JSON.stringify(norm(ed.orig || BLANK));
    }
    function discard() { ed = null; setNavDot(false); bar.update({ dirty: false }); }

    function undo() {
      if (!ed || !isDirty()) return;
      const before = JSON.parse(JSON.stringify(ed.draft));
      const mine = ed;
      ed.draft = JSON.parse(JSON.stringify(ed.orig || BLANK));
      if (!Array.isArray(ed.draft.fotos)) ed.draft.fotos = [];
      renderEditor();
      if (!ed.orig) { location.hash = 'blog'; toast('Post descartado.', { type: 'info' }); return; }
      toast('Cambios deshechos.', { type: 'info', action: 'Rehacer', onAction: () => { if (ed !== mine) return; ed.draft = before; renderEditor(); } });
    }

    function route(sub) {
      if (!sub) { ed = null; bar.update({ dirty: false }); renderList(); return; }
      if (sub === 'nuevo') {
        if (ed && !ed.orig) { renderEditor(); return; }
        openEditor(null);
        return;
      }
      if (!posts) { pendingRoute = sub; renderLoading(); if (!loading) refresh(); return; }
      const p = posts.find((x) => String(x.id) === sub);
      if (!p) { toast('Ese post ya no existe.', { type: 'error' }); location.hash = 'blog'; return; }
      if (ed && ed.orig && ed.orig.id === p.id) { renderEditor(); return; }
      openEditor(p);
    }

    function renderLoading() { root.innerHTML = '<div class="card empty-card"><div class="loader" aria-label="Cargando"></div></div>'; }

    /* ---------- lista ---------- */
    function renderList() {
      setNavDot(false);
      if (!posts) {
        if (loadError) {
          root.innerHTML = `<div class="card empty-card">${icon('alert', 'i empty-ico')}<h2>No hemos podido cargar el blog</h2><p>Revisa la conexión.</p><button class="btn btn-primary" type="button" data-act="retry">Reintentar</button></div>`;
          $('[data-act="retry"]').addEventListener('click', () => { renderLoading(); refresh(); });
        } else { renderLoading(); if (!loading) refresh(); }
        return;
      }
      const pub = posts.filter((p) => p.publicado);
      const bor = posts.filter((p) => !p.publicado);
      const list = listFilter === 'publicados' ? pub : listFilter === 'borradores' ? bor : posts;
      const vivo = posts.filter(popupVivo).sort((a, b) => String(b.publicado_at || b.created_at).localeCompare(String(a.publicado_at || a.created_at)))[0];
      root.innerHTML = `
        <header class="view-head">
          <div><p class="eyebrow">Novedades en la web</p><h1 id="h-blog">Blog</h1></div>
          <a class="btn btn-primary" href="#blog/nuevo">${icon('plus')}Nuevo post</a>
        </header>
        ${vivo ? `<a class="popup-banner" href="#blog/${esc(vivo.id)}">${icon('phone')}<span><strong>Pop-up activo</strong>Al entrar en la web sale «${esc(vivo.titulo)}»${vivo.popup_hasta ? ` hasta el ${esc(DTF.short.format(new Date(vivo.popup_hasta)))}` : ''}.</span></a>` : ''}
        ${posts.length ? `<div class="seg seg-left" role="group" aria-label="Filtrar posts">
          <button type="button" data-f="todos" aria-pressed="${listFilter === 'todos'}">Todos <b>${posts.length}</b></button>
          <button type="button" data-f="publicados" aria-pressed="${listFilter === 'publicados'}">Publicados <b>${pub.length}</b></button>
          <button type="button" data-f="borradores" aria-pressed="${listFilter === 'borradores'}">Borradores <b>${bor.length}</b></button>
        </div>` : ''}
        ${list.length ? `<div class="post-grid">${list.map(postCard).join('')}</div>` : emptyList()}`;
      $$('.seg [data-f]').forEach((b) => b.addEventListener('click', () => { listFilter = b.dataset.f; renderList(); }));
    }

    function emptyList() {
      if (posts.length) return `<div class="card empty-card">${icon('pen', 'i empty-ico')}<p>No hay posts en este filtro.</p></div>`;
      return `<div class="card empty-card">${icon('pen', 'i empty-ico')}<h2>Aún no hay posts</h2>
        <p>Cuenta a tus clientes qué se cuece en The Cube: un evento, un plato nuevo, una promo de fin de semana.</p>
        <a class="btn btn-primary" href="#blog/nuevo">${icon('plus')}Escribir el primero</a></div>`;
    }

    function postCard(p) {
      const chips = [
        p.publicado ? '<span class="chip chip-ok">Publicado</span>' : '<span class="chip">Borrador</span>',
        p.popup ? `<span class="chip chip-pop">${popupVivo(p) ? 'Pop-up' : 'Pop-up (inactivo)'}</span>` : '',
        p.destacado ? '<span class="chip chip-gold">Destacado</span>' : ''
      ].join('');
      const when = p.publicado && p.publicado_at ? `Publicado ${timeAgo(p.publicado_at)}` : `Editado ${timeAgo(p.updated_at || p.created_at)}`;
      return `<a class="post-card" href="#blog/${esc(p.id)}">
        <div class="post-cover">${p.portada ? `<img src="${esc(p.portada)}" alt="" width="640" height="400" loading="lazy" decoding="async">` : `<div class="cover-empty">${icon('image')}</div>`}
          ${p.etiqueta ? `<span class="tag">${esc(p.etiqueta)}</span>` : ''}</div>
        <div class="post-body">
          <div class="chips">${chips}</div>
          <h2>${esc(p.titulo || 'Sin título')}</h2>
          ${p.resumen ? `<p>${esc(p.resumen)}</p>` : ''}
          <small>${esc(when)}</small>
        </div>
      </a>`;
    }

    /* ---------- editor ---------- */
    function openEditor(p) {
      ed = {
        orig: p ? JSON.parse(JSON.stringify(p)) : null,
        draft: JSON.parse(JSON.stringify(p || BLANK)),
        slugTouched: !!p,
        uploads: 0
      };
      if (!Array.isArray(ed.draft.fotos)) ed.draft.fotos = [];
      previewTab = ed.draft.popup ? 'popup' : 'post';
      pane = 'form';
      renderEditor();
      if (!p) setTimeout(() => { const t = $('#pe-titulo'); t && t.focus(); }, 30);
    }

    const toDateInput = (iso) => {
      if (!iso) return '';
      const d = new Date(iso);
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };
    const fromDateInput = (v) => {
      if (!v) return null;
      const [y, m, d] = v.split('-').map(Number);
      return new Date(y, m - 1, d, 23, 59, 59).toISOString();
    };

    function sw(id, label, help, checked) {
      return `<div class="setting">
        <div><label class="setting-title" for="${id}">${label}</label><p class="setting-help" id="${id}-help">${help}</p></div>
        <input type="checkbox" role="switch" class="switch" id="${id}" ${checked ? 'checked' : ''} aria-describedby="${id}-help">
      </div>`;
    }

    function renderEditor() {
      const d = ed.draft;
      const nuevo = !ed.orig;
      root.innerHTML = `
      <div class="editor ${pane === 'preview' ? 'show-preview' : ''}">
        <header class="view-head editor-head">
          <div>
            <a class="back" href="#blog">${icon('left')}Blog</a>
            <h1 id="h-blog">${nuevo ? 'Nuevo post' : 'Editar post'}</h1>
          </div>
          <div class="seg pane-switch" role="group" aria-label="Ver">
            <button type="button" data-pane="form" aria-pressed="${pane === 'form'}">Escribir</button>
            <button type="button" data-pane="preview" aria-pressed="${pane === 'preview'}">Vista previa</button>
          </div>
        </header>

        <div class="editor-grid">
          <div class="editor-form">
            <section class="card" aria-labelledby="pe-cover-h">
              <h2 id="pe-cover-h" class="card-title">Foto de portada</h2>
              <div id="pe-cover"></div>
            </section>

            <section class="card form-card" aria-label="Texto del post">
              <div class="field">
                <label for="pe-titulo">Título</label>
                <input id="pe-titulo" class="input input-lg" maxlength="140" value="${esc(d.titulo)}" placeholder="Por ejemplo: Noche de tequeños este jueves" autocomplete="off">
                <span class="counter" data-for="pe-titulo"></span>
              </div>
              <div class="field">
                <label for="pe-slug">Dirección del post</label>
                <div class="prefixed"><span>blog/</span><input id="pe-slug" class="input" maxlength="80" value="${esc(d.slug)}" placeholder="se-crea-sola-con-el-titulo" autocomplete="off" spellcheck="false" aria-describedby="pe-slug-help"></div>
                <p class="hint" id="pe-slug-help">Se crea sola con el título. Solo letras sin acentos, números y guiones.</p>
              </div>
              <div class="field">
                <span class="label" id="pe-tag-l">Etiqueta</span>
                <div class="tag-chips" id="pe-tags" role="group" aria-labelledby="pe-tag-l"></div>
              </div>
              <div class="field">
                <label for="pe-resumen">Resumen</label>
                <textarea id="pe-resumen" class="input" rows="3" maxlength="300" placeholder="Una o dos frases. Sale en la tarjeta del blog y en el pop-up." aria-describedby="pe-resumen-help">${esc(d.resumen)}</textarea>
                <span class="counter" data-for="pe-resumen"></span>
                <p class="hint" id="pe-resumen-help">Sale en la tarjeta del blog y en el pop-up.</p>
              </div>
              <div class="field">
                <label for="pe-cuerpo">Texto</label>
                <div class="toolbar" role="toolbar" aria-label="Formato del texto">
                  <button type="button" class="tool" data-tool="bold" aria-label="Negrita" title="Negrita">${icon('bold')}</button>
                  <button type="button" class="tool" data-tool="link" aria-label="Enlace" title="Enlace">${icon('link')}</button>
                  <span class="tool-hint">Deja una línea en blanco para empezar otro párrafo.</span>
                </div>
                <div class="link-form" id="pe-linkform" hidden>
                  <input class="input" id="pe-link-text" placeholder="Texto del enlace" aria-label="Texto del enlace">
                  <input class="input" id="pe-link-url" placeholder="https://… o /carta" aria-label="Dirección del enlace" inputmode="url">
                  <button type="button" class="btn btn-soft btn-sm" data-tool="link-ok">Poner enlace</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-tool="link-cancel">Cancelar</button>
                </div>
                <textarea id="pe-cuerpo" class="input body-input" rows="9" placeholder="Cuéntalo con tus palabras.">${esc(d.cuerpo)}</textarea>
              </div>
            </section>

            <section class="card" aria-labelledby="pe-fotos-h">
              <header class="card-head"><h2 id="pe-fotos-h" class="card-title">Más fotos <span class="count" id="pe-fotos-n"></span></h2>
                <label class="btn btn-soft btn-sm file-btn">${icon('upload')}Añadir fotos<input type="file" id="pe-fotos-in" accept="image/*" multiple></label></header>
              <p class="hint">Salen en una galería debajo del texto. Puedes ordenarlas.</p>
              <ul class="gallery" id="pe-gallery"></ul>
            </section>

            <section class="card form-card" aria-labelledby="pe-btn-h">
              <h2 id="pe-btn-h" class="card-title">Botón (opcional)</h2>
              <p class="hint">Un botón al final del post. Por ejemplo, para reservar o ver la carta.</p>
              <div class="field-row">
                <div class="field"><label for="pe-btxt">Texto del botón</label><input id="pe-btxt" class="input" maxlength="40" value="${esc(d.boton_texto)}" placeholder="Reservar mesa"></div>
                <div class="field"><label for="pe-burl">Enlace</label><input id="pe-burl" class="input" inputmode="url" value="${esc(d.boton_url)}" placeholder="https://… o /carta" spellcheck="false"></div>
              </div>
              <div class="suggest" aria-label="Sugerencias">
                <button type="button" class="chip-btn" data-sug="Ver la carta|/carta">Ver la carta</button>
                <button type="button" class="chip-btn" data-sug="Reservar mesa|/#reserva">Reservar mesa</button>
                <button type="button" class="chip-btn" data-sug="Pedir a domicilio|/#pedido">Pedir a domicilio</button>
                <button type="button" class="chip-btn" data-sug="|">Sin botón</button>
              </div>
              <p class="field-error" id="pe-burl-err" hidden></p>
            </section>

            <section class="card" aria-labelledby="pe-vis-h">
              <h2 id="pe-vis-h" class="card-title">Dónde se ve</h2>
              ${sw('pe-pub', 'Publicado', '', d.publicado)}
              ${sw('pe-dest', 'Destacado', 'Sale el primero y en grande en el blog.', d.destacado)}
              ${sw('pe-pop', 'Pop Up en la web', 'Se abre en una ventana en cuanto alguien entra en la web.', d.popup)}
              <div class="popup-extra" id="pe-pop-extra"></div>
            </section>

            <div class="editor-foot">
              <p class="editor-state" id="pe-state"></p>
              <button type="button" class="btn btn-primary btn-lg" id="pe-save"></button>
              ${nuevo ? '' : `<button type="button" class="btn btn-ghost btn-danger-text" id="pe-del">${icon('trash')}Borrar este post</button>`}
            </div>
          </div>

          <aside class="editor-preview" aria-label="Vista previa">
            <div class="seg" role="group" aria-label="Tipo de vista previa">
              <button type="button" data-tab="post" aria-pressed="${previewTab === 'post'}">En el blog</button>
              <button type="button" data-tab="popup" aria-pressed="${previewTab === 'popup'}">Pop-up</button>
            </div>
            <div id="pe-preview"></div>
          </aside>
        </div>

      </div>`;
      bindEditor();
      renderCover();
      renderTags();
      renderGallery();
      renderVis();
      updateCounters();
      updatePreview();
      updateDirty();
    }

    function bindEditor() {
      const d = ed.draft;
      const titulo = $('#pe-titulo');
      const slug = $('#pe-slug');
      titulo.addEventListener('input', () => {
        d.titulo = titulo.value;
        if (!ed.slugTouched) { d.slug = slugify(d.titulo); slug.value = d.slug; }
        changed();
      });
      slug.addEventListener('input', () => {
        const pos = slug.selectionStart;
        const v = slug.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]+/g, '-').slice(0, 80);
        if (v !== slug.value) { slug.value = v; try { slug.setSelectionRange(pos, pos); } catch (e) { /* nada */ } }
        d.slug = v;
        ed.slugTouched = v !== '';
        slug.classList.remove('invalid');
        $('#pe-slug-help').textContent = ed.orig && ed.orig.publicado && ed.orig.slug !== v
          ? 'Ojo: si cambias la dirección de un post publicado, los enlaces antiguos dejarán de funcionar.'
          : 'Se crea sola con el título. Solo letras sin acentos, números y guiones.';
        changed();
      });
      slug.addEventListener('blur', () => { d.slug = slug.value = slug.value.replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-'); changed(); });
      $('#pe-resumen').addEventListener('input', (e) => { d.resumen = e.target.value; changed(); });
      const cuerpo = $('#pe-cuerpo');
      cuerpo.addEventListener('input', () => { d.cuerpo = cuerpo.value; autoGrow(cuerpo); changed(); });
      autoGrow(cuerpo);
      $('#pe-btxt').addEventListener('input', (e) => { d.boton_texto = e.target.value; checkBtn(); changed(); });
      $('#pe-burl').addEventListener('input', (e) => { d.boton_url = e.target.value.trim(); checkBtn(); changed(); });
      $('#pe-burl').addEventListener('blur', (e) => {
        const v = e.target.value.trim();
        if (v && !URL_OK.test(v) && /^[\w-]+(\.[\w-]+)+/.test(v)) { d.boton_url = e.target.value = 'https://' + v; checkBtn(); changed(); }
      });
      $$('[data-sug]').forEach((b) => b.addEventListener('click', () => {
        const [t, u] = b.dataset.sug.split('|');
        d.boton_texto = $('#pe-btxt').value = t;
        d.boton_url = $('#pe-burl').value = u;
        checkBtn();
        changed();
      }));
      $('#pe-pub').addEventListener('change', (e) => { d.publicado = e.target.checked; renderVis(); changed(); });
      $('#pe-dest').addEventListener('change', (e) => { d.destacado = e.target.checked; changed(); });
      $('#pe-pop').addEventListener('change', (e) => {
        d.popup = e.target.checked;
        if (d.popup) setTab('popup');
        renderVis();
        changed();
      });
      $$('[data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
      $$('[data-pane]').forEach((b) => b.addEventListener('click', () => {
        pane = b.dataset.pane;
        $('.editor').classList.toggle('show-preview', pane === 'preview');
        $$('[data-pane]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        window.scrollTo(0, 0);
      }));
      // barra de formato
      root.querySelector('.toolbar').addEventListener('click', onTool);
      $('#pe-linkform').addEventListener('click', onTool);
      $('#pe-link-url').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); insertLink(); } });
      cuerpo.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); bold(); }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openLink(); }
      });
      // fotos
      $('#pe-fotos-in').addEventListener('change', (e) => { addFotos(Array.from(e.target.files || [])); e.target.value = ''; });
      const gal = $('#pe-gallery');
      gal.addEventListener('click', onGalleryClick);
      dropTarget(gal.closest('.card'), (files) => addFotos(files));
      $('#pe-save').addEventListener('click', save);
      const del = $('#pe-del');
      if (del) del.addEventListener('click', remove);
    }

    function setTab(t) {
      previewTab = t;
      $$('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.tab === t)));
      updatePreview();
    }

    function autoGrow(el) { el.style.height = 'auto'; el.style.height = Math.min(Math.max(el.scrollHeight + 2, 200), 900) + 'px'; }

    let pvRaf = 0;
    function changed() {
      updateCounters();
      updateDirty();
      cancelAnimationFrame(pvRaf);
      pvRaf = requestAnimationFrame(updatePreview);
    }

    function updateCounters() {
      $$('.counter').forEach((c) => {
        const el = $('#' + c.dataset.for);
        const max = +el.getAttribute('maxlength');
        c.textContent = `${el.value.length}/${max}`;
        c.classList.toggle('near', el.value.length > max * 0.9);
      });
    }

    function checkBtn() {
      const d = ed.draft;
      const err = $('#pe-burl-err');
      let msg = '';
      if (d.boton_url && !URL_OK.test(d.boton_url)) msg = 'El enlace debe empezar por https://, / o #.';
      else if (d.boton_texto.trim() && !d.boton_url) msg = 'Falta el enlace del botón.';
      else if (d.boton_url && !d.boton_texto.trim()) msg = 'Falta el texto del botón.';
      err.textContent = msg;
      err.hidden = !msg;
      return !msg;
    }

    function updateDirty() {
      if (!ed) return;
      const dirty = isDirty();
      const d = ed.draft;
      const st = $('#pe-state');
      if (!st) return;
      if (ed.uploads > 0) st.textContent = 'Subiendo fotos…';
      else if (dirty) st.textContent = 'Cambios sin guardar';
      else if (ed.orig) st.textContent = ed.orig.publicado ? 'Publicado y al día' : 'Borrador guardado';
      else st.textContent = 'Post nuevo';
      const btn = $('#pe-save');
      btn.textContent = d.publicado ? (ed.orig && ed.orig.publicado ? 'Guardar cambios' : 'Publicar') : 'Guardar borrador';
      btn.disabled = (!dirty && !!ed.orig) || saving;
      btn.hidden = true; // se guarda desde la barra de abajo, que sale al cambiar algo
      bar.update({ dirty: dirty && ed.uploads === 0, saving, text: 'Cambios sin guardar', saveLabel: d.publicado && !(ed.orig && ed.orig.publicado) ? 'Publicar' : 'Guardar' });
      setNavDot(dirty);
    }

    /* ----- etiqueta ----- */
    function renderTags() {
      const d = ed.draft;
      const custom = d.etiqueta && !TAGS.includes(d.etiqueta);
      const box = $('#pe-tags');
      box.innerHTML = TAGS.map((t) => `<button type="button" class="chip-btn" data-tag="${t}" aria-pressed="${d.etiqueta === t}">${t}</button>`).join('') +
        `<button type="button" class="chip-btn" data-tag="__otra" aria-pressed="${!!(custom || ed.otherOpen)}">Otra</button>` +
        `<input class="input input-sm" id="pe-tag-own" maxlength="30" placeholder="Escribe la etiqueta" aria-label="Otra etiqueta" value="${custom ? esc(d.etiqueta) : ''}" ${custom || ed.otherOpen ? '' : 'hidden'}>`;
      box.onclick = (e) => {
        const b = e.target.closest('[data-tag]');
        if (!b) return;
        if (b.dataset.tag === '__otra') {
          ed.otherOpen = !(custom || ed.otherOpen);
          if (!ed.otherOpen) d.etiqueta = TAGS.includes(d.etiqueta) ? d.etiqueta : '';
          renderTags();
          if (ed.otherOpen) $('#pe-tag-own').focus();
        } else {
          ed.otherOpen = false;
          d.etiqueta = d.etiqueta === b.dataset.tag ? '' : b.dataset.tag;
          renderTags();
          $(`[data-tag="${b.dataset.tag}"]`).focus();
        }
        changed();
      };
      const own = $('#pe-tag-own');
      own.oninput = () => { d.etiqueta = own.value; ed.otherOpen = true; changed(); };
    }

    /* ----- negrita y enlaces ----- */
    function bold() {
      const ta = $('#pe-cuerpo');
      const { selectionStart: a, selectionEnd: b, value: v } = ta;
      const sel = v.slice(a, b);
      if (sel && /^\*\*[\s\S]*\*\*$/.test(sel)) {
        ta.setRangeText(sel.slice(2, -2), a, b, 'select');
      } else if (a >= 2 && v.slice(a - 2, a) === '**' && v.slice(b, b + 2) === '**') {
        ta.setRangeText(sel, a - 2, b + 2, 'select');
      } else {
        const inner = sel || 'texto en negrita';
        ta.setRangeText(`**${inner}**`, a, b, 'end');
        ta.setSelectionRange(a + 2, a + 2 + inner.length);
      }
      ta.focus();
      ta.dispatchEvent(new Event('input'));
    }
    let linkRange = null;
    function openLink() {
      const ta = $('#pe-cuerpo');
      linkRange = [ta.selectionStart, ta.selectionEnd];
      const form = $('#pe-linkform');
      form.hidden = false;
      $('#pe-link-text').value = ta.value.slice(linkRange[0], linkRange[1]);
      $('#pe-link-url').value = '';
      ($('#pe-link-text').value ? $('#pe-link-url') : $('#pe-link-text')).focus();
    }
    function insertLink() {
      const ta = $('#pe-cuerpo');
      let url = $('#pe-link-url').value.trim();
      const text = $('#pe-link-text').value.trim() || url;
      if (url && !URL_OK.test(url) && /^[\w-]+(\.[\w-]+)+/.test(url)) url = 'https://' + url;
      if (!url || !URL_OK.test(url)) { toast('Escribe un enlace que empiece por https://, / o #.', { type: 'error' }); $('#pe-link-url').focus(); return; }
      const [a, b] = linkRange || [ta.value.length, ta.value.length];
      ta.setRangeText(`[${text.replace(/[[\]]/g, '')}](${url.replace(/[\s)]/g, '')})`, a, b, 'end');
      $('#pe-linkform').hidden = true;
      ta.focus();
      ta.dispatchEvent(new Event('input'));
    }
    function onTool(e) {
      const b = e.target.closest('[data-tool]');
      if (!b) return;
      const t = b.dataset.tool;
      if (t === 'bold') bold();
      else if (t === 'link') { if ($('#pe-linkform').hidden) openLink(); else $('#pe-linkform').hidden = true; }
      else if (t === 'link-ok') insertLink();
      else if (t === 'link-cancel') { $('#pe-linkform').hidden = true; $('#pe-cuerpo').focus(); }
    }

    /* ----- visibilidad ----- */
    function renderVis() {
      const d = ed.draft;
      $('#pe-pub-help').textContent = d.publicado ? 'Se ve en el blog de la web.' : 'Borrador: solo lo ves tú, aquí.';
      const box = $('#pe-pop-extra');
      if (!d.popup) { box.innerHTML = ''; return; }
      const past = d.popup_hasta && new Date(d.popup_hasta) < new Date();
      const otros = (posts || []).filter((p) => p.id !== d.id && popupVivo(p));
      box.innerHTML = `
        <div class="field field-inline">
          <label for="pe-hasta">Mostrar hasta <span class="opt">(opcional)</span></label>
          <div class="date-row"><input type="date" id="pe-hasta" class="input" value="${toDateInput(d.popup_hasta)}" min="${toDateInput(new Date().toISOString())}">
          ${d.popup_hasta ? '<button type="button" class="btn btn-ghost btn-sm" id="pe-hasta-x">Sin fecha</button>' : ''}</div>
          <p class="hint">${d.popup_hasta ? 'Ese día, a las 23:59, deja de salir solo.' : 'Si no pones fecha, sale hasta que lo apagues.'}</p>
        </div>
        ${past ? `<p class="note note-warn">${icon('alert')}Esa fecha ya pasó: el pop-up no saldrá.</p>` : ''}
        ${!d.publicado ? `<p class="note note-warn">${icon('alert')}<span>El pop-up solo sale si el post está publicado.</span><button type="button" class="btn btn-soft btn-sm" id="pe-pub-too">Publicar también</button></p>` : ''}
        ${otros.length ? `<p class="note">${icon('phone')}<span>Ya hay otro pop-up activo: «${esc(otros[0].titulo)}». Solo sale un pop-up a la vez: el más reciente.</span></p>` : ''}`;
      const hasta = $('#pe-hasta');
      hasta.addEventListener('change', () => { d.popup_hasta = fromDateInput(hasta.value); renderVis(); changed(); });
      const x = $('#pe-hasta-x');
      if (x) x.addEventListener('click', () => { d.popup_hasta = null; renderVis(); changed(); $('#pe-hasta').focus(); });
      const pt = $('#pe-pub-too');
      if (pt) pt.addEventListener('click', () => { d.publicado = true; $('#pe-pub').checked = true; renderVis(); changed(); });
    }

    /* ----- portada ----- */
    function renderCover(progress) {
      const d = ed.draft;
      const box = $('#pe-cover');
      if (progress != null) {
        box.innerHTML = `<div class="drop drop-busy"><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress.p * 100)}"><i style="width:${Math.round(progress.p * 100)}%"></i></div><p>${esc(progress.label)}</p></div>`;
        return;
      }
      if (d.portada) {
        box.innerHTML = `<div class="cover-set">
          <img src="${esc(d.portada)}" alt="Foto de portada" width="800" height="500">
          <div class="cover-actions">
            <label class="btn btn-soft btn-sm file-btn">${icon('upload')}Cambiar<input type="file" accept="image/*" data-cover></label>
            <button type="button" class="btn btn-ghost btn-sm" data-act="cover-x">${icon('trash')}Quitar</button>
          </div></div>`;
      } else {
        box.innerHTML = `<label class="drop">
          ${icon('image', 'i drop-ico')}
          <strong>Sube una foto</strong><span>Toca para elegirla o arrástrala aquí. La hacemos ligera antes de subirla.</span>
          <input type="file" accept="image/*" data-cover class="sr-only">
        </label>`;
      }
      const input = $('[data-cover]', box);
      input.addEventListener('change', () => { const f = input.files && input.files[0]; if (f) setCover(f); });
      const x = $('[data-act="cover-x"]', box);
      if (x) x.addEventListener('click', () => { d.portada = null; renderCover(); changed(); });
      dropTarget(box, (files) => setCover(files[0]));
    }

    function dropTarget(el, cb) {
      if (!el || el.dataset.drop) return;
      el.dataset.drop = '1';
      el.addEventListener('dragover', (e) => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) { e.preventDefault(); el.classList.add('drag-over'); } });
      el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove('drag-over'); });
      el.addEventListener('drop', (e) => {
        e.preventDefault();
        el.classList.remove('drag-over');
        const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []).filter((f) => /^image\//.test(f.type));
        if (files.length) cb(files); else toast('Eso no parece una foto.', { type: 'error' });
      });
    }

    async function upload(file, onStage) {
      if (!/^image\//.test(file.type) && !/\.(heic|heif|jpe?g|png|webp|gif|avif)$/i.test(file.name)) {
        const e = new Error('no image'); e.friendly = `«${file.name}» no es una foto.`; throw e;
      }
      onStage('Preparando la foto…', 0.05);
      let blob;
      try { blob = await compress(file); } catch (e) {
        const er = new Error('compress'); er.friendly = `No hemos podido abrir «${file.name}». Prueba con otra foto (JPG o PNG).`; throw er;
      }
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      const folder = slugify(ed.draft.slug || ed.draft.titulo) || 'borrador';
      const path = `posts/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
      return db.uploadImage(blob, path, (p) => onStage(`Subiendo… ${Math.round(p * 100)}%`, 0.1 + p * 0.9));
    }

    async function setCover(file) {
      const mine = ed;
      mine.uploads++;
      updateDirty();
      try {
        const url = await upload(file, (label, p) => { if (ed === mine) renderCover({ label, p }); });
        mine.draft.portada = url;
        if (ed === mine) toast('Portada lista.');
      } catch (e) {
        if (e.friendly && !e.cause) toast(e.friendly, { type: 'error' }); else handleError(e, () => setCover(file));
      } finally {
        mine.uploads--;
        if (ed === mine) { renderCover(); changed(); }
      }
    }

    /* ----- galería ----- */
    let tempSeq = 0;
    function renderGallery() {
      const d = ed.draft;
      const gal = $('#pe-gallery');
      const temps = ed.temps || [];
      $('#pe-fotos-n').textContent = d.fotos.length ? `${d.fotos.length}/${MAX_FOTOS}` : '';
      if (!d.fotos.length && !temps.length) {
        gal.innerHTML = `<li class="gallery-empty">${icon('image')}<span>Sin fotos extra. Arrastra aquí varias a la vez si quieres.</span></li>`;
        return;
      }
      gal.innerHTML = d.fotos.map((u, i) => `<li class="g-item">
          <img src="${esc(u)}" alt="Foto ${i + 1}" width="240" height="240" loading="lazy">
          <div class="g-actions">
            <button type="button" class="g-btn" data-g="left" data-i="${i}" aria-label="Mover la foto ${i + 1} antes" ${i === 0 ? 'disabled' : ''}>${icon('left')}</button>
            <button type="button" class="g-btn" data-g="cover" data-i="${i}" aria-label="Usar la foto ${i + 1} como portada" title="Usar como portada">${icon('image')}</button>
            <button type="button" class="g-btn" data-g="right" data-i="${i}" aria-label="Mover la foto ${i + 1} después" ${i === d.fotos.length - 1 ? 'disabled' : ''}>${icon('right')}</button>
            <button type="button" class="g-btn g-del" data-g="del" data-i="${i}" aria-label="Quitar la foto ${i + 1}">${icon('x')}</button>
          </div>
        </li>`).join('') + temps.map((t) => `<li class="g-item g-busy" data-temp="${t.id}">
          <div class="progress"><i style="width:${Math.round(t.p * 100)}%"></i></div><span>${esc(t.label)}</span></li>`).join('');
    }

    function onGalleryClick(e) {
      const b = e.target.closest('[data-g]');
      if (!b) return;
      const d = ed.draft;
      const i = +b.dataset.i;
      const act = b.dataset.g;
      if (act === 'del') {
        const [u] = d.fotos.splice(i, 1);
        toast('Foto quitada.', { type: 'info', action: 'Deshacer', onAction: () => { if (!ed || ed.draft !== d) return; d.fotos.splice(i, 0, u); renderGallery(); changed(); } });
      } else if (act === 'left' || act === 'right') {
        const j = act === 'left' ? i - 1 : i + 1;
        [d.fotos[i], d.fotos[j]] = [d.fotos[j], d.fotos[i]];
      } else if (act === 'cover') {
        const old = d.portada;
        d.portada = d.fotos[i];
        if (old) d.fotos[i] = old; else d.fotos.splice(i, 1);
        renderCover();
        toast('Ahora es la foto de portada.');
      }
      renderGallery();
      changed();
      if (act === 'left' || act === 'right') {
        const j = act === 'left' ? i - 1 : i + 1;
        const nb = $(`[data-g="${act}"][data-i="${j}"]`);
        (nb && !nb.disabled ? nb : $(`[data-g="cover"][data-i="${j}"]`)).focus();
      }
    }

    async function addFotos(files) {
      const mine = ed;
      const d = mine.draft;
      const room = MAX_FOTOS - d.fotos.length - (mine.temps || []).length;
      if (room <= 0) { toast(`Máximo ${MAX_FOTOS} fotos por post.`, { type: 'error' }); return; }
      if (files.length > room) toast(`Solo caben ${room} fotos más; subimos las primeras.`, { type: 'info' });
      files = files.slice(0, room);
      mine.temps = mine.temps || [];
      const items = files.map((f) => ({ id: ++tempSeq, f, p: 0, label: 'En cola…' }));
      mine.temps.push(...items);
      mine.uploads += items.length;
      if (ed === mine) { renderGallery(); updateDirty(); }
      let ok = 0;
      for (const it of items) {
        try {
          const url = await upload(it.f, (label, p) => {
            it.label = label; it.p = p;
            if (ed !== mine) return;
            const li = $(`[data-temp="${it.id}"]`);
            if (li) { $('i', li).style.width = Math.round(p * 100) + '%'; $('span', li).textContent = label; }
          });
          d.fotos.push(url);
          ok++;
        } catch (e) {
          if (e.friendly && !e.cause) toast(e.friendly, { type: 'error' }); else handleError(e);
        } finally {
          mine.temps = mine.temps.filter((x) => x !== it);
          mine.uploads--;
          if (ed === mine) { renderGallery(); changed(); }
        }
      }
      if (ok && ed === mine) toast(ok === 1 ? 'Foto añadida.' : `${ok} fotos añadidas.`);
    }

    /* ----- vista previa ----- */
    function fechaPost(d) {
      const iso = d.publicado_at || (d.publicado ? new Date().toISOString() : null);
      return iso ? cap(DTF.long.format(new Date(iso))) : 'Borrador';
    }
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

    function updatePreview() {
      if (!ed) return;
      const d = ed.draft;
      const box = $('#pe-preview');
      if (!box) return;
      if (previewTab === 'post') {
        box.innerHTML = `<article class="pv-post">
          ${d.portada ? `<img class="pv-cover" src="${esc(d.portada)}" alt="" width="800" height="500">` : '<div class="pv-cover pv-cover-empty"><img src="/img/logo-alma-emblema.webp" alt="" width="72" height="72"></div>'}
          <div class="pv-in">
            <div class="pv-meta">${d.etiqueta ? `<span class="tag">${esc(d.etiqueta)}</span>` : ''}<span>${esc(fechaPost(d))}</span>${d.destacado ? '<span class="chip chip-gold">Destacado</span>' : ''}</div>
            <h2>${esc(d.titulo || 'El título del post')}</h2>
            ${d.resumen ? `<p class="pv-lead">${esc(d.resumen)}</p>` : ''}
            <div class="pv-body">${toHtml(d.cuerpo) || '<p class="pv-ph">Aquí saldrá el texto del post.</p>'}</div>
            ${d.fotos.length ? `<div class="pv-gal">${d.fotos.map((u) => `<img src="${esc(u)}" alt="" width="300" height="300" loading="lazy">`).join('')}</div>` : ''}
            ${d.boton_texto && d.boton_url ? `<span class="pv-btn">${esc(d.boton_texto)}</span>` : ''}
          </div>
        </article>`;
      } else {
        box.innerHTML = `<div class="phone${d.popup ? '' : ' phone-off'}">
          <div class="phone-screen">
            <div class="phone-site" aria-hidden="true"><img src="/img/logo-alma-oscuro.webp" alt="" width="120" height="60"><i></i><i></i><i class="short"></i><i></i><i class="short"></i></div>
            <div class="phone-dim"></div>
            <div class="pop">
              <span class="pop-x" aria-hidden="true">${icon('x')}</span>
              ${d.portada ? `<img src="${esc(d.portada)}" alt="" width="400" height="250">` : '<div class="pop-noimg"><img src="/img/logo-alma-emblema.webp" alt="" width="56" height="56"></div>'}
              <div class="pop-in">
                ${d.etiqueta ? `<span class="tag">${esc(d.etiqueta)}</span>` : ''}
                <h3>${esc(d.titulo || 'El título del post')}</h3>
                <p>${esc(d.resumen || 'El resumen sale aquí. Escribe una o dos frases que den ganas de entrar.')}</p>
                <span class="pop-btns"><span class="pv-btn">Leer más</span>${d.boton_texto && d.boton_url ? `<span class="pv-btn pv-btn-alt">${esc(d.boton_texto)}</span>` : ''}</span>
              </div>
            </div>
          </div>
        </div>
        <p class="hint center">${d.popup ? 'Así sale al entrar en la web desde el móvil.' : 'El pop-up está apagado. Actívalo en «Dónde se ve».'}</p>`;
      }
    }

    /* ----- guardar y borrar ----- */
    async function save() {
      if (!ed || saving) return;
      const mine = ed;
      const d = mine.draft;
      if (mine.uploads > 0) { toast('Espera a que terminen de subir las fotos.', { type: 'info' }); return; }
      if (!d.titulo.trim()) { const t = $('#pe-titulo'); t.classList.add('invalid'); t.focus(); toast('Ponle un título al post.', { type: 'error' }); return; }
      if (!d.slug) d.slug = slugify(d.titulo) || 'post-' + Date.now().toString(36);
      d.slug = d.slug.replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-');
      $('#pe-slug').value = d.slug;
      if (!SLUG_OK.test(d.slug)) { const s = $('#pe-slug'); s.classList.add('invalid'); s.focus(); toast('La dirección solo puede tener letras sin acentos, números y guiones.', { type: 'error' }); return; }
      if (!checkBtn()) { $('#pe-burl').focus(); toast($('#pe-burl-err').textContent, { type: 'error' }); return; }

      if (d.popup && !d.publicado) {
        const r = await ask({
          title: 'El pop-up solo sale si el post está publicado',
          text: '¿Lo publicamos ya para que salga en la web?',
          options: [{ value: 'draft', label: 'Guardar sin publicar', kind: 'ghost' }, { value: 'pub', label: 'Publicar y guardar', kind: 'primary' }]
        });
        if (!r) return;
        if (r === 'pub') { d.publicado = true; const s = $('#pe-pub'); if (s) s.checked = true; renderVis(); }
      }
      let apagar = [];
      if (d.popup && d.publicado) {
        const otros = (posts || []).filter((p) => p.id !== d.id && popupVivo(p));
        if (otros.length) {
          const r = await ask({
            title: 'Ya hay otro pop-up activo',
            text: `«${otros[0].titulo}» también sale como pop-up. Solo sale un pop-up a la vez: el más reciente. ¿Apagamos el otro?`,
            options: [{ value: '', label: 'Cancelar', kind: 'ghost' }, { value: 'keep', label: 'Dejar los dos', kind: 'soft' }, { value: 'off', label: 'Apagar el otro', kind: 'primary' }]
          });
          if (!r) return;
          if (r === 'off') apagar = otros;
        }
      }

      const payload = Object.assign({ id: d.id || null }, norm(d));
      payload.publicado_at = d.publicado ? (d.publicado_at || new Date().toISOString()) : (d.publicado_at || null);
      saving = true;
      updateDirty();
      const btn = $('#pe-save');
      btn.classList.add('loading');
      btn.disabled = true;
      const wasPub = !!(mine.orig && mine.orig.publicado);
      try {
        const row = await db.savePost(payload);
        mine.orig = JSON.parse(JSON.stringify(row));
        Object.assign(d, JSON.parse(JSON.stringify(row)));
        mine.slugTouched = true;
        if (posts) { const i = posts.findIndex((p) => p.id === row.id); if (i >= 0) posts[i] = row; else posts.unshift(row); }
        if (location.hash !== '#blog/' + row.id && ed === mine) history.replaceState(null, '', '#blog/' + row.id);
        toast(!row.publicado ? 'Borrador guardado. Solo lo ves tú.' : row.popup ? 'Publicado. Sale como pop-up al entrar en la web.' : wasPub ? 'Cambios guardados en la web.' : 'Publicado en el blog.');
        for (const o of apagar) {
          try {
            const r2 = await db.savePost(Object.assign({}, o, { popup: false }));
            const i = posts.findIndex((p) => p.id === r2.id);
            if (i >= 0) posts[i] = r2;
          } catch (e) { handleError(e); }
        }
        if (apagar.length) toast(`Pop-up apagado en «${apagar[0].titulo}».`, { type: 'info' });
        if (ed === mine) {
          const h = $('#h-blog');
          if (h) h.textContent = 'Editar post';
          if (!$('#pe-del')) {
            const del = document.createElement('button');
            del.type = 'button'; del.className = 'btn btn-ghost btn-danger-text'; del.id = 'pe-del';
            del.innerHTML = `${icon('trash')}Borrar este post`;
            del.addEventListener('click', remove);
            $('.editor-foot', root).appendChild(del);
          }
          renderVis();
        }
      } catch (e) {
        handleError(e, save);
      } finally {
        saving = false;
        btn.classList.remove('loading');
        updateDirty();
      }
    }

    async function remove() {
      if (!ed || !ed.orig) return;
      const p = ed.orig;
      const r = await ask({
        title: `¿Borrar «${p.titulo}»?`,
        text: p.publicado ? 'Desaparecerá de la web y no se puede deshacer.' : 'No se puede deshacer.',
        options: [{ value: '', label: 'Cancelar', kind: 'ghost' }, { value: 'ok', label: 'Borrar post', kind: 'danger' }]
      });
      if (r !== 'ok') return;
      const btn = $('#pe-del');
      if (btn) { btn.disabled = true; btn.classList.add('loading'); }
      try {
        await db.deletePost(p);
        posts = (posts || []).filter((x) => x.id !== p.id);
        ed = null;
        setNavDot(false);
        bar.update({ dirty: false });
        toast('Post borrado.');
        location.hash = 'blog';
      } catch (e) {
        handleError(e, remove);
        if (btn) { btn.disabled = false; btn.classList.remove('loading'); }
      }
    }

    return { route, refresh, isDirty, discard, save: () => { if (ed) save(); } };
  }

  PanelBlog.toHtml = toHtml;
  PanelBlog.slugify = slugify;
  PanelBlog.compress = compress;
  window.PanelBlog = PanelBlog;
})();
