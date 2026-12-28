import { dateKeyFromInstant, isOverdue, schoolTimeInstant, timestamp } from './dates.js'
import { SELF_HOSTED } from '../config.js'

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

export function scheduleItems(value) {
  if (Array.isArray(value)) return value
  for (const key of ['schedule', 'classes', 'entries', 'items']) {
    if (Array.isArray(value?.[key])) return value[key]
  }
  return []
}

const SUBJECT_ALIASES = {
  P: { title: 'Pastoral' },
  EF: { title: 'Educación Física' },
  ELO_5: { title: 'Taller' },
  FOL_5: { title: 'Taller', detail: 'Educación Laboral' },
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function firstText(...values) {
  for (const value of values) {
    const cleaned = cleanText(value)
    if (cleaned) return cleaned
  }
  return ''
}

export function normalizeScheduleItem(item) {
  const subject = item?.subject ?? {}
  const period = item?.period ?? item?.time ?? item?.slot ?? {}
  const startsAt = firstText(
    item?.starts_at,
    item?.start_time,
    item?.start_at,
    item?.startsAt,
    item?.startTime,
    item?.start,
    period?.starts_at,
    period?.start_time,
    period?.start,
  )
  const endsAt = firstText(
    item?.ends_at,
    item?.end_time,
    item?.end_at,
    item?.endsAt,
    item?.endTime,
    item?.end,
    period?.ends_at,
    period?.end_time,
    period?.end,
  )
  const category = cleanText(item?.category ?? subject.category)
  const detail = cleanText(item?.detail ?? subject.detail)
  const displayName = cleanText(item?.display_name ?? item?.displayName ?? subject.display_name ?? subject.displayName)
  const rawName = cleanText(subject.name ?? item?.title ?? item?.name)
  const alias = SELF_HOSTED ? undefined : SUBJECT_ALIASES[rawName]
  const prefixedDetail = !SELF_HOSTED && /^(?:MDE|MEE)_/i.test(rawName) ? rawName.replace(/^[^_]+_/, '').trim() : ''

  let title = displayName || category || alias?.title || rawName || 'Clase'
  let normalizedDetail = detail || alias?.detail || prefixedDetail
  if (prefixedDetail && !category && !displayName) title = 'Taller'
  if (normalizedDetail === title) normalizedDetail = ''

  return {
    ...item,
    starts_at: startsAt,
    ends_at: endsAt,
    visualTitle: title,
    visualDetail: normalizedDetail,
    visualKey: [title, normalizedDetail, item?.classroom ?? item?.location ?? '', item?.status ?? ''].join('|').toLocaleLowerCase('es'),
  }
}

export function subjectVisualName(subject) {
  const normalized = normalizeScheduleItem({ subject })
  return normalized.visualDetail
    ? `${normalized.visualTitle} · ${normalized.visualDetail}`
    : normalized.visualTitle
}

export function subjectSlug(subject) {
  const source = cleanText(subject?.slug) || subjectVisualName(subject)
  return source
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function subjectForFilter(subjects, value) {
  const requested = cleanText(value)
  if (!requested) return null
  return arrayData(subjects).find((subject) => subject.id === requested || subjectSlug(subject) === requested) ?? null
}

export function groupConsecutiveSchedule(value) {
  const sorted = scheduleItems(value)
    .map(normalizeScheduleItem)
    .sort((left, right) => String(left.starts_at ?? '').localeCompare(String(right.starts_at ?? '')))

  return sorted.reduce((groups, item) => {
    const previous = groups.at(-1)
    if (previous && previous.visualKey === item.visualKey && previous.ends_at === item.starts_at) {
      previous.ends_at = item.ends_at
      previous.groupedIds = [...previous.groupedIds, item.id].filter(Boolean)
      return groups
    }
    groups.push({ ...item, groupedIds: item.id ? [item.id] : [] })
    return groups
  }, [])
}

export function scheduleTemporalState(item, selectedDate, now = new Date()) {
  const normalized = item?.starts_at || item?.ends_at ? item : normalizeScheduleItem(item)
  const current = new Date(now).getTime()
  const start = schoolTimeInstant(selectedDate, normalized.starts_at)?.getTime()
  const end = schoolTimeInstant(selectedDate, normalized.ends_at)?.getTime()
  if (!Number.isFinite(current) || !Number.isFinite(start)) return 'unknown'
  if (Number.isFinite(end) && current >= end) return 'past'
  if (current >= start && (!Number.isFinite(end) || current < end)) return 'current'
  return 'future'
}

export function currentAndNextSchedule(value, selectedDate, now = new Date()) {
  const items = groupConsecutiveSchedule(value)
  const states = items.map((item) => scheduleTemporalState(item, selectedDate, now))
  const currentIndex = states.findIndex((state) => state === 'current')
  const nextIndex = states.findIndex((state) => state === 'future')
  return {
    current: currentIndex >= 0 ? items[currentIndex] : null,
    next: nextIndex >= 0 ? items[nextIndex] : null,
    finished: items.length > 0 && states.every((state) => state === 'past'),
  }
}

export function isSchedulePause(item) {
  const normalized = item?.visualTitle ? item : normalizeScheduleItem(item)
  const text = `${normalized.visualTitle} ${normalized.visualDetail}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return /\b(receso|almuerzo)\b/.test(text)
}

export function isNonSubjectScheduleBlock(item) {
  const normalized = item?.visualTitle ? item : normalizeScheduleItem(item)
  const text = `${normalized.visualTitle} ${normalized.visualDetail}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return isSchedulePause(normalized) || /\bacto civico\b/.test(text)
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

export function isImportantInstitutionalEvent(activity) {
  const source = activity?.source ?? activity ?? {}
  if (source.important === true || ['IMPORTANT', 'URGENT'].includes(source.urgency_level)) return true
  return /eucarist[ií]a|acto\s+(?:c[ií]vico|especial)|actividad\s+especial/i.test(activity?.title ?? source.title ?? '')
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

export function upcomingAssignments(assignments, now = new Date()) {
  const current = new Date(now).getTime()
  return arrayData(assignments)
    .filter((assignment) => {
      const due = timestamp(assignment?.due_at)
      return assignment?.status === 'pending' && due !== null && due > current
    })
    .sort((left, right) => timestamp(left.due_at) - timestamp(right.due_at))
}

export function visualStatus(assignment, now = new Date()) {
  return isOverdue(assignment, now) ? 'Vencida' : STATUS_LABELS[assignment.status] ?? assignment.status
}
