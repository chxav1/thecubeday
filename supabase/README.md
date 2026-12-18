# Supabase: panel de Quim, ruleta y blog

La web usa Supabase (plan gratuito) para tres cosas:

- **Ruleta**: premios, probabilidades, pausa y días entre tiradas (tabla `ruleta`). La tirada la decide la función `girar()`,
  que también crea el código `CUBE-XXXXX`: así los códigos no se pueden inventar y el panel los comprueba y canjea (tabla `tiradas`).
- **Blog**: posts (tabla `posts`) y sus fotos (almacenamiento `blog`). Un post con *Pop Up en la web* sale como ventana al entrar en la portada.
- **Panel** `/admin`: solo pueden escribir los usuarios de la tabla `admins` (reglas RLS en `schema.sql`).

Si `main/cube-config.js` está vacío, la web funciona como siempre (premios por defecto, sin blog) y el panel abre en modo demo.

## Puesta en marcha (una sola vez)

1. Crear el proyecto en supabase.com (región Europa). Guardar la contraseña de la base de datos en un sitio seguro.
2. **Authentication → Sign In / Providers**: desactivar *Allow new users to sign up* (nadie más puede crearse cuenta).
3. **Authentication → Users → Add user → Create new user**: el email de Quim y su contraseña, marcando *Auto Confirm User*.
4. **SQL Editor → New query**: pegar `schema.sql`, cambiar el email de la última sección por el de Quim y pulsar *Run*.
   Al final debe salir `admins = 1`.
5. **Project Settings → API**: copiar *Project URL* y la clave *anon / publishable* en `main/cube-config.js`
   (y el email de Quim en `adminEmail`). **Nunca** la clave `service_role` / *secret*.
6. Publicar (push). Entrar en `/admin` con la contraseña de Quim.

## Uso esperado del plan gratuito

Datos pequeños (premios y posts: pocos KB). Las fotos del blog se comprimen en el panel antes de subirlas (WebP, < 300 KB).
Con ~15.000 visitas al mes se estima 2–4 GB de tráfico, por debajo de los 5 GB incluidos.
Un proyecto gratuito se pausa tras 7 días **sin ninguna petición**; con la web en marcha no ocurre.
