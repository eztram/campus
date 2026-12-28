import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { TITLE, DESCRIPTION } from '../src/seo.js'

// Only the official build publishes these URLs. Independent installations have
// their own build script and must not list eztram's site as their canonical URL.
const root = 'https://campus.eztram.co/'
const repo = 'https://github.com/eztram/campus'
const docs = 'https://docs.eztram.co/campus/'
const pages = [
  { lang: 'es', url: root, title: TITLE, description: DESCRIPTION, file: 'index.html' },
  { lang: 'en', url: root + 'en/', title: 'eztram Campus | Open-source, self-hosted student planner',
    description: 'Organize class schedules, homework, exams and individual progress. Self-host eztram Campus with Docker or deploy to Cloudflare, Vercel or Netlify.', file: 'en/index.html' },
]

function structuredData({ url, lang, title, description }) {
  const org = 'https://eztram.co/#organization'
  const app = root + '#app'
  const license = repo + '/blob/main/LICENSE'
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': org, name: 'eztram', url: 'https://eztram.co/' },
      { '@type': 'Service', '@id': root + '#hosting', name: 'eztram Campus Cloud Hosting',
        serviceType: 'Managed cloud hosting', provider: { '@id': org },
        url: lang === 'en' ? url + '#cloud-hosting' : root + '#contacto',
        audience: { '@type': 'EducationalAudience', educationalRole: 'school' } },
      { '@type': 'WebPage', '@id': url + '#webpage', url, name: title, description, inLanguage: lang,
        mainEntity: { '@id': app }, publisher: { '@id': org }, significantLink: [repo, docs + 'despliegue/'] },
      { '@type': 'WebApplication', '@id': app, name: 'eztram Campus', description, url: root,
        applicationCategory: 'EducationalApplication', operatingSystem: 'Web', inLanguage: 'es',
        image: root + 'images/og-image.jpg', author: { '@id': org }, license, softwareHelp: { '@type': 'WebPage', url: docs } },
      { '@type': 'SoftwareSourceCode', '@id': repo + '#source', name: 'eztram Campus',
        codeRepository: repo, programmingLanguage: 'JavaScript', license, targetProduct: { '@id': app }, author: { '@id': org } },
    ],
  }).replaceAll('<', '\\u003c')
}

await build({
  configFile: false, publicDir: false, envDir: false, plugins: [react()],
  build: {
    ssr: 'scripts/render-pages.jsx', outDir: 'node_modules/.vite/campus-render', emptyOutDir: false,
    rolldownOptions: { output: { entryFileNames: 'render.mjs' } },
  },
})
const { render } = await import('../node_modules/.vite/campus-render/render.mjs')
const template = await readFile('dist/index.html', 'utf8')
const mount = '<div id="root"></div>'
if (!template.includes(mount) || !template.includes(TITLE) || !template.includes(DESCRIPTION)) {
  throw new Error('Revisa la plantilla de Campus y sus metadatos.')
}
const shell = template.replace(/\s*<link rel="canonical"[^>]+>/, '')
  .replace('</head>', '<meta name="robots" content="noindex" /></head>')
await writeFile('dist/app.html', shell)
await mkdir('dist/en', { recursive: true })
const languages = [...pages, { lang: 'x-default', url: root }].map(({ lang, url }) =>
  `<link rel="alternate" hreflang="${lang}" href="${url}" />`).join('\n    ')
for (const page of pages) {
  let html = template
    .replace('<html lang="es">', `<html lang="${page.lang}">`)
    .replaceAll(TITLE, page.title).replaceAll(DESCRIPTION, page.description)
    .replaceAll(`"${root}"`, `"${page.url}"`)
    .replace('</head>', `    ${languages}\n    <script type="application/ld+json">${structuredData(page)}</script>\n  </head>`)
  // English is a standalone page. Loading the Spanish router would replace it.
  if (page.lang === 'en') html = html.replace(/<script type="module"[^>]*><\/script>/g, '')
  const markup = render(page.lang)
  if (!markup.includes('<h1') || !markup.includes(repo) || !markup.includes(docs + 'despliegue/')) {
    throw new Error('Revisa el HTML de la portada ' + page.lang)
  }
  await writeFile('dist/' + page.file, html.replace(mount, () => `<div id="root">${markup}</div>`))
}
await writeFile('dist/robots.txt', `User-agent: *
Disallow: /api/
Disallow: /auth/
Disallow: /media/
Disallow: /p/
Disallow: /administrar
Disallow: /cuenta
Disallow: /estudiantes
Disallow: /aportes
Disallow: /app.html

Sitemap: ${root}sitemap.xml
`)
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(({ url }) => '  <url><loc>' + url + '</loc></url>').join('\n')}
</urlset>
`)
