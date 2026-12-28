import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LandingPage from './LandingPage.jsx'
import { useAccount } from '../account/AccountContext.jsx'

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
    for (const platform of ['VPS', 'Cloudflare Pages', 'Workers', 'Vercel', 'Netlify']) {
      expect(html).toContain(platform)
    }
    expect(html).toContain('¿Lo quieres para tu curso?')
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

    expect(index).toContain('<title>eztram Campus — Organiza tu curso</title>')
    expect(index).toContain('Organiza asignaciones, horarios, eventos y recordatorios de tu curso con eztram Campus.')
    expect(index).toContain('<link rel="canonical" href="https://campus.eztram.co/"')
    expect(index).toContain('content="https://campus.eztram.co/images/og-image.jpg"')
    expect(manifest.start_url).toBe('/inicio')
    expect(serviceWorker).toContain("'/inicio'")
  })
})
