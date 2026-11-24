import { dayKey } from './dates.js'
import { DEFAULT_TIMEZONE } from './permissions.js'

const PAYMENT_ACTIONS = {
  'payment.marked_paid': 'registró un pago',
  'payment.marked_partial': 'registró un pago parcial',
  'payment.marked_pending': 'marcó un pago como pendiente',
  'payment.marked_exempt': 'marcó a un estudiante como exento',
  'payment.amount_changed': 'cambió el monto de un pago',
}

const SUBJECT_ACTIONS = {
  'collection.reminders_enabled': 'activó los recordatorios de una hoja',
  'collection.reminders_disabled': 'desactivó los recordatorios de una hoja',
  'collection.reminder_interval_changed': 'cambió la frecuencia de recordatorios',
  'collection.reminder_manual_run': 'envió recordatorios de pago',
  'collection.reminders_sent': 'Campus envió recordatorios automáticos',
  'access.grant': 'dio acceso a',
  'access.grant_changed': 'cambió el acceso de',
  'access.revoke': 'revocó el acceso de',
}

const COLLECTION_ACTIONS = {
  'collection.created': 'creó la hoja',
  'collection.updated': 'actualizó la hoja',
  'collection.closed': 'cerró la hoja',
  'collection.reopened': 'reabrió la hoja',
  'collection.archived': 'archivó la hoja',
  'collection.participants_added': 'agregó participantes a la hoja',
}

const SALE_ACTIONS = {
  'sale.created': 'creó la venta',
  'sale.updated': 'actualizó la venta',
  'sale.closed': 'cerró la venta',
  'sale.reopened': 'reabrió la venta',
  'sale.archived': 'archivó la venta',
  'sale.tier_created': 'agregó una opción a una venta',
  'sale.tier_updated': 'cambió una opción de una venta',
  'sale.transaction_recorded': 'registró una venta',
  'sale.transaction_voided': 'anuló una venta',
  'sale.ledger_synced': 'actualizó el ingreso de una venta',
}

const SALE_ACTIONS_WITH_TITLE = new Set(['sale.created', 'sale.updated', 'sale.closed', 'sale.reopened', 'sale.archived'])

const MODULES = [
  [/^(sale|collection|collection_payment|transparency_fund_source|transparency_expense|fund_source|expense|contribution|upload)/, 'Tesorería'],
  [/^assignment/, 'Asignaciones'],
  [/^(schedule|schedule_exception)/, 'Horario'],
  [/^(calendar|event)/, 'Calendario'],
  [/^subject/, 'Materias'],
  [/^student/, 'Estudiantes'],
  [/^(notification|push)/, 'Notificaciones'],
  [/^(grant|access)/, 'Acceso'],
  [/^campus_settings/, 'Configuración'],
]

const VERBS = {
  create: 'creó',
  created: 'creó',
  update: 'actualizó',
  updated: 'actualizó',
  delete: 'eliminó',
  deleted: 'eliminó',
  cancel: 'canceló',
  cancelled: 'canceló',
}

const ENTITIES = {
  assignment: 'una asignación',
  subject: 'una materia',
  schedule: 'el horario',
  schedule_exception: 'una excepción de horario',
  event: 'un evento',
  student: 'un estudiante',
  transparency_expense: 'un gasto',
  transparency_fund_source: 'un ingreso',
  grant: 'un acceso',
  campus_settings: 'la configuración',
  upload: 'un archivo',
}

const withSuffix = (base, suffix) => (suffix ? `${base} ${suffix}` : base)
const titleOf = (entry) => entry.after?.title ?? entry.before?.title

/** Human copy for one audit entry. The frontend only reads audit; it never writes it. */
export function describeActivity(entry) {
  const { action } = entry
  if (PAYMENT_ACTIONS[action]) return PAYMENT_ACTIONS[action]
  if (SUBJECT_ACTIONS[action]) {
    const email = action.startsWith('access.') ? (entry.after?.email ?? entry.before?.email) : null
    return withSuffix(SUBJECT_ACTIONS[action], email)
  }
  if (COLLECTION_ACTIONS[action]) return withSuffix(COLLECTION_ACTIONS[action], titleOf(entry))
  if (SALE_ACTIONS[action]) {
    return withSuffix(SALE_ACTIONS[action], SALE_ACTIONS_WITH_TITLE.has(action) ? titleOf(entry) : null)
  }
  if (action === 'ledger.synced') return 'actualizó el ingreso de una hoja'
  if (action === 'settings.updated') return 'cambió la configuración'
  const verb = VERBS[String(action).split('.').at(-1).toLowerCase()] ?? 'modificó'
  return `${verb} ${ENTITIES[entry.entity_type] ?? 'un registro'}`
}

export function normalizeActivity(entry) {
  return {
    id: entry.id,
    at: entry.timestamp,
    actor: String(entry.actor_id ?? '').split('@')[0] || 'Sistema',
    description: describeActivity(entry),
    module: MODULES.find(([pattern]) => pattern.test(entry.entity_type))?.[1] ?? 'Campus',
    viaAI: entry.source === 'admin_ai',
    channel: entry.channel ?? null,
  }
}

/** Groups entries under "Hoy", "Ayer" or "23 de noviembre", preserving order. */
export function groupActivity(entries, timeZone = DEFAULT_TIMEZONE, now = new Date()) {
  const today = dayKey(now, timeZone)
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000), timeZone)
  const groups = new Map()
  for (const entry of entries) {
    const date = new Date(entry.at)
    if (Number.isNaN(date.getTime())) continue
    const key = dayKey(date, timeZone)
    const label = key === today
      ? 'Hoy'
      : key === yesterday
        ? 'Ayer'
        : new Intl.DateTimeFormat('es-DO', { timeZone, day: 'numeric', month: 'long' }).format(date)
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label).push(entry)
  }
  return [...groups]
}
