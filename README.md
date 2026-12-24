# The Cube — cocina venezolana en Tarragona

Web de The Cube Day, The Cube Fusion y The Cube de la Font: carta, reservas y pedidos a domicilio.

Sitio estático (HTML, CSS y JS), desplegado en Vercel: https://the-cube-tarragona.vercel.app
Carta del QR de mesa (proyecto aparte): https://thecube-carta.vercel.app

## Estructura

```
main/              Portada (la home)
  index.html       Pantalla de carga; arranca boot.js
  boot.js          Carga body.html, estilos y scripts con barra de progreso
  body.html        Contenido de la portada (paneles con scroll horizontal)
  styles.css       Estilos de la portada
  app.js           Lógica de la portada (intro, scroll, cubo 3D, Tu mesa...)
  faq.js, rounded-box.js
  cube-config.js   Conexión con Supabase (URL y clave pública)
  popup.js         Pop-up del post marcado en el panel
  ruleta/
    ruleta.js      La ruleta (premios por defecto; si hay Supabase, los del panel y la tirada la decide el servidor)
  blog/            Blog: /blog y /blog/<post>
admin/             Panel de Quim (/admin): reservas (agenda), carta, ruleta, juegos, códigos, blog y pop-up
supabase/          Base de datos: schema.sql (ruleta, blog) y reservas.sql (reservas, códigos manuales)
cartas/            La carta
  carta.html, carta.css, carta.js   Página /carta (idiomas, opciones, Tu mesa, Crea tu arepa)
  carta-datos.js   Trae la carta que Quim edita en el panel, en directo
  menu.js          Respaldo de la carta por si la base no responde
  carta-i18n.js    Traducciones (EN, CA, FR, DE, IT)
  qr-mesa/         Carta del QR de mesa: build propio, sin enlaces a la web ni creador de arepas
reservas/          Página /reservas: formulario por pasos contra Supabase (reservar, disponibilidad)
assets/            Compartido: img/ (fotos y logos), vid/ (vídeos), qr/ (QR imprimibles)
scripts/build.mjs  Monta la web en dist/ para Vercel
vercel.json        Build, URLs limpias, caché y la ruta corta /ruleta
```

Las carpetas solo ordenan el código: al publicar, `scripts/build.mjs` lo junta todo en la raíz,
así que las direcciones no cambian (`/`, `/carta`, `/img/...`). El build falla si dos carpetas tienen un archivo con el mismo nombre.

Para probar en local: `node scripts/build.mjs` y servir `dist/` (por ejemplo `python -m http.server -d dist`).

## Trabajar dos personas a la vez (sin conflictos de merge)

Un conflicto aparece cuando dos personas cambian **las mismas líneas del mismo archivo**, esté en la carpeta que esté. Para evitarlo:

1. **Una rama por tarea**, nunca directamente en `main`: `git switch -c ruleta-premios`.
   Al terminar, Pull Request a `main`. Vercel publica cada rama en una URL de vista previa para revisarla antes.
2. **Antes de empezar y antes de abrir el PR**: `git pull --rebase origin main`. Ramas cortas, PR pequeños.
3. **Repartir por carpeta**: si uno está con `main/` (portada o ruleta) y el otro con `cartas/`, no se pisan.
4. `cartas/menu.js` y `cartas/carta-i18n.js` tienen un dato por línea: dos personas pueden cambiar platos distintos a la vez.
   Si los generas con un script, mantén el formato (`JSON.stringify(datos, null, 2)`).
5. `main/app.js` está minificado (pocas líneas muy largas): cualquier cambio de dos personas a la vez choca.
   Avisa antes de tocarlo. La ruleta ya está fuera, en `main/ruleta/ruleta.js`.
6. `.gitattributes` fija los finales de línea (LF), así Windows y Mac no generan cambios falsos en archivos enteros.

## Cambiar la carta

**La carta se edita en el panel: `/admin` → Carta** (platos, precios, fotos, opciones, apartados y traducciones). Se guarda en Supabase
(`supabase/carta.sql`) y sale en `/carta`, en la del QR, en la portada y en domicilio en unos segundos, sin publicar nada.

- `cartas/carta-datos.js` trae esa carta, la guarda en el móvil y mira cada 10 s si ha cambiado (`carta_version`). Avisa con el evento `cube:carta`.
- `cartas/menu.js` es solo el **respaldo** por si la base no responde: cambiar un plato ahí ya no lo cambia en la web.
  Las 4 secciones (nombre, frase y nota) sí salen de ese archivo.
- Instalar en una base nueva: `schema.sql`, `carta.sql` y, en el panel → Carta, el botón "Cargar la carta actual" (o `carta-inicial.sql`, que mete lo mismo).
- Los platos destacados de la portada se buscan por nombre en `main/app.js`: si Quim renombra uno, deja de salir ahí hasta cambiarlo.

## Opciones, extras e idiomas de la carta

- Opciones de cada plato: `one` (elegir una; si la opción lleva `p`, es el precio del plato), `many` (extras; `add` se suma)
  y `pick` (elegir exactamente `n`, p. ej. 2 sabores de mini arepas).
- "Crea tu propia arepa": ingredientes y precios en `cartas/carta.js` (constante `ING`, base 10 €).
- Traducciones: `window.I18N[idioma]["texto en español"]`. Los textos fijos de la página, en `cartas/carta-i18n.js`; los de los platos,
  además, en la tabla `carta_textos` (manda sobre el archivo; `''` = se deja en español). El panel traduce solo lo que falte con MyMemory.
- Fotos: las de siempre en `assets/img/carta/p/` (las de licencia CC se citan en el pie de la carta); las que sube Quim, en el bucket `carta`.

## Colores de cada local

En `main/styles.css`, reglas `.loc-day`, `.loc-fusion` y `.loc-font` (sacados de las guías de marca).

## Desarrollo local

Monta la web y sírvela con cualquier servidor estático:

```
node scripts/build.mjs
python -m http.server 5173 -d dist
```

(El servidor de Python no entiende `/carta` sin `.html`; usa `/carta.html`. En Vercel funcionan las dos.)

## Despliegue

Los dos proyectos de Vercel (`the-cube-tarragona` y `thecube-carta`) están en el equipo **PymeWebTeam** (plan Pro) y conectados a este repo:

- Cada push a `main` publica la web en producción automáticamente.
- Cualquier otra rama o pull request genera una URL de preview para revisar antes de fusionar.

No hace falta desplegar a mano. Para cambios grandes, trabaja en una rama y abre un pull request.

## Carta sola para el QR de mesa (`cartas/qr-mesa/`)

- Dirección: https://thecube-carta.vercel.app (QR en `assets/qr/carta-qr.png` y `assets/qr/carta-qr.svg`).
- Es otro proyecto de Vercel (`thecube-carta`) conectado a este mismo repo, con *Root Directory* `cartas/qr-mesa`. En cada push, `cartas/qr-mesa/build.mjs` copia la carta (`carta.html`, `carta.js`, `carta.css`, `carta-i18n.js`, `menu.js` y `assets/img/`) a `dist/` y publica solo eso: los archivos de la web principal no se suben, y cualquier ruta de esa dirección muestra la carta.
- `window.CARTA_SOLO = true` quita el enlace del emblema, el "Volver a la web" y "Crea tu propia arepa".
- Los precios salen del mismo `menu.js`: cambiar un precio cambia las dos cartas.
