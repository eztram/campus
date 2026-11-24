import { adminFetch } from '../admin/client.js'
import { normalizeSummary } from '../admin/treasury/model.js'
import { normalizeSaleSummary, normalizeTier } from '../admin/sales/model.js'

const memberCourse = (courseId) => `/api/account/courses/${encodeURIComponent(courseId)}`

const person = (raw) => ({ listNumber: raw.list_number, name: raw.name })

/**
 * Member view of a collection: only this person's own status, plus the totals or
 * lists that the sheet's visibility allows the backend to return.
 */
export function normalizeMemberCollection(raw) {
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description,
    amountPerMemberCents: raw.amount_per_member_cents,
    currency: raw.currency,
    dueAt: raw.due_at,
    status: raw.status,
    visibility: raw.visibility,
    myPayment: raw.my_payment
      ? {
        status: raw.my_payment.status,
        expectedCents: raw.my_payment.expected_amount_cents,
        paidCents: raw.my_payment.paid_amount_cents,
        remainingCents: raw.my_payment.remaining_amount_cents,
        paidAt: raw.my_payment.paid_at,
      }
      : null,
    summary: raw.summary ? normalizeSummary(raw.summary) : null,
    paid: raw.paid ? raw.paid.map(person) : null,
    pending: raw.pending ? raw.pending.map(person) : null,
    partial: raw.partial
      ? raw.partial.map((item) => ({ ...person(item), paidCents: item.paid_amount_cents, expectedCents: item.expected_amount_cents }))
      : null,
  }
}

/** Sales never expose buyers to members, and a sale is never a debt. */
export function normalizeMemberSale(raw) {
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description ?? null,
    currency: raw.currency,
    status: raw.status,
    tiers: (raw.tiers ?? []).map(normalizeTier),
    summary: { ...normalizeSaleSummary(raw.summary), voidedCount: 0 },
  }
}

export async function getMemberCollections(courseId, signal) {
  return (await adminFetch(`${memberCourse(courseId)}/collections`, { signal })).map(normalizeMemberCollection)
}

export async function getMemberCollection(courseId, collectionId, signal) {
  return normalizeMemberCollection(await adminFetch(`${memberCourse(courseId)}/collections/${encodeURIComponent(collectionId)}`, { signal }))
}

export async function getMemberTreasury(courseId, signal) {
  const raw = await adminFetch(`${memberCourse(courseId)}/treasury`, { signal })
  return {
    currency: raw.currency,
    receivedCents: raw.received_total_cents,
    spentCents: raw.spent_total_cents,
    availableCents: raw.available_cents,
  }
}

export async function getMemberSales(courseId, signal) {
  return (await adminFetch(`${memberCourse(courseId)}/sales`, { signal })).map(normalizeMemberSale)
}

export async function getMemberSale(courseId, saleId, signal) {
  return normalizeMemberSale(await adminFetch(`${memberCourse(courseId)}/sales/${encodeURIComponent(saleId)}`, { signal }))
}

export function normalizeMemberReply(raw) {
  return {
    conversationId: raw.conversation_id ?? null,
    message: raw.message,
    overdue: Array.isArray(raw.data?.overdue)
      ? raw.data.overdue.map((item) => ({
        id: item.id,
        title: item.title,
        dueAt: item.due_at,
        subject: item.subject?.short_name ?? item.subject?.name ?? null,
      }))
      : [],
    suggestions: raw.suggestions ?? [],
  }
}

export async function askAssistant(courseId, message, conversationId) {
  const body = { message }
  if (conversationId) body.conversation_id = conversationId
  return normalizeMemberReply(await adminFetch(`${memberCourse(courseId)}/ai/chat`, { method: 'POST', body, envelope: 'flat' }))
}

export const isFeatureDisabled = (error) => error?.status === 403 && error?.code === 'feature_disabled'
