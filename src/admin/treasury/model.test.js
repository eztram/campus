import { afterEach, describe, expect, it, vi } from 'vitest'
import { rawCollection } from '../testFixtures.js'
import {
  collectionPayload,
  contributionPayload,
  createExpense,
  expensePayload,
  markPartial,
  reminderChanges,
} from './api.js'
import {
  groupPayments,
  activeStudents,
  applyPaymentResult,
  collectionChanges,
  countPayments,
  filterPayments,
  normalizeCollection,
  normalizeTreasury,
  parseReminderInterval,
  partialAmountState,
  reminderRunLines,
} from './model.js'
import { validateCollection } from './NewCollectionPage.jsx'
import { validateMovement } from './MovementPages.jsx'

describe('treasury model', () => {
  it('normalizes totals and open collections', () => {
    const treasury = normalizeTreasury({
      currency: 'DOP',
      received_total_cents: 10000,
      spent_total_cents: 2500,
      available_cents: 7500,
      open_collections: [rawCollection()],
    })
    expect(treasury).toMatchObject({ receivedCents: 10000, spentCents: 2500, availableCents: 7500 })
    expect(treasury.openCollections[0].summary.progress).toBe(50)
  })

  it('searches by accent-insensitive words or by list number', () => {
    const { payments } = normalizeCollection(rawCollection())
    expect(filterPayments(payments, { query: 'jose nunez' }).map((p) => p.studentId)).toEqual(['s2'])
    expect(filterPayments(payments, { query: '12' }).map((p) => p.studentId)).toEqual(['s3'])
    expect(filterPayments(payments, { query: '1' }).map((p) => p.studentId)).toEqual(['s1'])
  })

  it('keeps just-changed rows visible inside an active filter', () => {
    const { payments } = normalizeCollection(rawCollection())
    expect(filterPayments(payments, { filter: 'pending' }).map((p) => p.studentId)).toEqual(['s3'])
    expect(filterPayments(payments, { filter: 'pending', keep: new Set(['s1']) }).map((p) => p.studentId)).toEqual(['s1', 's3'])
  })

  it('counts statuses', () => {
    expect(countPayments(normalizeCollection(rawCollection()).payments)).toEqual({ all: 3, paid: 1, partial: 1, pending: 1, exempt: 0 })
  })

  it('applies a payment mutation result in place', () => {
    const collection = normalizeCollection(rawCollection())
    const next = applyPaymentResult(collection, {
      payment: { ...rawCollection().payments[2], status: 'paid', paid_amount_cents: 2000, remaining_amount_cents: 0 },
      summary: { ...rawCollection().summary, paid_count: 2, pending_count: 0, progress_percentage: 83 },
    })
    expect(next.payments[2].status).toBe('paid')
    expect(next.summary.progress).toBe(83)
    expect(collection.payments[2].status).toBe('pending')
  })

  it('validates partial totals and reminder intervals', () => {
    expect(partialAmountState(0, 2000)).toBe('invalid')
    expect(partialAmountState(1000, 2000)).toBeNull()
    expect(partialAmountState(2000, 2000)).toBe('complete')
    expect(parseReminderInterval('3')).toBe(3)
    expect(parseReminderInterval('0')).toBeNull()
    expect(parseReminderInterval('31')).toBeNull()
    expect(parseReminderInterval('2.5')).toBeNull()
  })

  it('sends only changed fields when editing a sheet', () => {
    const collection = normalizeCollection(rawCollection())
    expect(collectionChanges(collection, { title: 'Aguinaldo', description: '', dueDate: '2026-12-01', visibility: 'summary' })).toEqual({})
    expect(collectionChanges(collection, { title: ' Navidad ', description: 'x', dueDate: '', visibility: 'full' }))
      .toEqual({ title: 'Navidad', description: 'x', due_at: null, visibility: 'full' })
  })

  it('lists only active students for the picker', () => {
    expect(activeStudents([
      { id: 'a', status: 'active', list_number: 1, first_names: 'Ana', last_names: 'Pérez' },
      { id: 'b', status: 'withdrawn', list_number: 2, first_names: 'Luis', last_names: 'Gómez' },
    ])).toEqual([{ id: 'a', listNumber: 1, name: 'Ana Pérez' }])
  })

  it('explains a send-now result', () => {
    expect(reminderRunLines({ eligible: 0 })).toEqual(['Nadie tiene pagos pendientes o parciales en esta hoja.'])
    expect(reminderRunLines({ eligible: 3, sent: 1, no_push_subscription: 2, skipped: 0 })).toEqual([
      '1 recordatorio enviado.',
      '2 personas todavía no tienen notificaciones configuradas.',
    ])
  })
})

describe('treasury payloads', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('creates a sheet with reminders on by default', () => {
    expect(collectionPayload({ title: 'Aguinaldo', amountCents: 2050, visibility: 'summary' })).toEqual({
      title: 'Aguinaldo',
      amount: '20.50',
      visibility: 'summary',
      reminders_enabled: true,
      reminder_interval_days: 3,
    })
    expect(collectionPayload({ title: 'x', amountCents: 100, visibility: 'admins', studentIds: ['s1'], dueDate: '2026-12-01', description: 'd' }))
      .toMatchObject({ student_ids: ['s1'], due_at: '2026-12-01', description: 'd' })
  })

  it('maps reminder changes and movement payloads', () => {
    expect(reminderChanges({ enabled: false })).toEqual({ reminders_enabled: false })
    expect(reminderChanges({ intervalDays: 5 })).toEqual({ reminder_interval_days: 5 })
    expect(contributionPayload({ name: 'Donación', amountCents: 50000, date: '2026-11-23' }))
      .toEqual({ name: 'Donación', amount: '500', received_at: '2026-11-23' })
    expect(expensePayload({ title: 'Cartulinas', amountCents: 35000, date: '2026-11-23', sourceId: 'src-1', receiptUploadId: 'up-1' }))
      .toEqual({ title: 'Cartulinas', amount: '350', spent_at: '2026-11-23', fund_source_id: 'src-1', receipt_upload_id: 'up-1' })
    expect(expensePayload({ title: 'x', amountCents: 100, date: '2026-11-23', sourceId: '' })).not.toHaveProperty('fund_source_id')
  })

  it('posts to course-scoped endpoints', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ data: {} }), { status: 200 })))
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('navigator', { onLine: true })
    await createExpense('course a', { title: 'x', amountCents: 100, date: '2026-11-23' })
    await markPartial('c1', 'col/1', 's1', 1500)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/campus-admin/courses/course%20a/transparency/expenses')
    expect(fetchMock.mock.calls[1][0]).toBe('/api/campus-admin/courses/c1/collections/col%2F1/payments/s1/mark-partial')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ amount: '15' })
  })
})

describe('form validation', () => {
  it('validates a new sheet', () => {
    expect(validateCollection({ title: '', amount: '0', participants: 'some', studentIds: [], remindersEnabled: true, reminderInterval: '40' }))
      .toEqual({
        title: 'Escribe un nombre.',
        amount: 'Escribe un monto mayor que cero.',
        participants: 'Elige al menos un estudiante.',
        reminderInterval: 'La frecuencia debe ser un número entero de 1 a 30 días.',
      })
    expect(validateCollection({ title: 'x', amount: '20', participants: 'all', remindersEnabled: false, reminderInterval: '' })).toEqual({})
  })

  it('validates contributions and expenses', () => {
    expect(validateMovement({ title: '', amount: '', date: '' })).toEqual({
      title: 'Escribe el concepto.',
      amount: 'Escribe un monto mayor que cero.',
      date: 'Elige una fecha.',
    })
  })
})

describe('groupPayments', () => {
  const pay = (group, status, paid, expected = 10000) => ({ studentId: `${group}-${status}-${paid}`, group, status, paidCents: paid, expectedCents: expected })
  it('returns null for a single-group sheet', () => {
    const all = [pay(null, 'paid', 10000), pay(null, 'pending', 0)]
    expect(groupPayments(all, all)).toBeNull()
  })
  it('splits by course, sorted, with totals from all payments even when filtered', () => {
    const all = [pay('5to A', 'paid', 10000), pay('6to A', 'pending', 0), pay('4to A', 'paid', 10000), pay('4to A', 'pending', 0), pay('4to A', 'exempt', 0)]
    const visible = all.filter((payment) => payment.status === 'pending')
    const sections = groupPayments(visible, all)
    expect(sections.map((section) => section.label)).toEqual(['4to A', '5to A', '6to A'])
    expect(sections[0]).toMatchObject({ total: 3, paid: 1, collectedCents: 10000, expectedCents: 20000 })
    expect(sections[0].items).toHaveLength(1)
    expect(sections[1].items).toHaveLength(0)
  })
})
