import { dateKeyFromInstant, isOverdue, timestamp } from './dates.js'

export const TYPE_LABELS = {
  homework: 'Tarea',
  exam: 'Examen',
  presentation: 'Presentación',
  project: 'Proyecto',
  reading: 'Lectura',
  other: 'Otro',
  event: 'Evento',
  reminder: 'Recordatorio',
  class: 'Clase',
}

export const STATUS_LABELS = {
  pending: 'Pendiente',
  completed: 'Completada',
  cancelled: 'Cancelada',
}

export const URGENCY_LABELS = {
  LOW: 'Baja',
  UPCOMING: 'Próxima',
  IMPORTANT: 'Importante',
  URGENT: 'Urgente',
}

export function arrayData(value) {
  return Array.isArray(value) ? value : []
}

export function calendarActivities(value) {
  return arrayData(value).flatMap((entry, index) => {
    if (!entry || typeof entry !== 'object') return []
    const source = entry.assignment ?? entry.event ?? entry.schedule_exception ?? entry
    const at = entry.at ?? source.at ?? source.starts_at ?? source.due_at ?? source.date
    if (!at) return []
    const kind = entry.kind ?? (entry.assignment ? 'assignment' : entry.event ? 'event' : source.type ?? 'event')

    return [{
      id: source.id ?? `${kind}-${at}-${index}`,
      kind,
      type: source.type ?? kind,
      title: source.title ?? source.name ?? 'Actividad',
      at,
      endsAt: source.ends_at ?? null,
      subject: source.subject ?? null,
      location: source.location ?? source.classroom ?? null,
      source,
    }]
  }).sort((left, right) => (timestamp(left.at) ?? 0) - (timestamp(right.at) ?? 0))
}

export function activitiesForDate(activities, key) {
  return activities.filter((activity) => {
    const start = dateKeyFromInstant(activity.at)
    const end = activity.endsAt ? dateKeyFromInstant(activity.endsAt) : start
    return start && end && key >= start && key <= end
  })
}

export function filteredAssignments(assignments, view, now = new Date()) {
  return arrayData(assignments).filter((assignment) => {
    const overdue = isOverdue(assignment, now)
    if (view === 'overdue') return overdue
    if (view === 'history') return overdue || assignment.status === 'completed' || assignment.status === 'cancelled'
    return assignment.status === 'pending' && !overdue
  }).sort((left, right) => {
    const first = timestamp(left.due_at) ?? Number.MAX_SAFE_INTEGER
    const second = timestamp(right.due_at) ?? Number.MAX_SAFE_INTEGER
    return view === 'history' ? second - first : first - second
  })
}

export function visualStatus(assignment, now = new Date()) {
  return isOverdue(assignment, now) ? 'Vencida' : STATUS_LABELS[assignment.status] ?? assignment.status
}
