[← eztram Campus](../README.md) · [Instalación](instalacion.md) · [Despliegue](despliegue.md)

# Conectar Campus a un servidor

Este repositorio contiene la aplicación que se ejecuta en el navegador. Para trabajar con usuarios reales necesitas un servicio que gestione las sesiones y una API que guarde cursos, tareas y progreso. Pueden vivir en el mismo servidor. La [demo](demo/api.js) muestra ejemplos de respuestas para un alumno ficticio y sirve como referencia al desarrollar tu integración.

## Cómo viaja una petición

```text
Navegador → https://campus.example.org
              ├── /, /inicio, /assets/*       → interfaz React
              ├── /auth/*, /api/*, /media/*   → servidor de Campus (BFF)
              │                                  ├── servicio de identidad
              │                                  ├── API de cursos
              │                                  └── almacenamiento
              └── /p/:token                    → interfaz de hoja compartida
```

El BFF es el servidor que adapta los servicios a las rutas que consume la interfaz. Las solicitudes de cuenta, acceso y administración usan rutas relativas al origen de la página. Configura un proxy en ese origen incluso si la API académica vive en otro dominio.

## Configuración de Vite

Los valores de [src/config.js](../src/config.js) se resuelven al compilar. Las variables `VITE_*` se incluyen en el código que descarga el navegador. Guarda los secretos, las credenciales de Google y las claves privadas en el servidor.

| Variable | Uso | Desarrollo por defecto | Compilación por defecto |
| --- | --- | --- | --- |
| `VITE_CAMPUS_API_URL` | Lecturas públicas de transparencia | `/campus-api` | `https://api.eztram.co/campus/v1` |
| `VITE_CAMPUS_ACADEMIC_API_URL` | Horario, materias, calendario, tareas y estudiantes | `/campus-api/public` | `/api/academic` |

Para una instancia independiente, elige tus URL antes de compilar. Por ejemplo, con `VITE_CAMPUS_API_URL=/api/publica`, la petición de gastos será `GET /api/publica/public/transparency/expenses`. Cambiar esta variable no modifica las rutas de cuenta ni las de administración.

## Primera sesión

1. `GET /api/account/me` identifica a la persona. Sin sesión, responde con HTTP 401. Las rutas privadas mostrarán el acceso.
2. El botón de Google abre `GET /auth/login?returnTo=...`. El servidor gestiona la ida y vuelta con el proveedor, completa `/auth/callback`, establece la cookie de sesión y devuelve al usuario a una ruta local.
3. `GET /api/account/context` entrega los cursos y permisos. Campus elige el curso guardado si todavía está disponible, después el predeterminado y finalmente el primero de la lista.
4. `POST /auth/logout` cierra la sesión. Puede recibir `endpoint` o `subscription_id` para desvincular las notificaciones del dispositivo.

Ejemplo de respuesta a `GET /api/account/me` en una sesión activa.

```json
{
  "data": {
    "user": {
      "id": "demo",
      "name": "Luna Reyes",
      "email": "luna@example.org",
      "list_number": 3
    }
  }
}
```

Ejemplo mínimo de `GET /api/account/context` para el mismo usuario.

```json
{
  "data": {
    "default_course_id": "demo",
    "memberships": [
      {
        "organization": {
          "id": "escuela",
          "name": "Escuela Horizonte",
          "short_name": "Horizonte",
          "timezone": "America/Santo_Domingo"
        },
        "course": { "id": "demo", "name": "5.º A · Electrónica" },
        "membership": { "kind": "student", "is_student": true, "student_id": "demo" },
        "permissions": ["campus.view"],
        "admin_permissions": [],
        "features": { "collections": false, "transparency": false }
      }
    ]
  }
}
```

La interfaz decide qué mostrar con [las capacidades del curso](../src/admin/permissions.js). El servidor debe comprobar el acceso del usuario en cada operación. Una lista vacía de `memberships` deja la cuenta sin curso activo.

## Datos para la primera pantalla

Con la configuración de producción y el identificador anterior, las rutas académicas parten de `/api/academic/courses/demo`. El cliente de [src/api.js](../src/api.js) acepta JSON directo o dentro de `data`.

| Petición GET relativa | Contenido esperado |
| --- | --- |
| `/now` | Objeto con `today_classes`, o con `current_class` y `next_class`. |
| `/schedule?date=2026-12-16` | Lista de bloques con `subject`, `starts_at`, `ends_at` y `classroom`. |
| `/calendar?from=2026-12-16&to=2026-12-23` | Lista de entregas y eventos con `kind` y `at`. |
| `/assignments` y `/assignments/:id` | Lista de tareas y detalle de una tarea, respectivamente. |
| `/subjects` | Materias con identificador y nombre para los filtros. |
| `/students` | Directorio con `list_number` y nombres. |

Ejemplo de `GET /api/academic/courses/demo/assignments`. Los horarios de clase usan horas locales. Las entregas incluyen el desplazamiento de zona horaria.

```json
{
  "data": [
    {
      "id": "circuitos",
      "title": "Circuitos en serie",
      "subject": { "id": "2", "name": "Electrónica" },
      "type": "homework",
      "status": "pending",
      "due_at": "2026-12-17T16:00:00-04:00",
      "estimated_minutes": 30,
      "urgency_level": "URGENT"
    }
  ]
}
```

## Progreso personal

El estado de una tarea en el curso y el progreso de cada estudiante son datos distintos. En [src/account/api.js](../src/account/api.js) encontrarás las solicitudes de progreso.

| Método y ruta | Resultado |
| --- | --- |
| `GET /api/account/assignments/progress?ids=circuitos,ondas` | Lista de registros de la persona para esos identificadores. |
| `POST /api/account/assignments/:id/complete` | Recibe `{}` y devuelve el registro con `assignment_id`, `completed: true` y `completed_at`. |
| `DELETE /api/account/assignments/:id/complete` | Devuelve el registro con `completed: false`. |
| `GET /api/account/summary` | Totales `completed_total`, `completed_on_time` y `completed_late`. |
| `GET /api/account/assignments/completed?page=1&limit=25` | Historial con `items` y paginación. |

## Módulos opcionales

- **Administración.** [El cliente administrativo](../src/admin/client.js) usa `/api/campus-admin/courses/:id/*`. Las [subidas de archivos](../src/admin/api.js) piden una URL firmada, envían el archivo con `PUT` y confirman la carga.
- **Aportes y hojas compartidas.** Las [consultas del miembro](../src/member/api.js) parten de `/api/account/courses/:id`. Una [hoja compartida](../src/pages/PublicSheetPage.jsx) usa `/p/:token` y lee `/api/elo/public/sheets/:token` sin sesión. Trata ese enlace como privado.
- **Notificaciones.** El navegador consulta `/api/elo/public/push/config` para obtener la clave pública VAPID. Crea y gestiona suscripciones en `/api/elo/public/push/subscriptions` y las vincula en `/api/account/push/link`.
- **Galería y materiales.** La galería espera `/api/gallery` con `items`, `hasMore` y `cursor`. Los archivos usan `/media/gallery/*` y `/media/assignments/*`. Las [funciones heredadas de Pages](../functions/) leen `ELO_BUCKET` o, como alternativa, `CAMPUS_BUCKET`. La imagen de Docker solo sirve archivos estáticos.
- **Moodle.** Revisa [la conexión al centro](../src/admin/integrations/api.js) y [las lecturas por curso](../src/external/api.js) antes de habilitar `external_integrations`. El conector actual identifica la instancia de ITESA.

## Adaptar Campus a otro centro

Revisa la zona horaria en [dates.js](../src/academic/dates.js), las abreviaturas de materias en [data.js](../src/academic/data.js) y los nombres del centro en [Horario](../src/pages/SchedulePage.jsx). Personaliza también [la portada](../src/pages/LandingPage.jsx), [el pie de página](../src/components/PublicFooter.jsx), [los textos legales](../src/legal/LegalPages.jsx), [los metadatos](../index.html) y [el manifiesto](../public/manifest.webmanifest).

Si partes de la integración original de eztram, el intercambio interno de sesión conserva `app=elo`, `__Host-elo_account`, `/elo/v1/auth/session/exchange` y `X-Elo-Bff-Secret`. Estos detalles pertenecen al servidor y no se configuran mediante Vite.
