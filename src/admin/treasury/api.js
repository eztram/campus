import { adminFetch, coursePath, encode } from '../client.js'
import { centsToAmount } from '../money.js'
import { normalizeCollection, normalizeExpense, normalizeTreasury } from './model.js'

const collectionPath = (courseId, collectionId) => `${coursePath(courseId)}/collections/${encode(collectionId)}`
const paymentPath = (courseId, collectionId, studentId) => `${collectionPath(courseId, collectionId)}/payments/${encode(studentId)}`
const transparencyPath = (courseId) => `${coursePath(courseId)}/transparency`

export async function getTreasury(courseId, signal) {
  return normalizeTreasury(await adminFetch(`${coursePath(courseId)}/treasury`, { signal }))
}

export async function listCollections(courseId, status, signal) {
  const query = status ? `?status=${encode(status)}` : ''
  return (await adminFetch(`${coursePath(courseId)}/collections${query}`, { signal })).map(normalizeCollection)
}

export async function getCollection(courseId, collectionId, signal) {
  return normalizeCollection(await adminFetch(collectionPath(courseId, collectionId), { signal }))
}

export function collectionPayload({
  title,
  description,
  amountCents,
  dueDate,
  visibility,
  studentIds,
  remindersEnabled = true,
  reminderIntervalDays = 3,
}) {
  const body = {
    title,
    amount: centsToAmount(amountCents),
    visibility,
    reminders_enabled: remindersEnabled,
    reminder_interval_days: reminderIntervalDays,
  }
  if (description) body.description = description
  if (dueDate) body.due_at = dueDate
  if (studentIds) body.student_ids = studentIds
  return body
}

export async function createCollection(courseId, input) {
  return normalizeCollection(await adminFetch(`${coursePath(courseId)}/collections`, {
    method: 'POST',
    body: collectionPayload(input),
  }))
}

export async function updateCollection(courseId, collectionId, changes) {
  return normalizeCollection(await adminFetch(collectionPath(courseId, collectionId), { method: 'PATCH', body: changes }))
}

export const closeCollection = (courseId, collectionId) => updateCollection(courseId, collectionId, { status: 'closed' })
export const reopenCollection = (courseId, collectionId) => updateCollection(courseId, collectionId, { status: 'open' })

export function reminderChanges({ enabled, intervalDays }) {
  const body = {}
  if (enabled !== undefined) body.reminders_enabled = enabled
  if (intervalDays !== undefined) body.reminder_interval_days = intervalDays
  return body
}

export const updateReminders = (courseId, collectionId, input) => updateCollection(courseId, collectionId, reminderChanges(input))

export function sendRemindersNow(courseId, collectionId) {
  return adminFetch(`${collectionPath(courseId, collectionId)}/reminders/send-now`, { method: 'POST', body: {} })
}

export async function addAllActiveParticipants(courseId, collectionId) {
  const result = await adminFetch(`${collectionPath(courseId, collectionId)}/participants`, {
    method: 'POST',
    body: { all_active: true },
  })
  return { added: result.added, collection: normalizeCollection(result) }
}

export async function setPublicSharing(courseId, collectionId, changes) {
  return normalizeCollection(await adminFetch(`${collectionPath(courseId, collectionId)}/sharing`, { method: 'POST', body: changes }))
}

const paymentAction = (action) => (courseId, collectionId, studentId) => adminFetch(
  `${paymentPath(courseId, collectionId, studentId)}/${action}`,
  { method: 'POST', body: {} },
)

export const markPaid = paymentAction('mark-paid')
export const markPending = paymentAction('mark-pending')
export const markExempt = paymentAction('mark-exempt')

export function markPartial(courseId, collectionId, studentId, cents) {
  return adminFetch(`${paymentPath(courseId, collectionId, studentId)}/mark-partial`, {
    method: 'POST',
    body: { amount: centsToAmount(cents) },
  })
}

export function changeExpectedAmount(courseId, collectionId, studentId, cents) {
  return adminFetch(paymentPath(courseId, collectionId, studentId), {
    method: 'PATCH',
    body: { amount: centsToAmount(cents) },
  })
}

export async function listFundSources(courseId, signal) {
  return (await adminFetch(`${transparencyPath(courseId)}/fund-sources`, { signal }))
    .map((source) => ({ id: source.id, name: source.name }))
}

/** Course-scoped expense list. The response is the array itself, not a statement object. */
export async function listCourseExpenses(courseId, signal) {
  const raw = await adminFetch(`${transparencyPath(courseId)}/expenses`, { signal })
  return (Array.isArray(raw) ? raw : []).map(normalizeExpense)
}

export function contributionPayload({ name, amountCents, date, description }) {
  const body = { name, amount: centsToAmount(amountCents), received_at: date }
  if (description) body.description = description
  return body
}

export function createContribution(courseId, input) {
  return adminFetch(`${transparencyPath(courseId)}/fund-sources`, { method: 'POST', body: contributionPayload(input) })
}

export function expensePayload({ title, amountCents, date, description, sourceId, receiptUploadId }) {
  const body = { title, amount: centsToAmount(amountCents), spent_at: date }
  if (description) body.description = description
  if (sourceId) body.fund_source_id = sourceId
  if (receiptUploadId) body.receipt_upload_id = receiptUploadId
  return body
}

export function createExpense(courseId, input) {
  return adminFetch(`${transparencyPath(courseId)}/expenses`, { method: 'POST', body: expensePayload(input) })
}

export const RECEIPT_TYPES = Object.freeze(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
export const isReceiptType = (file) => RECEIPT_TYPES.includes(file?.type)
