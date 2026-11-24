import { afterEach, describe, expect, it, vi } from 'vitest'
import { describeActivity, groupActivity, normalizeActivity } from './activity.js'
import { AdminApiError, adminFetch } from './client.js'
import { ADMIN_MESSAGES, adminErrorMessage, receiptErrorMessage, RECEIPT_MESSAGES } from './errors.js'
import { centsToAmount, formatCents, parseCents } from './money.js'

describe('money', () => {
  it('parses decimal input into integer cents', () => {
    expect(parseCents('20')).toBe(2000)
    expect(parseCents('20.5')).toBe(2050)
    expect(parseCents('20,05')).toBe(2005)
    expect(parseCents(' 1500 ')).toBe(150000)
    expect(parseCents('20.555')).toBeNull()
    expect(parseCents('-5')).toBeNull()
    expect(parseCents('abc')).toBeNull()
  })

  it('serializes cents for the API without floating point', () => {
    expect(centsToAmount(2000)).toBe('20')
    expect(centsToAmount(2050)).toBe('20.50')
    expect(centsToAmount(5)).toBe('0.05')
    expect(() => centsToAmount(-1)).toThrow('invalid_cents')
  })

  it('formats whole amounts without decimals and keeps cents when present', () => {
    expect(formatCents(150000, 'DOP')).toMatch(/1,500$/)
    expect(formatCents(150000, 'DOP')).not.toMatch(/\.00/)
    expect(formatCents(2050, 'dop')).toMatch(/20\.50$/)
    expect(formatCents(undefined, 'DOP')).toMatch(/0$/)
  })
})

describe('error copy', () => {
  it('never exposes technical codes', () => {
    expect(adminErrorMessage({ status: 409, code: 'collection_funds_in_use' })).toBe(ADMIN_MESSAGES.fundsInUse)
    expect(adminErrorMessage({ status: 403, code: 'feature_disabled' })).toBe(ADMIN_MESSAGES.featureDisabled)
    expect(adminErrorMessage({ status: 500, code: 'boom_internal' })).toBe(ADMIN_MESSAGES.generic)
    expect(adminErrorMessage({ offline: true })).toBe(ADMIN_MESSAGES.offline)
  })

  it('explains missing sheets and payments', () => {
    expect(adminErrorMessage({ status: 404, code: 'collection_not_found' })).toBe('Esta hoja ya no está disponible.')
    expect(adminErrorMessage({ status: 404, code: 'payment_not_found' })).toBe('No se encontró este pago.')
  })

  it('reads validation details', () => {
    const error = { status: 422, code: 'validation_failed', details: { details: [{ message: 'must_be_integer_between_1_and_30' }] } }
    expect(adminErrorMessage(error)).toBe(ADMIN_MESSAGES.reminderInterval)
  })

  it('maps receipt upload failures', () => {
    expect(receiptErrorMessage({ status: 400, code: 'file_signature_mismatch' })).toBe(RECEIPT_MESSAGES.type)
    expect(receiptErrorMessage({ status: 400, details: { details: [{ message: 'scope_mismatch' }] } })).toBe(RECEIPT_MESSAGES.otherCourse)
    expect(receiptErrorMessage({ status: 403 })).toBe(RECEIPT_MESSAGES.denied)
  })
})

describe('admin client', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('refuses mutations offline instead of queueing them', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('navigator', { onLine: false })
    await expect(adminFetch('/api/campus-admin/x', { method: 'POST', body: {} })).rejects.toMatchObject({ offline: true })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns the data envelope and sends credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true, data: { a: 1 } }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('navigator', { onLine: true })
    await expect(adminFetch('/api/campus-admin/x')).resolves.toEqual({ a: 1 })
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'include', cache: 'no-store', method: 'GET' })
  })

  it('throws structured errors with retry-after', async () => {
    vi.stubGlobal('navigator', { onLine: true })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ ok: false, error: 'rate_limit_exceeded' }),
      { status: 429, headers: { 'Retry-After': '30' } },
    )))
    const error = await adminFetch('/api/campus-admin/x').catch((caught) => caught)
    expect(error).toBeInstanceOf(AdminApiError)
    expect(error).toMatchObject({ status: 429, code: 'rate_limit_exceeded', retryAfter: 30 })
  })
})

describe('activity', () => {
  it('describes audit actions in human copy', () => {
    expect(describeActivity({ action: 'payment.marked_paid' })).toBe('registró un pago')
    expect(describeActivity({ action: 'payment.marked_partial', entity_type: 'collection_payment' })).toBe('registró un pago parcial')
    expect(describeActivity({ action: 'collection.created', after: { title: 'Aguinaldo' } })).toBe('creó la hoja Aguinaldo')
    expect(describeActivity({ action: 'access.grant', after: { email: 'ana@x.do' } })).toBe('dio acceso a ana@x.do')
    expect(describeActivity({ action: 'sale.transaction_voided', after: { title: 'Rifa' } })).toBe('anuló una venta')
    expect(describeActivity({ action: 'expense.created', entity_type: 'transparency_expense' })).toBe('creó un gasto')
    expect(describeActivity({ action: 'x.weird', entity_type: 'thing' })).toBe('modificó un registro')
  })

  it('normalizes actor, module and AI source', () => {
    const entry = normalizeActivity({
      id: 1,
      timestamp: '2026-11-23T23:42:00Z',
      actor_id: 'tesorero@itesa.edu.do',
      action: 'payment.marked_paid',
      entity_type: 'collection_payment',
      source: 'admin_ai',
      channel: 'campus_pwa',
    })
    expect(entry).toMatchObject({ actor: 'tesorero', module: 'Tesorería', viaAI: true, channel: 'campus_pwa' })
  })

  it('groups by Hoy and Ayer in the course timezone', () => {
    const now = new Date('2026-11-24T02:00:00Z') // 22:00 on Nov 23 in Santo Domingo
    const groups = groupActivity([
      { id: 1, at: '2026-11-23T23:00:00Z' },
      { id: 2, at: '2026-11-22T23:00:00Z' },
      { id: 3, at: '2026-11-20T15:00:00Z' },
    ], 'America/Santo_Domingo', now)
    expect(groups.map(([label]) => label)).toEqual(['Hoy', 'Ayer', '20 de noviembre'])
  })
})
