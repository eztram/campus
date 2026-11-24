import { adminErrorMessage } from '../errors.js'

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

export const unitsSoldLabel = (count) => `${count} ${count === 1 ? 'unidad vendida' : 'unidades vendidas'}`
export const transactionsLabel = (count) => `${count} ${count === 1 ? 'venta registrada' : 'ventas registradas'}`
