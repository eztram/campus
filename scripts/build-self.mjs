import { cp, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import react from '@vitejs/plugin-react'
import { build } from 'vite'
import { TITLE, DESCRIPTION, INDEPENDENT_TITLE, INDEPENDENT_DESCRIPTION } from '../src/seo.js'
import course from '../server/core/course.json' with { type: 'json' }
import '../server/core/academic.js' // Validar el curso antes de publicar.

const pages = process.argv[2] === 'pages'
const outDir = pages ? 'dist-pages' : 'dist'
const origin = process.env.CAMPUS_ORIGIN ? new URL(process.env.CAMPUS_ORIGIN).origin : ''
const options = { configFile: false, envDir: false, publicDir: false, mode: 'selfhost' }
await build({
  ...options,
  build: { outDir },
  define: { 'import.meta.env.VITE_CAMPUS_TIME_ZONE': JSON.stringify(course.organization.timezone) },
  plugins: [react(), {
    name: 'campus-independent',
    transformIndexHtml(html) {
      return html.replaceAll('https://campus.eztram.co', origin)
        .replaceAll(TITLE, INDEPENDENT_TITLE)
        .replaceAll(DESCRIPTION, INDEPENDENT_DESCRIPTION)
    },
  }],
})
// Las reglas públicas heredadas de Pages redirigen /auth al HTML y ocultan la API.
await cp('public', outDir, { recursive: true, filter: file => !['_routes.json', '_redirects'].includes(basename(file)) })

if (pages) {
  // Modo avanzado de Pages. El worker y el curso solo van al directorio de Pages.
  await build({
    ...options,
    build: {
      outDir, emptyOutDir: false, target: 'es2022',
      lib: { entry: 'server/cloudflare.js', formats: ['es'], fileName: () => '_worker.js' },
    },
  })
  await writeFile(`${outDir}/_routes.json`, JSON.stringify({
    version: 1, include: ['/api/*', '/auth/*', '/media/*'], exclude: [],
  }))
}
