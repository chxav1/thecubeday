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
| `carta.html` / `carta.css` / `carta.js` | Página de la carta: idiomas, opciones de cada plato, "Crea tu propia arepa", menú estudiante/trabajador y Tu mesa |
| `carta-i18n.js` | Traducciones de la carta (EN, CA, FR, DE, IT). Clave = texto en español; lo que falte sale en español |
| `vercel.json` | URLs limpias, cabeceras de caché y la ruta corta `/ruleta` (la del QR) |
| `img/` | Fotos y logos en WebP (logos de marca: `logo-*.webp`) |
| `img/carta/` | Fotos **provisionales** de la carta y fondo de selva (Unsplash, uso libre). Sustituir por fotos propias cuando las haya, con el mismo nombre |
| `vid/` | Vídeos de los tres locales |
| `qr/` | QR de la ruleta para imprimir (PNG y SVG) → `/ruleta` |

## Cambiar la carta (cada mes)

Todos los platos y precios están en `menu.js` (`window.MENU`): categorías → grupos → platos.
Cada plato es `{ n: nombre, p: precio, d: descripción, img: foto en img/ sin extensión, g: icono, veg, vegan }`,
y opcionalmente `tag` (destacado), `ch` (opciones y extras con suplemento) y `k`/`was` (los usa la portada).
El formato completo está explicado al principio de `menu.js`. Los ingredientes y precios de "Crea tu propia arepa" están en `window.AREPA_BUILDER`, al final de `menu.js`.
Si cambias un texto en español, cambia también su clave en `carta-i18n.js`.
Si renombras o quitas un plato que sale destacado en la home, cambia también su nombre en `app.js`
(busca el nombre antiguo entre comillas). Para volver a una carta anterior, recupera `menu.js` de un commit anterior.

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
