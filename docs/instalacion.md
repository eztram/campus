[← eztram Campus](../README.md) · [Guía para estudiantes](recorrido.md) · [Integración](integracion.md)

# Instalación y desarrollo local

Si quieres explorar la aplicación o trabajar en la interfaz, empieza por la demo. Para instalar Campus en el teléfono, ve a la [guía para estudiantes](recorrido.md#instalar-campus-en-el-móvil).

## 1. Prepara el equipo

Instala [Git](https://git-scm.com/downloads) y [Node.js](https://nodejs.org/es/download) con npm. Recomendamos Node.js 24. El [Dockerfile](../Dockerfile) usa la versión 24.14.0. Comprueba que la terminal reconoce los tres comandos.

```sh
git --version
node --version
npm --version
```

## 2. Descarga el proyecto

```sh
git clone https://github.com/eztram/campus.git
cd campus
npm ci
```

`npm ci` instala las versiones de [package-lock.json](../package-lock.json). Si ya tienes el repositorio, ejecuta el comando desde la carpeta que contiene `package.json`. Necesitarás conexión para descargar las dependencias.

## 3. Abre la demo

```sh
npm run demo
```

Se abrirá [http://127.0.0.1:5174/inicio](http://127.0.0.1:5174/inicio). Si tu terminal no abre el navegador, visita el enlace manualmente. Verás el saludo a **Luna** y el horario del curso. Las fechas se calculan al arrancar el servidor con la hora de Santo Domingo.

- **Prueba el progreso.** Entra en **Tareas**, marca una casilla y busca la tarea en **Realizadas**. Desmárcala para devolverla a **Pendientes**.
- **Reinicia el ejemplo.** Detén el proceso con `Ctrl+C` y ejecuta `npm run demo` otra vez. El progreso vive en memoria y lo comparten las pestañas que usan el mismo proceso. El tema se conserva en el navegador.
- **Cambia el puerto.** Si el 5174 está ocupado, ejecuta `npm run demo -- --port 5180` y usa [127.0.0.1:5180/inicio](http://127.0.0.1:5180/inicio).

La [configuración de la demo](demo/vite.config.js) sirve respuestas ficticias desde el propio Vite. Ignora los archivos `.env` y escucha en la interfaz local. No necesita base de datos, Docker ni una cuenta. El horario de ejemplo se repite cada día. El acceso de Google, el envío de notificaciones, los cobros y la administración requieren servicios reales. Usa la demo solo en tu equipo.

## 4. Verifica el proyecto

Desde la raíz del repositorio, en otra terminal, ejecuta estos comandos.

```sh
npm test
npm run build
npm run preview
```

Vitest ejecuta las pruebas una vez. Vite genera `dist/` con el sitio estático y `dist/release.json` con la versión. `preview` sirve ese resultado en la dirección que imprime la terminal, habitualmente [localhost:4173](http://localhost:4173/). Abre `/` y `/legal` para comprobar la navegación pública. El servidor de la demo queda fuera de la compilación.

## 5. Desarrolla con un servidor propio

Para trabajar con una sesión real, lee primero la [guía de integración](integracion.md). Guarda los valores de tu entorno en `.env.local`, que Git ignora. Por ejemplo, si tienes un proxy que envía ambas rutas a tus servicios, puedes usar estos valores.

```dotenv
VITE_CAMPUS_API_URL=/api/publica
VITE_CAMPUS_ACADEMIC_API_URL=/api/academic
```

Arranca Vite con `npm run dev`. Para probar el inicio de sesión entra por la dirección de tu proxy, que debe distribuir las peticiones entre Vite y el servidor de sesión. `npm run dev` por sí solo sirve la portada y las páginas legales. El proxy incluido en [vite.config.js](../vite.config.js) solo reenvía `/campus-api` al servicio de eztram. Usa la demo para desarrollar de forma aislada.

## Problemas frecuentes

| Síntoma | Qué revisar |
| --- | --- |
| npm informa de un motor incompatible | Comprueba `node --version` en esa terminal y usa Node 24. Vuelve a ejecutar `npm ci`. |
| En lugar de Luna aparece el acceso de Google | Comprueba que ejecutaste `npm run demo` y que la dirección usa el puerto de la demo. |
| Tras cambiar una variable nada cambia | Reinicia Vite. Si sirves `dist/`, vuelve a compilar. La demo utiliza su propia configuración. |
| La cuenta no tiene un curso activo | Revisa `GET /api/account/context`. Debe devolver al menos una inscripción válida. |
| Una petición a `/api/` devuelve HTML | El servidor está devolviendo `index.html`. Enruta las API antes del fallback de la aplicación. |
| La compilación pide un SHA de Git | Clona con Git en lugar de usar un ZIP. Si compilas en otro sistema, proporciona el SHA completo y la rama como indica la [guía de despliegue](despliegue.md). |
| Ves una versión antigua | Cierra las otras pestañas y recarga. Si persiste en desarrollo, elimina el registro del service worker de ese origen local desde las herramientas del navegador. |
