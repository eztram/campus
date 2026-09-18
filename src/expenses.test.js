import { describe, expect, it } from 'vitest'
import { availableMoney, EXPENSE_STATE, formatMoney } from './expenses.js'

describe('expense statement', () => {
  it('calculates the available balance from received and spent money', () => {
    expect(availableMoney(EXPENSE_STATE)).toBe(8180)
  })

  it('formats Dominican peso amounts without unnecessary decimals', () => {
    expect(formatMoney(24500)).toBe('RD$ 24,500')
  })
})
