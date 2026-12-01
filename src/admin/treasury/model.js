export const PAYMENT_STATUS = Object.freeze({
  PAID: 'paid',
  PARTIAL: 'partial',
  PENDING: 'pending',
  EXEMPT: 'exempt',
})

export const VISIBILITY_OPTIONS = Object.freeze([
  { value: 'summary', label: 'Resumen', help: 'Los miembros ven los totales y su propio estado.' },
  { value: 'full', label: 'Lista completa', help: 'Los miembros ven quién pagó y quién falta.' },
  { value: 'admins', label: 'Solo administradores', help: 'Los miembros solo ven su propio estado.' },
])

/** Which actions the payment sheet offers from each status. The backend still validates. */
export const PAYMENT_TRANSITIONS = Object.freeze({
  pending: ['paid', 'partial', 'exempt'],
  partial: ['paid', 'partial', 'pending'],
  paid: ['pending'],
  exempt: ['pending'],
})

export const REMINDER_DEFAULTS = Object.freeze({ enabled: true, intervalDays: 3 })
export const REMINDER_RANGE = Object.freeze({ min: 1, max: 30 })

export const PAYMENT_FILTERS = Object.freeze([
  { value: 'all', label: 'Todos' },
  { value: PAYMENT_STATUS.PENDING, label: 'Pendientes' },
  { value: PAYMENT_STATUS.PARTIAL, label: 'Parciales' },
  { value: PAYMENT_STATUS.PAID, label: 'Pagados' },
  { value: PAYMENT_STATUS.EXEMPT, label: 'Exentos' },
])

export function normalizeSummary(raw) {
  return {
    participants: raw.participants_count,
    paid: raw.paid_count,
    partial: raw.partial_count,
    pending: raw.pending_count,
    exempt: raw.exempt_count,
    expectedCents: raw.expected_total_cents,
    collectedCents: raw.collected_total_cents,
    remainingCents: raw.remaining_total_cents,
    progress: raw.progress_percentage,
  }
}

export function normalizePayment(raw) {
  return {
    id: raw.id,
    studentId: raw.student_id,
    listNumber: raw.list_number,
    name: raw.name,
    group: raw.group ?? null,
    status: raw.status,
    expectedCents: raw.expected_amount_cents,
    paidCents: raw.paid_amount_cents,
    remainingCents: raw.remaining_amount_cents,
    paidAt: raw.paid_at,
    lastReminderAt: raw.last_reminder_at ?? null,
    reminderCount: raw.reminder_count ?? 0,
    recordedBy: raw.recorded_by,
    revertedAt: raw.reverted_at,
    note: raw.note,
  }
}

export function normalizeReminders(raw) {
  return {
    enabled: raw?.enabled ?? false,
    intervalDays: raw?.interval_days ?? REMINDER_DEFAULTS.intervalDays,
    eligibleCount: raw?.eligible_count ?? 0,
    lastRunAt: raw?.last_run_at ?? null,
    nextRunAt: raw?.next_run_at ?? null,
    sentTotal: raw?.reminders_sent_total ?? 0,
  }
}

export function normalizeCollection(raw) {
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description,
    amountPerMemberCents: raw.amount_per_member_cents,
    currency: raw.currency,
    dueAt: raw.due_at,
    status: raw.status,
    visibility: raw.visibility,
    closedAt: raw.closed_at,
    summary: normalizeSummary(raw.summary),
    payments: (raw.payments ?? []).map(normalizePayment),
    reminders: normalizeReminders(raw.reminders),
    publicShare: { enabled: raw.public?.enabled === true, path: raw.public?.path ?? null },
  }
}

export function normalizeTreasury(raw) {
  return {
    currency: raw.currency,
    receivedCents: raw.received_total_cents,
    spentCents: raw.spent_total_cents,
    availableCents: raw.available_cents,
    openCollections: (raw.open_collections ?? []).map(normalizeCollection),
  }
}

export const isOpen = (collection) => collection?.status === 'open'

function fundSourceLabel(value) {
  if (typeof value === 'string' && value.trim()) return value
  if (typeof value?.name === 'string' && value.name.trim()) return value.name
  return 'No especificado'
}

/** Only same-origin paths or http(s) URLs are linkable. */
export function safeReceiptHref(receipt) {
  const value = typeof receipt === 'string' ? receipt : receipt?.public_path ?? receipt?.url
  if (typeof value !== 'string' || !value) return null
  if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) return value
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

/** One item of GET /courses/:id/transparency/expenses. `amount` is a decimal string. */
export function normalizeExpense(raw) {
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description ?? null,
    amount: raw.amount,
    spentAt: raw.spent_at,
    fundSourceId: raw.fund_source_id ?? null,
    fundSource: fundSourceLabel(raw.fund_source),
    receiptHref: safeReceiptHref(raw.receipt),
    createdAt: raw.created_at,
  }
}

/** Applies a single payment mutation response without refetching the whole sheet. */
export function applyPaymentResult(collection, result) {
  if (!collection) return collection
  const payment = normalizePayment(result.payment)
  return {
    ...collection,
    payments: collection.payments.map((item) => (item.studentId === payment.studentId ? payment : item)),
    summary: normalizeSummary(result.summary),
  }
}

export function parseReminderInterval(value) {
  const text = String(value ?? '').trim()
  if (!/^\d+$/.test(text)) return null
  const days = Number(text)
  return days >= REMINDER_RANGE.min && days <= REMINDER_RANGE.max ? days : null
}

export function normalizeSearch(value) {
  return String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/** A number searches by list number; words must all appear in the name, accents ignored. */
export function matchesPaymentSearch(payment, query) {
  const text = normalizeSearch(query)
  if (!text) return true
  if (/^\d+$/.test(text)) return payment.listNumber === Number(text)
  const name = normalizeSearch(payment.name)
  return text.split(/\s+/).every((word) => name.includes(word))
}

/** `keep` holds rows just changed so they do not vanish from the current filter mid-task. */
export function filterPayments(payments, { query = '', filter = 'all', keep = new Set() } = {}) {
  return payments.filter((payment) => matchesPaymentSearch(payment, query)
    && (filter === 'all' || payment.status === filter || keep.has(payment.studentId)))
}

export function countPayments(payments) {
  return payments.reduce((counts, payment) => {
    counts.all += 1
    counts[payment.status] += 1
    return counts
  }, { all: 0, paid: 0, partial: 0, pending: 0, exempt: 0 })
}

/** Partial-payment validation: `complete` means the entered total covers the expected amount. */
export function partialAmountState(cents, expectedCents) {
  if (!Number.isSafeInteger(cents) || cents <= 0) return 'invalid'
  return cents >= expectedCents ? 'complete' : null
}

export function formatListNumber(value) {
  return Number.isInteger(value) ? String(value).padStart(2, '0') : ''
}

/** Edit-sheet diff: only changed fields are sent. */
export function collectionChanges(collection, form) {
  const changes = {}
  const title = form.title.trim()
  const description = form.description.trim() || null
  const dueDate = form.dueDate || null
  if (title !== collection.title) changes.title = title
  if (description !== (collection.description ?? null)) changes.description = description
  if (dueDate !== (collection.dueAt ? collection.dueAt.slice(0, 10) : null)) changes.due_at = dueDate
  if (form.visibility !== collection.visibility) changes.visibility = form.visibility
  return changes
}

export function activeStudents(students) {
  return (students ?? [])
    .filter((student) => student.status === 'active')
    .map((student) => ({
      id: student.id,
      listNumber: student.list_number,
      name: `${student.first_names} ${student.last_names}`.trim(),
    }))
}

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

/** Human lines for a send-now result. */
export function reminderRunLines(result) {
  if (result.eligible === 0) return ['Nadie tiene pagos pendientes o parciales en esta hoja.']
  const lines = [result.sent
    ? `${plural(result.sent, 'recordatorio enviado', 'recordatorios enviados')}.`
    : 'No se envió ningún recordatorio nuevo.']
  if (result.no_push_subscription) {
    lines.push(`${plural(result.no_push_subscription, 'persona todavía no tiene', 'personas todavía no tienen')} notificaciones configuradas.`)
  }
  if (result.skipped) {
    lines.push(`${plural(result.skipped, 'persona ya recibió', 'personas ya recibieron')} un recordatorio hace poco.`)
  }
  return lines
}

export { plural }

/**
 * Splits payments into one section per course/group when the sheet mixes groups.
 * Returns null for a single-group sheet so the flat list is unchanged. Per-section totals
 * are computed from ALL payments of the group (not the filtered ones) so search never skews them.
 */
export function groupPayments(visible, all) {
  const labels = [...new Set(all.map((payment) => payment.group ?? ''))]
  if (labels.length < 2) return null
  return labels
    .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
    .map((label) => {
      const members = all.filter((payment) => (payment.group ?? '') === label)
      const counted = members.filter((payment) => payment.status !== PAYMENT_STATUS.EXEMPT)
      return {
        label: label || 'Sin curso',
        items: visible.filter((payment) => (payment.group ?? '') === label),
        total: members.length,
        paid: members.filter((payment) => payment.status === PAYMENT_STATUS.PAID).length,
        collectedCents: counted.reduce((sum, payment) => sum + payment.paidCents, 0),
        expectedCents: counted.reduce((sum, payment) => sum + payment.expectedCents, 0),
      }
    })
}
