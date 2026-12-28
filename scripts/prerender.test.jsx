import { describe, it, expect } from 'vitest'
import { render } from './render-pages.jsx'

describe('official public pages without JavaScript', () => {
  it.each(['es', 'en'])('includes real links and self-hosting information (%s)', lang => {
    const html = render(lang)
    expect(html.match(/<h1[ >]/g)).toHaveLength(1)
    expect(html).toContain('self-hosted')
    expect(html).toContain('https://github.com/eztram/campus')
    expect(html).toContain('href="mailto:support@eztram.co')
    expect(html).toContain('href="/auth/login?returnTo=%2Finicio"')
    for (const anchor of ['vps', 'pages', 'workers', 'netlify', 'vercel']) {
      expect(html).toContain('href="https://docs.eztram.co/campus/despliegue/#' + anchor + '"')
    }
    expect(html).toContain('href="' + (lang === 'es' ? '/en/' : '/') + '"')
    expect(html).not.toMatch(/CAMPUS_USERS|CAMPUS_SESSION_SECRET|tokenHash|Luna Reyes/)
  })
})
