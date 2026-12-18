# The Cube — cocina venezolana en Tarragona

Web de The Cube Day, The Cube Fusion y The Cube de la Font: carta, reservas y pedidos a domicilio.

Sitio estático (HTML, CSS y JS sin build), desplegado en Vercel: https://the-cube-tarragona.vercel.app

## Estructura

| Archivo | Qué hace |
|---|---|
| `index.html` | Pantalla de carga; arranca `boot.js` |
| `boot.js` | Carga `body.html`, estilos y scripts con barra de progreso |
| `body.html` | Contenido de la home (paneles con scroll horizontal) |
| `styles.css` | Estilos de la home |
| `app.js` | Lógica e interacciones de la home (intro, scroll, dock, WebGL) |
| `menu.js` | Datos de la carta: platos, precios y descripciones |
| `rounded-box.js` | Geometría auxiliar para el cubo 3D |
| `carta.html` / `carta.css` / `carta.js` | Página de la carta |
| `vercel.json` | URLs limpias, cabeceras de caché y la ruta corta `/ruleta` (la del QR) |
| `img/` | Fotos y logos en WebP (logos de marca: `logo-*.webp`) |
| `img/carta/` | Fotos **provisionales** de la carta y fondo de selva (Unsplash, uso libre). Sustituir por fotos propias cuando las haya, con el mismo nombre |
| `vid/` | Vídeos de los tres locales |
| `qr/` | QR de la ruleta para imprimir (PNG y SVG) → `/ruleta` |

## Cambiar la carta (cada mes)

Todos los platos y precios están en `menu.js` (`window.MENU`): categorías → grupos → platos.
Cada plato es `{ n: nombre, p: precio, d: descripción, img: foto en img/ sin extensión, g: icono, veg, vegan }`.
Si renombras o quitas un plato que sale destacado en la home, cambia también su nombre en `app.js`
(busca el nombre antiguo entre comillas). Para volver a una carta anterior, recupera `menu.js` de un commit anterior.

## Opciones, extras e idiomas de la carta

- Opciones de cada plato en `menu.js`, campo `opts`: `one` (elegir una; si la opción lleva `p`, es el precio del plato),
  `many` (extras; `add` se suma) y `pick` (elegir exactamente `n`, p. ej. 2 sabores de mini arepas).
- Precios sincronizados con la carta oficial de Revo (cubeworld.revosolo.works). Vinos, cervezas y cócteles no salen ahí: mantienen el precio anterior.
- "Crea tu propia arepa": ingredientes y precios en `carta.js` (constante `ING`, base 10 €).
- Traducciones en `carta-i18n.js`: `window.I18N[idioma]["texto en español"]`. Si cambias un texto en español, añade su traducción
  o se mostrará en español. Idiomas: es, en, ca, fr, de, it (`carta.html?lang=en` fuerza uno).
- Fotos de producto en `img/carta/p/` (las de licencia CC se citan en el pie de la carta).

## Colores de cada local

En `styles.css`, reglas `.loc-day`, `.loc-fusion` y `.loc-font` (sacados de las guías de marca).

## Desarrollo local

Cualquier servidor estático vale, por ejemplo:

```
python -m http.server 5173
```

## Despliegue

El proyecto de Vercel (`the-cube-tarragona`) está conectado a este repo:

- Cada push a `main` publica la web en producción automáticamente.
- Cualquier otra rama o pull request genera una URL de preview para revisar antes de fusionar.

No hace falta desplegar a mano. Para cambios grandes, trabaja en una rama y abre un pull request.

## Carta sola para el QR de mesa (`carta-solo/`)

- Dirección: https://thecube-carta.vercel.app (QR en `qr/carta-qr.png` y `qr/carta-qr.svg`).
- Es otro proyecto de Vercel (`thecube-carta`) conectado a este mismo repo, con *Root Directory* `carta-solo`. En cada push, `carta-solo/build.mjs` copia la carta (`carta.html`, `carta.js`, `carta.css`, `carta-i18n.js`, `menu.js`, `img/`) a `dist/` y publica solo eso: los archivos de la web principal no se suben, y cualquier ruta de esa dirección muestra la carta.
- `window.CARTA_SOLO = true` quita el enlace del emblema, el "Volver a la web" y "Crea tu propia arepa".
- Los precios salen del mismo `menu.js`: cambiar un precio cambia las dos cartas.
