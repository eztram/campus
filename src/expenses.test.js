import { describe, expect, it } from 'vitest'
import { expenseData, formatExpenseDate, formatMoney, fundSourceName, receiptHref } from './expenses.js'

describe('expense statement', () => {
  it('formats Dominican peso amounts without treating them as cents', () => {
    expect(formatMoney(24500)).toBe('RD$ 24,500')
    expect(formatMoney(-650)).toBe('RD$ -650')
  })

  it('formats date-only expense values without shifting the day', () => {
    expect(formatExpenseDate('2026-09-23')).toContain('23')
    expect(formatExpenseDate('2026-09-23')).toContain('septiembre')
  })

  it('accepts only safe receipt locations', () => {
    expect(receiptHref('/media/receipts/one.pdf')).toBe('/media/receipts/one.pdf')
    expect(receiptHref({ url: 'https://example.com/receipt' })).toBe('https://example.com/receipt')
    expect(receiptHref('javascript:alert(1)')).toBeNull()
    expect(receiptHref(null)).toBeNull()
  })

  it('renders string, object and absent fund sources as text', () => {
    expect(fundSourceName('Aportes del curso')).toBe('Aportes del curso')
    expect(fundSourceName({ id: 'source-1', name: 'Actividad de recaudación' })).toBe('Actividad de recaudación')
    expect(fundSourceName(null)).toBe('No especificado')
  })

  it('uses API arrays and supplies empty arrays only for absent collections', () => {
    const value = expenseData({ summary: { remaining: -650 }, sources: [], expenses: [{ id: 'one' }] })
    expect(value).toEqual({
      summary: { remaining: -650 },
      sources: [],
      expenses: [{ id: 'one' }],
    })
    expect(expenseData(null)).toEqual({ summary: {}, sources: [], expenses: [] })
  })
})
