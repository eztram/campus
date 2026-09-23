import { afterEach, describe, expect, it, vi } from 'vitest'
import { getExpenses } from './api.js'

afterEach(() => vi.unstubAllGlobals())

describe('expenses API', () => {
  it('loads the complete expense statement from the single public endpoint', async () => {
    const data = {
      summary: { total_received: 0, total_spent: 650, remaining: -650 },
      sources: [],
      expenses: [{ id: 'expense-1', amount: 650 }],
    }
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true, data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetch)

    await expect(getExpenses()).resolves.toEqual(data)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith(
      'https://api.eztram.co/campus/v1/public/transparency/expenses',
      expect.objectContaining({ cache: 'no-store' }),
    )
    expect(fetch.mock.calls[0][0]).not.toContain('/movements')
  })
})
