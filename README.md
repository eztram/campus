# Campus

Aplicación privada del Taller de Electrónica de ITESA 5to A.

Dominio de producción: `https://campus.eztram.co`. La configuración de Wrangler
usa el nombre `campus` y despliega `dist` como proyecto de Pages.

## Desarrollo

```sh
npm install
npm run dev
```

La URL de la API se configura con `VITE_CAMPUS_API_URL`. Consulta `.env.example`.

## Verificación

```sh
npm test
npm run build
```

El archivo `public/_redirects` configura el fallback de las rutas del SPA en
plataformas compatibles, como Cloudflare Pages y Netlify.

## Galería en Cloudflare Pages

La galería obtiene su contenido del binding R2 `CAMPUS_BUCKET`. En el proyecto de
Pages, configura el binding desde **Settings > Bindings > Add > R2 bucket**:

- Variable name: `CAMPUS_BUCKET`
- Bucket recomendado: `campus-bucket`

Durante la migración, las Functions todavía aceptan `ELO_BUCKET` como fallback
para no interrumpir la galería ni los materiales antes de renombrar el binding.

Después, vuelve a desplegar el proyecto. Las fotografías se leen únicamente de
la carpeta `gallery/` del bucket.

Para subir una fotografía de prueba con Wrangler autenticado:

```sh
npx wrangler r2 object put campus-bucket/gallery/001.jpg --file ./001.jpg --content-type image/jpeg --remote
```

La fotografía aparecerá automáticamente en `/galeria`.

Los archivos públicos de asignaciones se leen del prefijo `assignments/`
mediante `/media/assignments/*`, usando el mismo binding R2. El resto del bucket
no queda expuesto.

## Sección académica

Las rutas `/horario`, `/calendario`, `/asignaciones` y `/asignaciones/:id` consumen los
endpoints públicos configurados mediante `VITE_CAMPUS_API_URL`. Las fechas se
interpretan y presentan usando la zona horaria `America/Santo_Domingo`.

`/horario` reúne las vistas diaria, semanal y mensual. `/calendario` se conserva
como redirección compatible hacia la vista mensual.

En desarrollo, Vite utiliza un proxy local hacia esa API porque el CORS público
está limitado al dominio de producción.

## PWA y Web Push

Campus incluye manifest, iconos y un Service Worker registrable desde `/sw.js`.
El Service Worker conserva solamente el shell y los assets estáticos; no
intercepta `/api`, `/media`, el proxy `/campus-api` ni peticiones a la API remota.

La ruta `/notificaciones` usa este contrato público, sin login:

- `GET /public/push/config`: devuelve `vapid_public_key`.
- `POST /public/push/subscriptions`: registra `{ subscription, preferences }`
  y devuelve `{ id, management_token }`.
- `GET /public/push/subscriptions/:id`: devuelve las preferencias actuales.
- `PATCH /public/push/subscriptions/:id`: actualiza `{ preferences }`.
- `DELETE /public/push/subscriptions/:id`: elimina la suscripción.

Las tres operaciones sobre `:id` envían el token recibido como
`Authorization: Bearer <management_token>`. El navegador almacena solamente
ese identificador y token de gestión; la clave VAPID privada nunca forma parte
del frontend.

## Acceso privado

Toda la interfaz está protegida por la sesión del BFF first-party de Campus. Antes
de renderizar una ruta, el frontend consulta `GET /api/account/me`; sin una
sesión válida muestra únicamente la entrada con Google. No se almacenan tokens
de Google o de sesión en el navegador.

Todas las peticiones privadas incluyen la cookie de sesión con
`credentials: include` y usan `cache: no-store`:

- `GET /api/account/me`
- `GET /api/account/context`
- `GET /api/account/students`
- `GET /api/account/assignments/progress?ids=...`
- `POST /api/account/assignments/:id/complete`
- `DELETE /api/account/assignments/:id/complete`
- `GET /api/account/assignments/completed?page=...&limit=...`
- `GET /api/account/summary`
- `POST /auth/logout`

El login navega a `/auth/login?returnTo=...`. OAuth, el handoff y la cookie
HttpOnly se gestionan en el BFF; el frontend no recibe ni persiste tokens de
Google o de sesión. El directorio de estudiantes conserva en memoria solamente
el número de lista y los nombres necesarios para mostrarlo; no guarda el roster
en `localStorage`. El progreso personal se combina solamente en memoria con las
asignaciones.

### Contrato de autenticacion

Aunque la marca y las lecturas academicas usan Campus, el contrato interno de
autenticacion conserva por compatibilidad `app=elo`, la cookie
`__Host-elo_account`, el intercambio `/elo/v1/auth/session/exchange` y el header
privado `X-Elo-Bff-Secret`. Esos nombres no deben migrarse a `campus`. Las
lecturas academicas si se reenvian a `/campus/v1/public/*` mediante las rutas
same-origin `/api/academic/*`.

Un `401` de `/api/account/*` invalida la sesion local. En cambio, un `401`
aislado de `/api/academic/*` se muestra como un fallo academico y no contradice
por si solo una sesion ya confirmada por `/api/account/me`.
