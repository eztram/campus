import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LandingPage from './LandingPage.jsx'
import { useAccount } from '../account/AccountContext.jsx'
import { TITLE, DESCRIPTION } from '../seo.js'

vi.mock('../account/AccountContext.jsx', () => ({ useAccount: vi.fn() }))

describe('public Campus landing', () => {
  beforeEach(() => {
    vi.mocked(useAccount).mockReturnValue({ status: 'guest', user: null })
  })

  it('shows the public content, official assets and login entry without app navigation', () => {
    const html = renderToStaticMarkup(<MemoryRouter><LandingPage /></MemoryRouter>)

    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(html).toContain('Todo tu curso, en un solo lugar.')
    expect(html).toContain('src="/images/og-image.jpg"')
    expect(html).toContain('Continuar con Google')
    expect(html).toContain('href="/auth/login?returnTo=%2Finicio"')
    expect(html).toContain('Código abierto en GitHub')
    expect(html).toContain('href="https://github.com/eztram/campus"')
    expect(html).toContain('href="https://docs.eztram.co/campus/despliegue/"')
    expect(html).toContain('licencia MIT')
    expect(html).toContain('support@eztram.co')
    expect(html).toContain('href="/legal/terminos"')
    expect(html).toContain('href="/legal/privacidad"')
    expect(html).toContain('href="/legal/cookies"')
    expect(html).toContain('class="landing-copyright"')
    expect(html).toContain('Todos los derechos reservados.')
    expect(html).toContain('aria-label="Ir a la página principal de eztram Campus"')
    expect(html).toContain('href="https://eztram.co"')
    expect(html).not.toContain('aria-label="Producto"')
    expect(html).not.toContain('>eztram.co</a>')
    expect(html).not.toContain('bottom-nav')
    expect(html).not.toContain('Eztram Campus')
  })

  it('distinguishes existing school logins, personal codes and managed cloud hosting', () => {
    const html = renderToStaticMarkup(<MemoryRouter><LandingPage /></MemoryRouter>)
    const hero = html.slice(0, html.indexOf('</section>'))
    expect(hero).toContain('href="/auth/login?returnTo=%2Finicio"')
    expect(hero).toContain('cuenta de Google que autorizó tu escuela')
    expect(hero).toContain('Úsalo solo en la dirección de Campus que te dio tu centro')
    expect(hero).not.toContain('Entrar con mi código')
    expect(hero).toContain('href="#contacto"')
    expect(hero).toContain('Cloud hosting de eztram')
    const hosting = html.split('id="contacto"')[1].split('</section>')[0]
    expect(hosting).toContain('Campus en la nube')
    expect(hosting).toContain('href="mailto:support@eztram.co">support@eztram.co</a>')
    expect(hosting).toContain('href="mailto:support@eztram.co?subject=')
    expect(hosting).toContain('href="#self-hosted"')
    expect(hosting).not.toContain('campus@eztram.co')
  })

  it('renders the student and self-hosting guides in public HTML without requiring a click', () => {
    const html = renderToStaticMarkup(<MemoryRouter><LandingPage /></MemoryRouter>)
    expect(html).toContain('agenda escolar de código abierto para estudiantes')
    expect(html).toContain('href="/en/"')
    expect(html).toContain('href="https://docs.eztram.co/campus/estudiantes/"')
    expect(html).toContain('href="https://docs.eztram.co/campus/instalacion/"')
    expect(html).toContain('href="#self-hosted"')
    expect(html).toContain('id="self-hosted"')
    const deployment = 'https://docs.eztram.co/campus/despliegue/'
    for (const anchor of ['curso', 'accesos', 'vps', 'workers', 'pages', 'vercel', 'netlify']) {
      expect(html).toContain(`href="${deployment}#${anchor}"`)
    }
    for (const platform of ['VPS con Docker', 'Cloudflare Pages', 'Cloudflare Workers', 'Vercel', 'Netlify']) {
      expect(html).toContain(platform)
    }
    expect(html.match(/<summary>/g)).toHaveLength(3)
    expect(html).toContain('código personal')
    expect(html).toContain('requieren servicios adicionales')
  })

  it('does not render the public landing for an existing session', () => {
    vi.mocked(useAccount).mockReturnValue({ status: 'authenticated', user: { name: 'Amir' } })
    const html = renderToStaticMarkup(<MemoryRouter><LandingPage /></MemoryRouter>)

    expect(html).not.toContain('Todo tu curso, en un solo lugar.')
    expect(html).not.toContain('Continuar con Google')
  })

  it('publishes landing metadata and keeps the installed app pointed at the private home', () => {
    const index = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
    const manifest = JSON.parse(readFileSync(new URL('../../public/manifest.webmanifest', import.meta.url), 'utf8'))
    const serviceWorker = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8')

    expect(index).toContain(`<title>${TITLE}</title>`)
    expect(index).toContain(`<meta name="description" content="${DESCRIPTION}"`)
    expect(index).toContain('<link rel="canonical" href="https://campus.eztram.co/"')
    expect(index).toContain('content="https://campus.eztram.co/images/og-image.jpg"')
    expect(manifest.start_url).toBe('/inicio')
    expect(serviceWorker).toContain("'/inicio'")
  })
})
