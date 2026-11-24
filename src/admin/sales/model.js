import { adminErrorMessage } from '../errors.js'
import { centsToAmount, parseCents } from '../money.js'

export const SALE_STATUS = Object.freeze({ OPEN: 'open', CLOSED: 'closed', ARCHIVED: 'archived' })

export const SALE_ERRORS = Object.freeze({
  offline: 'Necesitas conexión para administrar ventas.',
  unavailable: 'Esta venta no está disponible.',
  notOpen: 'Esta venta está cerrada. No se pueden registrar cambios.',
  tierInactive: 'Esa opción ya no está disponible. Elige otra.',
  tierNotFound: 'Esa opción ya no existe. Actualiza la venta.',
  transactionNotFound: 'Ese registro ya no existe. Actualiza la venta.',
  duplicateTier: 'Ya hay una opción con ese nombre.',
  tooManyTiers: 'Una venta puede tener como máximo 20 opciones.',
  tiersRequired: 'Agrega entre 1 y 20 opciones.',
  quantity: 'La cantidad debe ser un número entero entre 1 y 1000.',
  buyerNotMember: 'Ese estudiante no pertenece a este curso.',
  buyerBoth: 'Elige un estudiante o escribe un nombre, no ambos.',
  price: 'El precio debe ser mayor que cero.',
  fundsInUse: 'No se puede anular esta venta porque parte de esos fondos ya está asociada a gastos.',
})

const CODE_ERRORS = {
  sale_not_found: SALE_ERRORS.unavailable,
  sale_not_open: SALE_ERRORS.notOpen,
  tier_not_found: SALE_ERRORS.tierNotFound,
  tier_inactive: SALE_ERRORS.tierInactive,
  transaction_not_found: SALE_ERRORS.transactionNotFound,
  duplicate_tier_name: SALE_ERRORS.duplicateTier,
  too_many_tiers: SALE_ERRORS.tooManyTiers,
  sale_funds_in_use: SALE_ERRORS.fundsInUse,
}

const DETAIL_ERRORS = {
  must_be_integer_between_1_and_1000: SALE_ERRORS.quantity,
  between_1_and_20_tiers_required: SALE_ERRORS.tiersRequired,
  duplicate_tier_name: SALE_ERRORS.duplicateTier,
  not_active_course_member: SALE_ERRORS.buyerNotMember,
  student_or_name_not_both: SALE_ERRORS.buyerBoth,
  must_be_positive: SALE_ERRORS.price,
}

export function saleErrorMessage(error) {
  if (error?.offline) return SALE_ERRORS.offline
  const code = String(error?.code ?? '')
  if (CODE_ERRORS[code]) return CODE_ERRORS[code]
  const details = Array.isArray(error?.details?.details) ? error.details.details : []
  const known = details.find((item) => DETAIL_ERRORS[item.message])
  if (known) return DETAIL_ERRORS[known.message]
  return error?.status === 404 ? SALE_ERRORS.unavailable : adminErrorMessage(error)
}

export function normalizeTier(raw) {
  return {
    id: raw.id,
    name: raw.name,
    unitAmountCents: raw.unit_amount_cents,
    active: raw.active !== false,
    sortOrder: raw.sort_order ?? 0,
  }
}

export function normalizeSaleSummary(raw) {
  return {
    transactionsCount: raw?.transactions_count ?? 0,
    voidedCount: raw?.voided_count ?? 0,
    unitsSold: raw?.units_sold ?? 0,
    revenueCents: raw?.revenue_total_cents ?? 0,
    breakdown: (raw?.breakdown ?? []).map((item) => ({
      tierId: item.tier_id,
      name: item.name,
      unitAmountCents: item.unit_amount_cents,
      active: item.active !== false,
      unitsSold: item.units_sold ?? 0,
      revenueCents: item.revenue_cents ?? 0,
    })),
  }
}

export function normalizeTransaction(raw) {
  return {
    id: raw.id,
    tierId: raw.tier_id,
    tierName: raw.tier_name ?? null,
    quantity: raw.quantity,
    unitAmountCents: raw.unit_amount_cents,
    totalAmountCents: raw.total_amount_cents,
    buyerStudentId: raw.buyer_student_id ?? null,
    buyerName: raw.buyer_name ?? null,
    buyerLabel: raw.buyer_label ?? null,
    note: raw.note ?? null,
    soldAt: raw.sold_at,
    status: raw.status,
    voidedAt: raw.voided_at ?? null,
  }
}

export function normalizeSale(raw) {
  return {
    id: raw.id,
    courseId: raw.course_id,
    title: raw.title,
    description: raw.description ?? null,
    currency: raw.currency,
    status: raw.status,
    visibility: raw.visibility,
    closedAt: raw.closed_at ?? null,
    createdAt: raw.created_at,
    tiers: (raw.tiers ?? []).map(normalizeTier),
    summary: normalizeSaleSummary(raw.summary),
    transactions: Array.isArray(raw.transactions) ? raw.transactions.map(normalizeTransaction) : null,
  }
}

export const isSaleOpen = (sale) => sale?.status === SALE_STATUS.OPEN

export function saleStatusLabel(status) {
  if (status === SALE_STATUS.CLOSED) return 'Venta cerrada'
  if (status === SALE_STATUS.ARCHIVED) return 'Archivada'
  return 'Abierta'
}

export const SALE_VISIBILITY_OPTIONS = Object.freeze([
  {
    value: 'summary',
    label: 'Visible para el curso',
    help: 'Los miembros ven las opciones, las unidades vendidas y el total. Nunca ven compradores.',
  },
  { value: 'admins', label: 'Solo administradores', help: 'Los miembros no ven esta venta.' },
])

export const BUYER = Object.freeze({ STUDENT: 'student', OTHER: 'other', NONE: 'none' })
export const MAX_TIERS = 20
export const MAX_QUANTITY = 1000

export function validateTier({ name, price }) {
  const errors = {}
  if (!String(name ?? '').trim()) errors.name = 'Escribe el nombre de la opción.'
  const cents = parseCents(price)
  if (!cents || cents <= 0) errors.price = 'El precio debe ser mayor que cero.'
  return errors
}

export function validateSale({ title, tiers }) {
  const errors = {}
  if (!String(title ?? '').trim()) errors.title = 'Escribe un título.'
  const list = tiers ?? []
  if (!list.length) errors.tiers = 'Agrega al menos una opción.'
  if (list.length > MAX_TIERS) errors.tiers = 'Máximo 20 opciones.'
  const tierErrors = list.map(validateTier)
  const seen = new Set()
  list.forEach((tier, index) => {
    const key = String(tier.name ?? '').trim().toLowerCase()
    if (!key) return
    if (seen.has(key)) tierErrors[index] = { ...tierErrors[index], name: 'Ya hay una opción con ese nombre.' }
    else seen.add(key)
  })
  if (tierErrors.some((item) => Object.keys(item).length)) errors.tierErrors = tierErrors
  return errors
}

export function salePayload({ title, description, visibility = 'summary', tiers }) {
  const body = {
    title: title.trim(),
    visibility,
    tiers: tiers.map((tier, index) => ({
      name: tier.name.trim(),
      unit_amount: centsToAmount(parseCents(tier.price)),
      sort_order: index,
    })),
  }
  const text = String(description ?? '').trim()
  if (text) body.description = text
  return body
}

export function saleChanges(sale, { title, description, visibility }) {
  const changes = {}
  if (title !== undefined && title.trim() !== sale.title) changes.title = title.trim()
  if (description !== undefined) {
    const text = description.trim()
    if (text !== (sale.description ?? '')) changes.description = text || null
  }
  if (visibility !== undefined && visibility !== sale.visibility) changes.visibility = visibility
  return changes
}

export function tierPayload({ name, priceCents, active, sortOrder } = {}) {
  const body = {}
  if (name !== undefined) body.name = name.trim()
  if (priceCents !== undefined) body.unit_amount = centsToAmount(priceCents)
  if (active !== undefined) body.active = active
  if (sortOrder !== undefined) body.sort_order = sortOrder
  return body
}

export function transactionPayload({ tierId, quantity, buyer = BUYER.NONE, studentId, buyerName, note, idempotencyKey }) {
  const body = { tier_id: tierId, quantity }
  if (buyer === BUYER.STUDENT && studentId) body.buyer_student_id = studentId
  if (buyer === BUYER.OTHER && String(buyerName ?? '').trim()) body.buyer_name = buyerName.trim()
  if (String(note ?? '').trim()) body.note = note.trim()
  if (idempotencyKey) body.idempotency_key = idempotencyKey
  return body
}

export function clampQuantity(value) {
  const number = Math.trunc(Number(value))
  if (!Number.isFinite(number) || number < 1) return 1
  return Math.min(number, MAX_QUANTITY)
}

export const lineTotal = (tier, quantity) => (tier ? tier.unitAmountCents * clampQuantity(quantity) : 0)

export function newIdempotencyKey() {
  return globalThis.crypto?.randomUUID
    ? `sale-${globalThis.crypto.randomUUID()}`
    : `sale-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

/**
 * Records a sale at most once per attempt: a retry after a network failure
 * reuses the same idempotency key, and double taps share the in-flight request.
 */
export function createSaleRecorder(send, makeKey = newIdempotencyKey) {
  let key = null
  let inFlight = null
  return {
    record(payload) {
      if (inFlight) return inFlight
      key ||= makeKey()
      inFlight = Promise.resolve()
        .then(() => send({ ...payload, idempotency_key: key }))
        .then((result) => {
          key = null
          return result
        })
        .finally(() => {
          inFlight = null
        })
      return inFlight
    },
    get pendingKey() {
      return key
    },
    get busy() {
      return inFlight !== null
    },
  }
}

export function applyTransactionResult(sale, { transaction, summary }) {
  if (!sale) return sale
  const next = normalizeTransaction(transaction)
  const list = sale.transactions ?? []
  const exists = list.some((item) => item.id === next.id)
  return {
    ...sale,
    summary: normalizeSaleSummary(summary),
    transactions: exists ? list.map((item) => (item.id === next.id ? next : item)) : [next, ...list],
  }
}

export function applyTierResult(sale, { tier, summary }) {
  if (!sale) return sale
  const next = normalizeTier(tier)
  const tiers = sale.tiers.some((item) => item.id === next.id)
    ? sale.tiers.map((item) => (item.id === next.id ? next : item))
    : [...sale.tiers, next]
  return { ...sale, tiers: tiers.sort((a, b) => a.sortOrder - b.sortOrder), summary: normalizeSaleSummary(summary) }
}

export function buyerStudents(students) {
  return (students ?? [])
    .map((student) => ({
      id: student.student_id,
      listNumber: student.list_number ?? null,
      name: student.display_name || `${student.first_names ?? ''} ${student.last_names ?? ''}`.trim(),
    }))
    .filter((student) => student.id && student.name)
}

const fold = (value) => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export function searchBuyers(students, query) {
  const text = fold(query)
  if (!text) return students
  return students.filter((student) => fold(student.name).includes(text) || String(student.listNumber ?? '') === text)
}

export const unitsSoldLabel =(count) => `${count} ${count === 1 ? 'unidad vendida' : 'unidades vendidas'}`
export const transactionsLabel = (count) => `${count} ${count === 1 ? 'venta registrada' : 'ventas registradas'}`
