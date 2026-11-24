import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { treasuryPermissions } from '../permissions.js'
import { TREASURER, campusWith, rawMembership } from '../testFixtures.js'
import {
  applyTierResult,
  applyTransactionResult,
  buyerStudents,
  clampQuantity,
  createSaleRecorder,
  lineTotal,
  normalizeSale,
  saleChanges,
  saleErrorMessage,
  salePayload,
  searchBuyers,
  tierPayload,
  transactionPayload,
  validateSale,
} from './model.js'
import { SaleBody } from './SalePages.jsx'

function rawSale(overrides = {}) {
  return {
    id: 'sale-1',
    course_id: 'course-a',
    title: 'Entradas Día Familiar',
    description: null,
    currency: 'DOP',
    status: 'open',
    visibility: 'summary',
    created_at: '2026-11-01T12:00:00Z',
    tiers: [
      { id: 't1', name: 'Adulto', unit_amount_cents: 30000, active: true, sort_order: 0 },
      { id: 't2', name: 'Niño', unit_amount_cents: 15000, active: false, sort_order: 1 },
    ],
    summary: {
      transactions_count: 2,
      voided_count: 1,
      units_sold: 3,
      revenue_total_cents: 90000,
      breakdown: [{ tier_id: 't1', name: 'Adulto', unit_amount_cents: 30000, active: true, units_sold: 3, revenue_cents: 90000 }],
    },
    transactions: [
      { id: 'x1', tier_id: 't1', tier_name: 'Adulto', quantity: 3, unit_amount_cents: 30000, total_amount_cents: 90000, buyer_label: 'Ana Pérez', sold_at: '2026-11-20T15:00:00Z', status: 'recorded' },
      { id: 'x2', tier_id: 't1', tier_name: 'Adulto', quantity: 1, unit_amount_cents: 30000, total_amount_cents: 30000, buyer_label: null, sold_at: '2026-11-19T15:00:00Z', status: 'voided' },
    ],
    ...overrides,
  }
}

const permissions = (list = TREASURER) => treasuryPermissions(campusWith([rawMembership({ adminPermissions: list })]).capabilities)
const noop = () => {}
const renderBody = (sale, props = {}) => renderToStaticMarkup(
  <MemoryRouter>
    <SaleBody
      sale={normalizeSale(sale)}
      courseId="course-a"
      permissions={permissions()}
      online
      timeZone="America/Santo_Domingo"
      onRecorded={noop}
      onMenu={noop}
      onEdit={noop}
      onEditTier={noop}
      onAddTier={noop}
      {...props}
    />
  </MemoryRouter>,
)

describe('sale model', () => {
  it('validates title, tiers and duplicate names', () => {
    expect(validateSale({ title: '', tiers: [] })).toEqual({ title: 'Escribe un título.', tiers: 'Agrega al menos una opción.' })
    const errors = validateSale({ title: 'x', tiers: [{ name: 'A', price: '10' }, { name: 'a ', price: '0' }] })
    expect(errors.tierErrors[1]).toEqual({ name: 'Ya existe una opción con ese nombre.', price: 'El precio debe ser mayor que cero.' })
  })

  it('builds create, edit, tier and transaction payloads', () => {
    expect(salePayload({ title: ' Rifa ', description: '', tiers: [{ name: 'Boleto', price: '50' }] })).toEqual({
      title: 'Rifa',
      visibility: 'summary',
      tiers: [{ name: 'Boleto', unit_amount: '50', sort_order: 0 }],
    })
    const sale = normalizeSale(rawSale())
    expect(saleChanges(sale, { title: sale.title, description: '', visibility: 'summary' })).toEqual({})
    expect(saleChanges(sale, { title: 'Nueva', description: 'x', visibility: 'admins' })).toEqual({ title: 'Nueva', description: 'x', visibility: 'admins' })
    expect(tierPayload({ priceCents: 2550, active: false })).toEqual({ unit_amount: '25.50', active: false })
    expect(transactionPayload({ tierId: 't1', quantity: 2, buyer: 'student', studentId: 's1', buyerName: 'ignored' }))
      .toEqual({ tier_id: 't1', quantity: 2, buyer_student_id: 's1' })
    expect(transactionPayload({ tierId: 't1', quantity: 1, buyer: 'other', buyerName: ' Tío ' }))
      .toEqual({ tier_id: 't1', quantity: 1, buyer_name: 'Tío' })
  })

  it('clamps quantity and computes totals', () => {
    expect(clampQuantity(0)).toBe(1)
    expect(clampQuantity('5')).toBe(5)
    expect(clampQuantity(5000)).toBe(1000)
    expect(lineTotal({ unitAmountCents: 30000 }, 3)).toBe(90000)
    expect(lineTotal(null, 3)).toBe(0)
  })

  it('reuses the idempotency key on retry and shares double taps', async () => {
    let calls = 0
    const send = vi.fn(async () => {
      calls += 1
      if (calls === 1) throw new Error('network')
      return { ok: true }
    })
    const recorder = createSaleRecorder(send, () => 'key-1')
    await expect(recorder.record({ tier_id: 't1' })).rejects.toThrow('network')
    expect(recorder.pendingKey).toBe('key-1')
    const first = recorder.record({ tier_id: 't1' })
    const second = recorder.record({ tier_id: 't1' })
    expect(first).toBe(second)
    await first
    expect(send).toHaveBeenCalledTimes(2)
    expect(send.mock.calls[1][0].idempotency_key).toBe('key-1')
    expect(recorder.pendingKey).toBeNull()
  })

  it('merges transaction and tier results', () => {
    const sale = normalizeSale(rawSale())
    const recorded = applyTransactionResult(sale, {
      transaction: { id: 'x3', tier_id: 't1', quantity: 1, total_amount_cents: 30000, status: 'recorded' },
      summary: { ...rawSale().summary, transactions_count: 3 },
    })
    expect(recorded.transactions[0].id).toBe('x3')
    expect(recorded.summary.transactionsCount).toBe(3)
    const voided = applyTransactionResult(sale, { transaction: { ...rawSale().transactions[0], status: 'voided' }, summary: rawSale().summary })
    expect(voided.transactions).toHaveLength(2)
    expect(voided.transactions[0].status).toBe('voided')
    const tiered = applyTierResult(sale, { tier: { id: 't0', name: 'VIP', unit_amount_cents: 1, sort_order: -1 }, summary: rawSale().summary })
    expect(tiered.tiers.map((tier) => tier.id)).toEqual(['t0', 't1', 't2'])
  })

  it('uses the agreed copy for sale state and option errors', () => {
    expect(saleErrorMessage({ status: 409, code: 'sale_not_open' })).toBe('Esta venta no está abierta.')
    expect(saleErrorMessage({ status: 409, code: 'tier_inactive' })).toBe('Esta opción ya no está disponible.')
    expect(saleErrorMessage({ status: 409, code: 'duplicate_tier_name' })).toBe('Ya existe una opción con ese nombre.')
    expect(saleErrorMessage({ status: 422, code: 'too_many_tiers' })).toBe('Una venta puede tener como máximo 20 opciones.')
    for (const code of ['sale_not_open', 'tier_inactive', 'duplicate_tier_name', 'too_many_tiers']) {
      expect(saleErrorMessage({ status: 409, code })).not.toContain(code)
    }
  })

  it('maps sale errors to human copy', () => {
    expect(saleErrorMessage({ status: 409, code: 'sale_funds_in_use' })).toContain('No se puede anular esta venta')
    expect(saleErrorMessage({ status: 422, code: 'validation_failed', details: { details: [{ message: 'not_active_course_member' }] } }))
      .toBe('Ese estudiante no pertenece a este curso.')
    expect(saleErrorMessage({ offline: true })).toBe('Necesitas conexión para administrar ventas.')
  })

  it('searches buyers by name or list number', () => {
    const students = buyerStudents([
      { student_id: 's1', list_number: 3, first_names: 'Ana', last_names: 'Pérez' },
      { student_id: 's2', list_number: 4, display_name: 'Luis Gómez' },
      { student_id: null, first_names: 'Sin id' },
    ])
    expect(students).toHaveLength(2)
    expect(searchBuyers(students, 'perez').map((s) => s.id)).toEqual(['s1'])
    expect(searchBuyers(students, '4').map((s) => s.id)).toEqual(['s2'])
  })
})

describe('sale screen', () => {
  it('shows totals, register form, transactions and options for an open sale', () => {
    const html = renderBody(rawSale())
    expect(html).toContain('Recaudado')
    expect(html).toContain('3</strong> unidades vendidas')
    expect(html).toContain('1</strong> anulada')
    expect(html).toContain('Registrar venta')
    expect(html).toContain('Adulto')
    expect(html).not.toContain('value="t2"')
    expect(html).toContain('Ana Pérez')
    expect(html).toContain('Anulada')
    expect(html).toContain('Opciones de la venta de Ana Pérez')
    expect(html).toContain('Inactiva')
    expect(html).toContain('Editar venta')
  })

  it('is read-only when closed', () => {
    const html = renderBody(rawSale({ status: 'closed' }))
    expect(html).toContain('Venta cerrada')
    expect(html).not.toContain('register-sale')
    expect(html).not.toContain('Opciones de la venta')
    expect(html).not.toContain('Agregar opción')
  })

  it('is read-only for viewers and offline', () => {
    const viewer = renderBody(rawSale(), { permissions: permissions(['campus.sales.view']) })
    expect(viewer).not.toContain('register-sale')
    expect(viewer).not.toContain('Editar venta')
    const offline = renderBody(rawSale(), { online: false })
    expect(offline).toContain('Necesitas conexión para administrar ventas.')
    expect(offline).not.toContain('register-sale')
  })

  it('asks to activate an option when none is active', () => {
    const html = renderBody(rawSale({ tiers: [{ id: 't2', name: 'Niño', unit_amount_cents: 1, active: false }] }))
    expect(html).toContain('No hay opciones activas.')
  })
})
