import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import BottomNav from './BottomNav.jsx'

describe('bottom navigation', () => {
  it('keeps the five primary destinations available', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/asignaciones']}>
        <BottomNav />
      </MemoryRouter>,
    )

    expect(html).toContain('Inicio')
    expect(html).toContain('Horario')
    expect(html).toContain('Tareas')
    expect(html).toContain('Estudiantes')
    expect(html).toContain('Cuenta')
    expect(html).toContain('href="/inicio"')
    expect(html).toContain('href="/horario"')
    expect(html).toContain('href="/asignaciones"')
    expect(html).toContain('href="/estudiantes"')
    expect(html).toContain('<svg')
    expect(html).not.toContain('⌂')
    expect(html).not.toContain('▦')
    expect(html).not.toContain('♙')
  })
})
