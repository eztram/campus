# ELO

Frontend público del Taller de Electrónica de ITESA 5to A.

## Desarrollo

```sh
npm install
npm run dev
```

La URL de la API se configura con `VITE_ELO_API_URL`. Consulta `.env.example`.

## Verificación

```sh
npm test
npm run build
```

El archivo `public/_redirects` configura el fallback de las rutas del SPA en
plataformas compatibles, como Cloudflare Pages y Netlify.

## Galería en Cloudflare Pages

La galería obtiene su contenido del binding R2 `ELO_BUCKET`. En el proyecto de
Pages, configura el binding desde **Settings > Bindings > Add > R2 bucket**:

- Variable name: `ELO_BUCKET`
- Bucket: `elo-bucket`

Después, vuelve a desplegar el proyecto. Las fotografías se leen únicamente de
la carpeta `gallery/` del bucket.

Para subir una fotografía de prueba con Wrangler autenticado:

```sh
npx wrangler r2 object put elo-bucket/gallery/001.jpg --file ./001.jpg --content-type image/jpeg --remote
```

La fotografía aparecerá automáticamente en `/galeria`.

## Sección académica

Las rutas `/horario`, `/calendario`, `/asignaciones` y `/asignaciones/:id` consumen los
endpoints públicos configurados mediante `VITE_ELO_API_URL`. Las fechas se
interpretan y presentan usando la zona horaria `America/Santo_Domingo`.

En desarrollo, Vite utiliza un proxy local hacia esa API porque el CORS público
está limitado al dominio de producción.
