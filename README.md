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
