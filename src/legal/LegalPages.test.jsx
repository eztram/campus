import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../App.jsx'
import { PAGE_METADATA } from './LegalPages.jsx'

function renderRoute(path) {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
}

describe('public legal pages', () => {
  it.each([
    ['/legal', 'Documentos legales de eztram Campus.'],
    ['/legal/terminos', 'Términos de Servicio de eztram Campus'],
    ['/legal/privacidad', 'Política de Privacidad de eztram Campus'],
    ['/legal/cookies', 'Política de Cookies y Almacenamiento Local de eztram Campus'],
  ])('renders %s without the private account boundary', (path, heading) => {
    const html = renderRoute(path)
    expect(html).toContain(heading)
    expect(html).not.toContain('Cargando...')
    expect(html).not.toContain('class="auth-screen"')
    expect(html).not.toContain('class="simple-button google-login-button"')
  })

  it('links the index and document navigation only to canonical Spanish routes', () => {
    const html = renderRoute('/legal')
    expect(html).toContain('aria-label="Volver a eztram Campus"')
    expect(html).toContain('<svg')
    expect(html).not.toContain('class="legal-brand"')
    expect(html).toContain('href="/legal/terminos"')
    expect(html).toContain('href="/legal/privacidad"')
    expect(html).toContain('href="/legal/cookies"')
    expect(html).not.toContain('href="/legal/terms"')
    expect(html).not.toContain('href="/legal/privacy"')
    expect(html).toContain('class="landing-footer"')
    expect(html).toContain('class="landing-copyright"')
    expect(html).toContain('Todos los derechos reservados.')
  })

  it('contains all official contacts and the exact update date', () => {
    for (const path of ['/legal/terminos', '/legal/privacidad', '/legal/cookies']) {
      const html = renderRoute(path)
      expect(html).toContain('22 de septiembre de 2026')
      expect(html).toContain('support@eztram.co')
      expect(html).toContain('privacy@eztram.co')
      expect(html).toContain('legal@eztram.co')
      expect(html).not.toContain('soporte@eztram.co')
    }
  })

  it('defines the requested title, description and canonical path', () => {
    expect(PAGE_METADATA).toEqual({
      index: {
        title: 'eztram Campus — Legal',
        description: 'Documentos legales de eztram Campus.',
        path: '/legal',
      },
      terms: {
        title: 'eztram Campus — Términos de Servicio',
        description: 'Consulta los Términos de Servicio de eztram Campus.',
        path: '/legal/terminos',
      },
      privacy: {
        title: 'eztram Campus — Política de Privacidad',
        description: 'Consulta cómo eztram Campus trata y protege la información personal.',
        path: '/legal/privacidad',
      },
      cookies: {
        title: 'eztram Campus — Política de Cookies',
        description: 'Consulta cómo eztram Campus utiliza cookies, almacenamiento local, PWA y otras tecnologías.',
        path: '/legal/cookies',
      },
    })
  })

  it('keeps the cookies table keyboard accessible and responsive', () => {
    const html = renderRoute('/legal/cookies')
    expect(html).toContain('role="region"')
    expect(html).toContain('tabindex="0"')
    expect(html).toContain('<table>')
    expect(html).toContain('Opcional / opt-in')
  })

  it('includes responsive, focus, dark-theme and print rules', () => {
    const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8')
    expect(css).toContain('.legal-table-scroll')
    expect(css).toContain('overflow-x: auto')
    expect(css).toContain('@media (max-width: 700px)')
    expect(css).toContain(':focus-visible')
    expect(css).toContain('[data-theme="dark"]')
    expect(css).toContain('@media print')
    expect(css).toContain('.legal-navigation')
    expect(css).toContain('@keyframes legal-content-in')
    expect(css).toContain('.legal-public-layout .landing-footer')
  })

  it('adds permanent legacy redirects before the SPA fallback', () => {
    const redirects = readFileSync(new URL('../../public/_redirects', import.meta.url), 'utf8')
    expect(redirects).toContain('/legal/terms /legal/terminos 308')
    expect(redirects).toContain('/legal/privacy /legal/privacidad 308')
    expect(redirects.indexOf('/legal/terms')).toBeLessThan(redirects.indexOf('/* /index.html 200'))
  })

  it('exposes legal links from Cuenta', () => {
    const accountPage = readFileSync(new URL('../pages/AccountPage.jsx', import.meta.url), 'utf8')
    expect(accountPage).toContain('to="/legal/terminos"')
    expect(accountPage).toContain('to="/legal/privacidad"')
    expect(accountPage).toContain('to="/legal/cookies"')
  })
})
