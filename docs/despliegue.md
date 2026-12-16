[← eztram Campus](../README.md) · [Instalación](instalacion.md) · [Integración](integracion.md)

# Desplegar la interfaz

Elige una de las dos opciones para servir Campus en la raíz de un dominio. Para una instalación con usuarios reales necesitas además [conectar la sesión y las API](integracion.md). Si solo quieres probar la interfaz con datos de ejemplo, ejecuta `npm run demo` en tu equipo.

## Opción A · Archivos estáticos

Usa esta opción para definir las URL de tu centro con `.env.local`. Estos comandos suponen que tu proxy atiende `/api/publica` y `/api/academic`. Ejecútalos desde un clon de Git en una terminal compatible con Bash.

```sh
npm ci
npm test
VITE_CAMPUS_API_URL=/api/publica VITE_CAMPUS_ACADEMIC_API_URL=/api/academic npm run build
```

Publica el **contenido de `dist/`** en tu servidor. Sirve `index.html` cuando se recargue una ruta de la interfaz como `/horario`. Mantén las rutas de API, autenticación, archivos y recursos estáticos fuera de esa regla. Consulta el [ejemplo de Nginx](../nginx.conf).

La compilación obtiene la versión de Git. Si tu sistema de integración continua copia el código sin `.git`, define `RELEASE_COMMIT_SHA` con los 40 caracteres hexadecimales del commit y `RELEASE_BRANCH_NAME` con la rama de origen.

## Opción B · Docker y Nginx

El [Dockerfile](../Dockerfile) compila con Node y copia `dist/` a una imagen de Nginx. El [contexto de Docker](../.dockerignore) excluye la demo, los archivos `.env*`, las funciones de Pages y `.git`. El Dockerfile usa las [URL predeterminadas](integracion.md#configuración-de-vite), incluida la API pública de transparencia de eztram. Para publicar con otras URL utiliza la opción A o declara en tu propia etapa de compilación los argumentos `VITE_*` correspondientes.

Desde un clon en una rama, construye y arranca el contenedor.

```sh
docker build \
  --build-arg SOURCE_COMMIT="$(git rev-parse HEAD)" \
  --build-arg COOLIFY_BRANCH="$(git branch --show-current)" \
  -t campus-web:local .

docker run -d --rm --name campus-web -p 127.0.0.1:8080:80 campus-web:local
```

En un entorno con HEAD separado, sustituye `$(git branch --show-current)` por el nombre de la rama que estás compilando. Espera a que arranque Nginx y comprueba el resultado.

```sh
curl -fsS http://127.0.0.1:8080/healthz
curl -fsS http://127.0.0.1:8080/release.json
git rev-parse HEAD
```

La primera petición debe responder `ok`. En la segunda, `commit_sha` debe coincidir con la última línea y `branch` debe identificar la rama. Abre [la portada local](http://127.0.0.1:8080/) y [las páginas legales](http://127.0.0.1:8080/legal). Para detener el contenedor, ejecuta `docker stop campus-web`.

## Enrutar la sesión y los datos

Ejemplo para un Nginx que ya atiende HTTPS en tu dominio. Coloca estas directivas dentro de su bloque `server`. Aquí el servicio de sesión y API escucha en `127.0.0.1:3000` y el contenedor estático en `127.0.0.1:8080`. Sustituye ambos destinos por los tuyos.

```nginx
location ~ ^/(api|auth|media)(/|$) {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}

location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
}
```

El servidor de la API debe reconocer las rutas completas. Para usar este esquema en desarrollo, cambia el destino estático por el puerto de Vite y configura las [variables locales](instalacion.md). Si tu proxy termina TLS en otra máquina, adapta los encabezados a esa arquitectura.

## Verificación antes de publicar

- [ ] La portada y `/legal` se abren sin iniciar sesión. Al recargar `/horario` el servidor entrega la interfaz.
- [ ] `GET /api/account/me` sin sesión devuelve 401. Si recibes HTML, revisa las rutas del proxy.
- [ ] Una cuenta de prueba entra, recibe su curso y puede marcar y desmarcar una tarea de prueba.
- [ ] `/release.json` identifica la versión publicada. `/sw.js` y `/sw-logic.js` se sirven sin almacenar en caché. Los archivos con hash de `/assets/` sí admiten caché prolongada.
- [ ] La instalación usa tus propios dominios, textos y servicios. La prueba de `/healthz` del contenedor verifica únicamente el servidor estático.
- [ ] Conservas la imagen o el directorio de la versión anterior. Para volver atrás, restaura esa versión, comprueba `/release.json` y vuelve a probar la navegación.

## Publicación desde Git

En Coolify selecciona el Dockerfile del repositorio, el puerto interno 80 y `/healthz` como ruta de comprobación. Pasa `SOURCE_COMMIT` y `COOLIFY_BRANCH` durante la compilación. Si falta el SHA completo, la construcción se detiene.

Para una compilación local vinculada al historial remoto existe `npm run build:release`. Exige un árbol limpio, la rama esperada y un HEAD idéntico al de `origin`. La rama predeterminada del [script](../scripts/release-lib.mjs) es `recover/campus-admin`. Para validar `main` desde Bash, usa `RELEASE_BRANCH=main npm run build:release` después de publicar el commit en esa rama.
