import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ExpensesContent } from './ExpensesPage.jsx'

describe('expenses page states', () => {
  it('renders loading and error states', () => {
    expect(renderToStaticMarkup(<ExpensesContent request={{ status: 'loading' }} />)).toContain('Cargando gastos...')
    expect(renderToStaticMarkup(<ExpensesContent request={{ status: 'error' }} />)).toContain('No se pudieron cargar los gastos.')
  })

  it('renders empty source and expense lists', () => {
    const html = renderToStaticMarkup(<ExpensesContent request={{
      status: 'success',
      data: {
        summary: { total_received: 0, total_spent: 0, remaining: 0 },
        sources: [],
        expenses: [],
      },
    }} />)
    expect(html).toContain('No hay fuentes de dinero registradas.')
    expect(html).toContain('No hay gastos registrados.')
  })

  it('renders summary and expense values received from the API', () => {
    const html = renderToStaticMarkup(<ExpensesContent request={{
      status: 'success',
      data: {
        summary: { total_received: 0, total_spent: 650, remaining: -650 },
        sources: [],
        expenses: [{
          id: 'expense-1',
          title: 'Compra de sacos',
          description: null,
          amount: 650,
          spent_at: '2026-09-23',
          fund_source: null,
          receipt: null,
        }],
      },
    }} />)
    expect(html).toContain('RD$ 650')
    expect(html).toContain('RD$ -650')
    expect(html).toContain('Compra de sacos')
    expect(html).toContain('No especificado')
  })

  it('renders an object fund source without passing the object to React', () => {
    const html = renderToStaticMarkup(<ExpensesContent request={{
      status: 'success',
      data: {
        summary: { total_received: 1800, total_spent: 750, remaining: 1050 },
        sources: [],
        expenses: [{
          id: 'expense-2',
          title: 'Relleno de botellones del taller',
          amount: 100,
          spent_at: '2026-09-18',
          fund_source: { id: 'source-1', name: 'Aportes para el encuentro entre culturas' },
          receipt: null,
        }],
      },
    }} />)
    expect(html).toContain('Aportes para el encuentro entre culturas')
    expect(html).not.toContain('[object Object]')
  })
})
