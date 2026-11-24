import { adminFetch, coursePath, encode } from '../client.js'
import { normalizeSale, normalizeSaleSummary, normalizeTier, normalizeTransaction } from './model.js'

const salePath = (courseId, saleId) => `${coursePath(courseId)}/sales/${encode(saleId)}`

export async function listSales(courseId, { status } = {}, signal) {
  const query = status ? `?status=${encode(status)}` : ''
  return (await adminFetch(`${coursePath(courseId)}/sales${query}`, { signal })).map(normalizeSale)
}

export async function getSale(courseId, saleId, signal) {
  return normalizeSale(await adminFetch(salePath(courseId, saleId), { signal }))
}

export async function createSale(courseId, body) {
  return normalizeSale(await adminFetch(`${coursePath(courseId)}/sales`, { method: 'POST', body }))
}

/** Edits title/description/visibility or changes status (open, closed, archived). */
export async function updateSale(courseId, saleId, body) {
  return normalizeSale(await adminFetch(salePath(courseId, saleId), { method: 'PATCH', body }))
}

const tierResult = (result) => ({
  tier: result.tier,
  summary: result.summary,
  model: { tier: normalizeTier(result.tier), summary: normalizeSaleSummary(result.summary) },
})

export async function createTier(courseId, saleId, body) {
  return tierResult(await adminFetch(`${salePath(courseId, saleId)}/tiers`, { method: 'POST', body }))
}

export async function updateTier(courseId, saleId, tierId, body) {
  return tierResult(await adminFetch(`${salePath(courseId, saleId)}/tiers/${encode(tierId)}`, { method: 'PATCH', body }))
}

const transactionResult = (result) => ({
  transaction: result.transaction,
  summary: result.summary,
  changed: result.changed,
  model: { transaction: normalizeTransaction(result.transaction), summary: normalizeSaleSummary(result.summary) },
})

export async function recordTransaction(courseId, saleId, body) {
  return transactionResult(await adminFetch(`${salePath(courseId, saleId)}/transactions`, { method: 'POST', body }))
}

/** Voids are never physical deletes: the record stays in history, marked as voided. */
export async function voidTransaction(courseId, saleId, transactionId, reason) {
  return transactionResult(await adminFetch(`${salePath(courseId, saleId)}/transactions/${encode(transactionId)}/void`, {
    method: 'POST',
    body: reason ? { reason } : {},
  }))
}
