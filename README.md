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
| `menu.js` | Menú a pantalla completa |
| `rounded-box.js` | Geometría auxiliar para el cubo 3D |
| `carta.html` / `carta.css` / `carta.js` | Página de la carta |
| `vercel.json` | URLs limpias y cabeceras de caché |

## Desarrollo local

Cualquier servidor estático vale, por ejemplo:

```
npx serve .
```

## Despliegue

El proyecto de Vercel (`the-cube-tarragona`) está conectado a este repo:

- Cada push a `main` publica la web en producción automáticamente.
- Cualquier otra rama o pull request genera una URL de preview para revisar antes de fusionar.

No hace falta desplegar a mano. Para cambios grandes, trabaja en una rama y abre un pull request.
