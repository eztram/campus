import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LandingPage from './LandingPage.jsx'
import { LoginScreen } from '../account/PrivateApp.jsx'
import { subjectVisualName } from '../academic/data.js'

vi.mock('../config.js', () => ({ SELF_HOSTED: true }))
vi.mock('../account/AccountContext.jsx', () => ({ useAccount: () => ({ status: 'guest' }) }))

describe('independent Campus installation', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('keeps the subject names configured by the school', () => {
    expect(subjectVisualName({ name: 'P' })).toBe('P')
    expect(subjectVisualName({ name: 'MDE_1' })).toBe('MDE_1')
  })

  it('offers code access without advertising services offered only by eztram', () => {
    const html = renderToStaticMarkup(<MemoryRouter><LandingPage /></MemoryRouter>)
    expect(html).toContain('Entrar con mi código')
    expect(html).toContain('href="/auth/login?returnTo=%2Finicio"')
    expect(html).toContain('Código abierto en GitHub')
    expect(html).toContain('Instalación independiente')
    expect(html).not.toMatch(/Google|google-g|notificaciones|recordatorios|support@eztram|href="\/legal/)
  })

  it('preserves the destination for private links and refers users to their own school', () => {
    vi.stubGlobal('window', { location: { pathname: '/horario', search: '?view=month' } })
    const html = renderToStaticMarkup(<MemoryRouter><LoginScreen /></MemoryRouter>)
    expect(html).toContain('href="/auth/login?returnTo=%2Fhorario%3Fview%3Dmonth"')
    expect(html).toContain('código personal')
    expect(html).not.toMatch(/Google|google-g|href="\/legal/)
  })
})
