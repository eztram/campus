import { afterEach, describe, expect, it, vi } from 'vitest'
import { getPublicSheet } from './PublicSheetPage.jsx'

const payload = {
  title: 'Aporte pre convi-elo', description: null, course_name: '5to A', currency: 'DOP', status: 'open', due_at: null,
  summary: { participants_count: 2, paid_count: 1, partial_count: 0, pending_count: 1, exempt_count: 0, expected_total_cents: 20000, collected_total_cents: 10000, remaining_total_cents: 10000, progress_percentage: 50 },
  payments: [
    { list_number: 1, name: 'ANA', group: '4to A', status: 'paid', expected_amount_cents: 10000, paid_amount_cents: 10000 },
    { list_number: 1, name: 'LUIS', group: '5to A', status: 'pending', expected_amount_cents: 10000, paid_amount_cents: 0 },
  ],
}

describe('public sheet client', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('reads the sheet anonymously (no credentials) and maps payments without ids', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ ok: true, data: payload }) })
    vi.stubGlobal('fetch', fetchMock)
    const sheet = await getPublicSheet('T'.repeat(43))
    expect(fetchMock.mock.calls[0][0]).toBe(`/api/elo/public/sheets/${'T'.repeat(43)}`)
    expect(fetchMock.mock.calls[0][1].credentials).toBe('omit')
    expect(sheet.payments.map((p) => [p.name, p.group, p.status])).toEqual([['ANA', '4to A', 'paid'], ['LUIS', '5to A', 'pending']])
    expect(sheet.summary.collectedCents).toBe(10000)
  })

  it('flags a revoked or unknown link as not found', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
    await expect(getPublicSheet('x')).rejects.toMatchObject({ notFound: true })
  })
})
