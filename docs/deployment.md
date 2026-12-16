> **Archivo histórico.** Este documento describe la recuperación y la migración originales de Campus. Para una instalación nueva consulta [Instalación](instalacion.md) y [Despliegue](despliegue.md).

# Despliegue de eztram Campus (Front)

Cadena: **GitHub → Coolify → build reproducible (Dockerfile) → health check → Campus RC / producción.**
Nada se despliega desde un build local, `scp` o `rsync` de `dist/`.

## 1. Piezas

| Pieza | Dónde | Notas |
|---|---|---|
| Código | `github.com/eztram/campus` | Rama de la RC: `recover/campus-admin`. `main` aún no se toca. |
| Build/Runtime | `Dockerfile` (multi-stage) | `node:24.14.0-alpine` → `nginx:1.28-alpine`. `npm ci` + `vite build`. |
| Static runtime | `nginx.conf` | SPA (`try_files … /index.html`), cabeceras de caché, `/healthz`. Solo sirve archivos estáticos. |
| Orquestador | Coolify 4.x en `eztramcloud-03` | Proyecto `eztram Campus` · entorno `staging` · recurso `campus-rc`. |
| Edge | nginx del host (`/etc/nginx/sites-available/campus-rc.eztram.co`) | TLS (wildcard Let's Encrypt) y enrutado BFF/estático. |
| BFF | `campus-account-bff-rc` (`127.0.0.1:3112`) | Misma base de código que el BFF de producción (`/opt/eztram/campus-edge/bff`, solo lectura), con `ELO_ORIGIN` de la RC. |
| API | `api.eztram.co` (`eztram/api`) | Compartida con producción. |
| CDN/DNS/WAF | Cloudflare (proxy, SSL **Full (strict)**) | No se usan Pages ni Workers para ejecutar el Front. |

## 2. Dominios

| Entorno | Dominio | Front (host) | BFF (host) |
|---|---|---|---|
| RC (staging) | `https://campus-rc.eztram.co` | `127.0.0.1:3119` (Coolify) | `127.0.0.1:3112` |
| Producción (hoy) | `https://campus.eztram.co` | `/var/www/campus/current` (nginx del host) | `127.0.0.1:3110` |
| Producción (futuro) | `https://campus.eztram.co` | contenedor Coolify (otro puerto) | `127.0.0.1:3110` |

El cambio de producción a Coolify es un paso aparte (cambiar solo el `location /` y los estáticos del vhost `campus.eztram.co`); **no forma parte de la RC**.

## 3. Rutas same-origin

El Front nunca habla directo con `api.eztram.co` salvo lecturas públicas legacy de transparencia y las subidas con URL firmada (`PUT`, cross-origin, permitido por CORS).
El nginx del host envía al BFF: `/auth/*`, `/api/account`, `/api/academic`, `/api/campus-admin` (`/chat` con timeouts largos), `/api/elo/public/` y `/media/assignments/`.
Cualquier otra ruta bajo `/api/`, `/auth/` o `/media/` responde `404` (no cae al SPA). Todo lo demás va al contenedor estático.
La RC añade `X-Robots-Tag: noindex, nofollow`.

## 4. Build

- Node fijado en el `Dockerfile` (`NODE_VERSION`), nginx fijado (`NGINX_VERSION`). Nada de `latest` en las imágenes base. (Las dependencias de `package.json` usan `latest` pero `package-lock.json` las fija; el build usa `npm ci`.)
- `release.json` se genera en `vite build` con `commit_sha`, `branch`, `built_at` y `service_worker_version`.
- `commit_sha` y `branch` vienen de `RELEASE_COMMIT_SHA` / `RELEASE_BRANCH_NAME`. El `Dockerfile` los toma de `SOURCE_COMMIT` y `COOLIFY_BRANCH`, que Coolify inyecta como `ARG`. **No hay que definirlos a mano**: un valor fijo no podría seguir al commit.
- Requisito en Coolify (4.7): **Configuration → Advanced → "Source commit availability" = "Available during build"** (y "Build arguments" = "Inject build args automatically", que es el valor por defecto). Si `SOURCE_COMMIT` no es un SHA de 40 hex, el build **falla** (así nunca se publica un `release.json` sin SHA).
- `npm run release:check` es la guarda para builds locales (árbol limpio y `HEAD == origin/<rama>`). No se ejecuta dentro de Coolify (clon superficial, sin estado local): allí la equivalencia es `SOURCE_COMMIT` == SHA que Coolify clonó de GitHub, y se comprueba tras el deploy (sección 7).
- El build es reproducible: los assets con hash son idénticos entre `docker build` y `vite build` del mismo commit.

## 5. Variables de entorno

El Front no necesita secretos ni variables de runtime. No se define ninguna variable `VITE_*` en producción/RC (usa `/api/*` same-origin). Los secretos viven solo en el BFF (`/etc/eztram/campus-account-bff*.env`, `root:root 0600`) y en la API.

| Dónde | Variable | Valor |
|---|---|---|
| BFF RC | `ELO_ORIGIN` | `https://campus-rc.eztram.co` |
| BFF RC | `API_BASE_URL` | `https://api.eztram.co` |
| BFF RC | `BFF_SHARED_SECRET` | el mismo que producción (no se documenta aquí) |
| API | `ELO_EXTRA_RETURN_ORIGINS` | `https://campus-rc.eztram.co` (origen exacto adicional para el login `app=elo`; producción sigue siendo el fallback) |
| API | `ELO_CORS_ORIGINS` | incluye `https://campus-rc.eztram.co` (subidas cross-origin) |

## 6. Health check

`GET /healthz` → `200 ok` (nginx del contenedor, no depende del Backend). El `Dockerfile` define `HEALTHCHECK`; en Coolify el health check HTTP usa `/healthz`.

## 7. `release.json` y verificación post-deploy

```sh
curl -s https://campus-rc.eztram.co/release.json
git ls-remote https://github.com/eztram/campus refs/heads/recover/campus-admin
```
`commit_sha` debe ser exactamente el SHA de la rama en GitHub (el log de Coolify también lo imprime) y `service_worker_version` debe ser el de `public/sw.js` (`CACHE_NAME`).

## 8. Service worker y caché

| Recurso | Cache-Control |
|---|---|
| `index.html` y rutas SPA | `no-cache, must-revalidate` |
| `sw.js`, `sw-logic.js` | `no-store` |
| `release.json` | `no-cache` |
| `/assets/*` (con hash) | `public, max-age=31536000, immutable` |
| `/icons/*`, `/images/*` | `public, max-age=86400` |
| `manifest.webmanifest` | `public, max-age=3600` |

Cada release que cambie el shell debe subir `CACHE_NAME` en `public/sw.js` (`campus-shell-vNN`). La RC actual es **v12**; producción hoy sirve v11.
Origins distintos tienen service workers, cookies (`__Host-elo_account`) y suscripciones push **independientes**.

## 9. Auto-deploy y retención

- Auto-deploy: **Advanced → Auto deploy = "Deploy on push (webhooks)"**, solo para la rama `recover/campus-admin` configurada en el recurso (los pushes a otras ramas no despliegan). Opcional: "Queued webhook deployments = Cancel when a newer push arrives".
- Retención de imágenes: **Rollback → "Images to keep" = 15** (la retención está habilitada a nivel de servidor; ~62 MB por imagen).
- El log de cada despliegue muestra repositorio, rama, commit, build, health y resultado.

## 10. Rollback

1. **Coolify:** recurso → pestaña *Rollback* → imagen anterior (`<commit>`) → *Rollback* (usa la imagen retenida; no reconstruye).
2. Verificar `https://campus-rc.eztram.co/release.json` (debe mostrar el SHA anterior) y `/healthz`.
3. Si el SW ya subió de versión, un rollback a una versión menor se recoge en la siguiente carga (el navegador compara `sw.js`).

## 11. Golden release de producción (manual)

Antes de tocar producción existe una copia inmutable de lo que sirve hoy:

- Release: `/var/www/campus/releases/20261117T213327Z` (SW `campus-shell-v11`, bundle `index-DJjW6gkj.js`).
- Backup: `/var/backups/campus-golden/campus-20261117T213327Z.tar.gz` (+ `.sha256`), fuera de cualquier ruta que Coolify limpie. Copia externa en el servidor de la API: `~/eztram-backups/campus-golden/`.
- SHA-256: `1ed321119bea1c65f185cc0f0bad55d270efa89122e59a6eb9bf8344e7265935`.

## 12. Rollback de emergencia de producción (cuando producción use Coolify)

Mientras `campus.eztram.co` siga sirviendo `/var/www/campus/current`, volver atrás es solo mover el symlink:

```sh
sudo ln -sfn /var/www/campus/releases/20261117T213327Z /var/www/campus/current   # golden v11
curl -s https://campus.eztram.co/ | grep -o 'assets/index-[^"]*'                  # debe mostrar index-DJjW6gkj.js
```
Si el golden ya no está en `releases/`, restaurarlo: `sha256sum -c` el `.tar.gz` y `sudo tar -xzf … -C /var/www/campus/releases/`.
Después de un rollback a una versión de SW anterior, los clientes con SW nuevo se actualizan en la siguiente navegación (no hay que limpiar nada a mano).

## 13. Reglas

- No mergear a `main` ni tocar `campus.eztram.co` desde esta RC.
- No mutaciones reales sobre 5to A durante el smoke: usar el curso `ZZ-SMOKE`.
- Push de la RC: usar una cuenta controlada y desactivar la suscripción al terminar (toda suscripción nueva se asocia hoy a 5to A).
