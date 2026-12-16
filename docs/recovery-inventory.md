> **Archivo histórico.** Este documento describe la recuperación y la migración originales de Campus. Para una instalación nueva consulta [Instalación](instalacion.md) y [Despliegue](despliegue.md).

# Recovery inventory — campus admin line

Rama: `recover/campus-admin` (creada desde `main` @ `dc103ed`).
Referencia: producción `https://campus.eztram.co`, bundle `assets/index-DJjW6gkj.js`
(588 KB, un solo chunk), `assets/index-DodQOGbp.css`, `sw.js` con `campus-shell-v11`.

Fuente de este inventario: **solo el bundle público y `sw.js`** (GET anónimo).
No se observaron respuestas autenticadas: este equipo no tiene sesión en producción.
Todo DTO de respuesta listado abajo se infiere de los normalizadores del bundle;
los payloads de escritura se citan tal como el bundle los construye y siguen
marcados **CONTRACT REQUIRED** hasta contrastarlos con
`eztram-web-api/docs/campus-api-contract.md`.

## 1. Rutas de producción

Miembro:

| Ruta | En `main` |
|---|---|
| `/`, `/inicio`, `/horario`, `/calendario` | sí |
| `/asignaciones`, `/asignaciones/:id` | sí |
| `/estudiantes`, `/galeria`, `/notificaciones`, `/cuenta` | sí |
| `/transparencia`, `/transparencia/aportes`, `/transparencia/aportes/:slug`, `/transparencia/gastos` | sí |
| `/legal`, `/legal/cookies`, `/legal/privacidad`, `/legal/terminos` | sí |
| `/aportes`, `/aportes/:collectionId`, `/aportes/ventas/:saleId` | **no** |
| `/asistente` | **no** |

Administración (anidadas bajo `/administrar`), ninguna está en `main`:

```
/administrar
asignaciones · asignaciones/nueva · asignaciones/:assignmentId · asignaciones/:assignmentId/editar
tesoreria · tesoreria/nueva · tesoreria/:collectionId · tesoreria/aporte · tesoreria/gasto
tesoreria/ventas/nueva · tesoreria/ventas/:saleId
acceso · acceso/nuevo · acceso/:grantId · acceso/:grantId/editar
configuracion · ia
```

No existen en producción: `/tareas`, `/materias` (las tareas viven en `/asignaciones`).
Módulos listados en el home admin sin ruta propia en el bundle: Horario, Calendario,
Estudiantes, Materias, Notificaciones (enlazan a `/administrar/<key>` y caen en `*`).

## 2. Módulos admin (home `/administrar`)

| key | label | visible si |
|---|---|---|
| asignaciones | Asignaciones | admin any `assignments.{view,create,edit,delete}` |
| tesoreria | Tesorería | (`features.collections` ∧ `collections.view`) ∨ (`features.transparency` ∧ any `transparency.view`/`sales.view`) |
| horario | Horario | any `schedule.{view,manage}` |
| calendario | Calendario | any `calendar.{view,manage}` |
| estudiantes | Estudiantes | any `students.{view,manage}` |
| materias | Materias | any `subjects.{view,manage}` |
| notificaciones | Notificaciones | `features.notifications` ∧ any `notifications.{view,send}` |
| ia | IA | `settings.view` ∨ canUseAdminAI |
| acceso | Acceso | any `access.{view,manage}` |
| configuracion | Configuración | any `settings.{view,manage}` |

`featureEnabled(key)` = `features[key] !== false`. Los permisos aceptan comodín `x.*`.

## 3. Permisos (`admin_permissions` / `permissions`)

```
campus.access.{view,manage}
campus.ai.{use,admin}
campus.assignments.{view,create,edit,delete}
campus.calendar.{view,manage}
campus.collections.{view,manage}   campus.collections.payments.manage
campus.courses.{view,manage}
campus.gallery.manage
campus.notifications.{view,send}
campus.resources.{upload,delete}
campus.sales.{view,manage}
campus.schedule.{view,manage}
campus.settings.{view,manage}
campus.students.{view,manage}
campus.subjects.{view,manage}
campus.transparency.{view,manage}
```

## 4. Features

`ai`, `collections`, `transparency`, `notifications` (lectura vía `features[key]`).
`ai` además se combina con `membership.ai.{member,admin}`.

## 5. Endpoints

Same-origin BFF (no está en `functions/` de `main`; **CONTRACT REQUIRED** sobre quién lo sirve):

Cuenta / contexto:
- `GET /api/account/me`, `GET /api/account/context`, `GET /api/account/summary`
- `GET /api/account/courses/:id` (+ `/treasury`, `/collections`, `/collections/:id`, `/sales`, `/sales/:id`)
- `POST /api/account/courses/:id/ai/chat`
- `GET /api/account/assignments/progress?ids=`, `GET .../completed?page&limit`, `POST|DELETE .../:id/complete`
- `GET /auth/login?returnTo=`, `POST /auth/logout` body `{endpoint}` o `{subscription_id}`

Académico (`/api/academic/courses/:id/...`): `assignments`, `assignments/:id`, `calendar?from&to`,
`now`, `schedule?date`, `students`, `subjects`.

Admin (`/api/campus-admin`):

| Método | Ruta |
|---|---|
| GET/PATCH | `/courses/:id`, `/courses/:id/settings` |
| GET | `/courses/:id/treasury`, `/courses/:id/activity?limit=` |
| GET/POST | `/courses/:id/collections[?status=]` |
| GET/PATCH | `/courses/:id/collections/:cid` |
| POST | `.../collections/:cid/participants`, `.../reminders/send-now` |
| POST/PATCH | `.../payments/:sid/{mark-paid,mark-partial,mark-pending,mark-exempt}`, `PATCH .../payments/:sid` |
| GET/POST | `/courses/:id/transparency/fund-sources` |
| POST | `/courses/:id/transparency/expenses` |
| GET/POST | `/courses/:id/sales[?status=]`; GET/PATCH `/sales/:sid` |
| POST/PATCH | `/sales/:sid/tiers[/:tid]` |
| POST | `/sales/:sid/transactions`, `/sales/:sid/transactions/:tid/void` |
| GET/POST/PATCH/DELETE | `/courses/:id/assignments[/:aid]`, `POST|DELETE .../resources[/:rid]` |
| POST | `/courses/:id/change-sets/:csid/{apply,discard}` |
| POST | `/courses/:id/notifications`, `/chat` |
| POST | `/uploads/presign`, `/uploads/:uid/complete` (purposes: `assignment`, `expense_receipt`) |
| GET/POST/PATCH | `/access/grants[/:gid]`, `POST /access/grants/:gid/revoke` |
| GET | `/access/roles?…`, `/access/permissions?…` |

Público (`API_URL`): `/public/transparency`, `/contributions[/:slug]`, `/expenses`,
`/public/push/config`, `/public/push/subscriptions[/:id]`.

**No hay GET admin de lista de gastos.** El DTO `/treasury` solo trae
`currency, received_total_cents, spent_total_cents, available_cents, open_collections`.
La sección "Movimientos" de Tesorería solo tiene enlaces "Registrar aporte" / "Registrar gasto".

## 6. Faltante en `main`

Account context multi-curso (`memberships`, `default_course_id`, `active-course:<user>`),
capabilities (`Vo`), admin shell y 10 módulos, Tesorería (hojas de cobro, pagos,
recordatorios, aportes, gastos con comprobante), Ventas (tiers, transacciones, void,
archive), Acceso (grants, roles, permisos), Configuración, IA admin y Asistente,
ChangeSets, uploads presign, actividad, `/aportes` member-side, push linking y logout
seguro, mapa de errores humanos (`feature_disabled`, `scope_denied`,
`collection_funds_in_use`, `sale_funds_in_use`, `rate_limit_exceeded`, …), y los
BFF same-origin `/api/account`, `/api/campus-admin`, `/auth/*`.

## 7. Arquitectura propuesta

```
src/account/      context.js (normalizers), AccountContext.jsx, capabilities.js, permissions.js
src/admin/        AdminShell.jsx, modules.js, api/{client,treasury,collections,sales,access,assignments,uploads,settings}.js
src/admin/pages/  Home, Assignments*, Treasury*, Collections*, Sales*, Access*, Settings, AI
src/member/       ContributionsPage (/aportes), SaleDetail, CollectionDetail
src/errors.js     mapa código → copy humano
src/offline/      IndexedDB namespaced (user + course)
```

Un cliente HTTP único con `signal`, sobre `{data}` y `{error:{code,details}}`; todo
query keyed por `courseId`.

## 8. Orden de reconstrucción

1. Course context + capabilities + admin shell (solo lectura).
2. Tesorería lectura (`/treasury`, collections list/detail) + `/aportes` lectura.
3. Asignaciones admin.
4. Acceso.
5. Mutaciones de Tesorería y hojas de cobro, recordatorios.
6. Ventas.
7. Push + logout seguro, offline.
8. Configuración, IA, actividad.

## 9. Riesgos

- Sin contrato backend en este equipo: todo payload de escritura es CONTRACT REQUIRED.
- Sin respuestas autenticadas observadas: shapes de lectura inferidos del bundle.
- El BFF same-origin no está en el repo; si también se perdió, el front recuperado no funciona en local.
- Este equipo no tiene Node: no se puede correr `npm test` ni `npm run build`.
- Sin credenciales de GitHub: la rama no se puede pushear.
- La release citada varía (`20261117T192228Z` vs `20261117T213327Z`); ambas reportan `campus-shell-v11`.

## Estado de la recuperación

| Área | Estado |
|---|---|
| `styles.css` | Recuperado del CSS de producción. Compila al mismo archivo que producción. Se añadieron estilos solo para la lista de gastos de Tesorería. |
| Contexto de curso, permisos, multi-curso | Recuperado. |
| Shell `/administrar`, inicio, actividad | Recuperado. |
| Tesorería, hojas de cobro, recordatorios | Recuperado. |
| Ventas (opciones, registro idempotente, anular, cerrar, archivar) | Recuperado. |
| Tesorería → Movimientos: lista de gastos | Nuevo (no existía en producción). Lee `GET /api/campus-admin/courses/:id/transparency/expenses` (por curso, permiso `campus.transparency.view`). |
| Asignaciones admin, recursos, IA para crear | Recuperado. |
| Acceso (grants, presets, personalizados) | Recuperado. |
| IA (ajustes + chat administrativo), Configuración | Recuperado. |
| `/aportes`, `/aportes/:id`, `/aportes/ventas/:id` | Recuperado. |
| `/asistente` y navegación con Asistente | Recuperado. |
| Vinculación push, Cuenta → Notificaciones, logout seguro | Recuperado. |
| Páginas académicas por curso activo | Recuperado. |
| Service worker | `campus-shell-v11`, igual que producción. Subir versión al desplegar. |

Pendiente de confirmar contra `campus-api-contract.md`: todos los payloads de escritura
(tomados de cómo los arma el bundle de producción) y el intermediario same-origin que
sirve `/api/account`, `/api/campus-admin`, `/auth/*` y `/api/academic` en producción.

## 10. Primer milestone sin inventar contratos

**M1 — course context + capabilities + admin shell (solo lectura)**, con los campos
de `GET /api/account/context` tal como los normaliza el bundle
(`memberships[].{course, organization, membership, permissions, admin_permissions,
scopes, features, ai, settings}`, `default_course_id`, `default_organization_id`)
y la tabla de visibilidad de módulos de la sección 2. Requiere confirmar ese DTO
en el contrato antes de commitear.
