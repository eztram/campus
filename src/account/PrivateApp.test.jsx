import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PrivateApp, { accessDeniedFromSearch } from './PrivateApp.jsx'
import { useAccount } from './AccountContext.jsx'

vi.mock('./AccountContext.jsx', () => ({ useAccount: vi.fn() }))

describe('private application guard', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      location: { search: '', pathname: '/', href: 'https://campus.eztram.co/', assign: vi.fn() },
      history: { replaceState: vi.fn() },
    })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('renders only the minimal loading screen while checking the session', () => {
    vi.mocked(useAccount).mockReturnValue({ status: 'loading', user: null })
    const html = renderToStaticMarkup(<MemoryRouter><PrivateApp><p>Contenido privado</p></PrivateApp></MemoryRouter>)
    expect(html).toContain('<h1>eztram Campus</h1>')
    expect(html).toContain('Cargando...')
    expect(html).not.toContain('Contenido privado')
  })

  it('renders only login for an unauthenticated visitor', () => {
    vi.mocked(useAccount).mockReturnValue({ status: 'guest', user: null })
    const html = renderToStaticMarkup(<MemoryRouter><PrivateApp><p>Contenido privado</p></PrivateApp></MemoryRouter>)
    expect(html).toContain('Continuar con Google')
    expect(html).toContain('href="/legal/terminos"')
    expect(html).toContain('href="/legal/privacidad"')
    expect(html).toContain('href="/legal/cookies"')
    expect(html).not.toContain('Taller de Electrónica')
    expect(html).not.toContain('ITESA 5to A')
    expect(html).not.toContain('Solo pueden acceder estudiantes autorizados del curso.')
    expect(html).not.toContain('Contenido privado')
  })

  it('mounts private routes only after authentication', () => {
    vi.mocked(useAccount).mockReturnValue({ status: 'authenticated', user: { name: 'Amir' } })
    const html = renderToStaticMarkup(<MemoryRouter><PrivateApp><p>Contenido privado</p></PrivateApp></MemoryRouter>)
    expect(html).toContain('Contenido privado')
  })

  it('recognizes roster rejection without exposing backend details', () => {
    expect(accessDeniedFromSearch('?error=access_denied')).toBe(true)
    expect(accessDeniedFromSearch('?auth_error=elo_access_denied')).toBe(true)
    expect(accessDeniedFromSearch('?auth=error&reason=not_in_roster')).toBe(true)
    expect(accessDeniedFromSearch('?auth=success')).toBe(false)
  })
})
