import { ADMIN_MESSAGES, adminErrorMessage } from '../errors.js'
import { PERMISSIONS } from '../permissions.js'

export const ASSIGNMENT_TYPES = Object.freeze([
  { value: 'homework', label: 'Tarea' },
  { value: 'exam', label: 'Examen' },
  { value: 'presentation', label: 'Presentación' },
  { value: 'project', label: 'Proyecto' },
  { value: 'reading', label: 'Lectura' },
  { value: 'other', label: 'Otro' },
])
export const TYPE_LABEL = Object.fromEntries(ASSIGNMENT_TYPES.map((type) => [type.value, type.label]))
export const STATUS_LABEL = { pending: 'Pendiente', completed: 'Completada', cancelled: 'Cancelada' }
export const DEFAULT_TIME = '08:00'

export const ASSIGNMENT_FILTERS = Object.freeze([
  { value: 'all', label: 'Todas' },
  { value: 'upcoming', label: 'Próximas' },
  { value: 'overdue', label: 'Atrasadas' },
  { value: 'nodate', label: 'Sin fecha' },
])

export const ASSIGNMENT_MESSAGES = Object.freeze({
  notFound: 'Esta asignación no está disponible.',
  tooLarge: 'El archivo es demasiado grande (máximo 25 MB).',
  fileType: 'Ese tipo de archivo no se puede adjuntar.',
  badUrl: 'Revisa el enlace: debe empezar con https:// o http://.',
  badYoutube: 'Ese enlace no es un video de YouTube válido.',
  resourceDenied: 'No tienes permiso para gestionar el material.',
  offlineCreate: 'Necesitas conexión para crear una asignación.',
  offlineAddResource: 'Necesitas conexión para añadir material.',
  offlineRemoveResource: 'Necesitas conexión para quitar material.',
})

export function assignmentPermissions(capabilities) {
  return {
    create: capabilities.canAdmin(PERMISSIONS.ASSIGNMENTS_CREATE),
    edit: capabilities.canAdmin(PERMISSIONS.ASSIGNMENTS_EDIT),
    delete: capabilities.canAdmin(PERMISSIONS.ASSIGNMENTS_DELETE),
    upload: capabilities.canAdmin(PERMISSIONS.RESOURCES_UPLOAD) && capabilities.featureEnabled('resources'),
    deleteResource: capabilities.canAdmin(PERMISSIONS.RESOURCES_DELETE),
    notify: capabilities.canAdmin(PERMISSIONS.NOTIFICATIONS_SEND) && capabilities.featureEnabled('notifications'),
    ai: capabilities.canUseAdminAI(),
  }
}

export const canAttachFiles = (capabilities) => capabilities.featureEnabled('resources')
  && capabilities.canAdmin(PERMISSIONS.RESOURCES_UPLOAD)

export function normalizeAdminAssignment(raw) {
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description,
    subjectId: raw.subject_id,
    subject: {
      id: raw.subject_id,
      name: raw.subject_name,
      displayName: raw.subject_display_name ?? raw.subject_name,
      shortName: raw.subject_short_name,
    },
    type: raw.type,
    dueAt: raw.due_at,
    status: raw.status,
    source: raw.source,
    resourceCount: (raw.resources ?? []).length,
    resources: raw.resources ?? [],
    updatedAt: raw.updated_at,
  }
}

export const normalizeSubjectOption = (raw) => ({ id: raw.id, name: raw.name, label: raw.display_name || raw.name })

const time = (value) => new Date(value).getTime()
const isUpcoming = (assignment, now) => Boolean(assignment.dueAt) && time(assignment.dueAt) >= now.getTime()
const isOverdue = (assignment, now) => Boolean(assignment.dueAt)
  && time(assignment.dueAt) < now.getTime()
  && assignment.status === 'pending'
const fold = (value) => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

function matchesQuery(assignment, query) {
  const text = fold(query)
  if (!text) return true
  const haystack = fold([
    assignment.title,
    assignment.subject.displayName,
    assignment.subject.name,
    assignment.subject.shortName,
    assignment.description,
  ].join(' '))
  return text.split(/\s+/).every((word) => haystack.includes(word))
}

export function filterAssignments(assignments, { query = '', filter = 'all', subjectId = '' } = {}, now = new Date()) {
  return assignments.filter((assignment) => {
    if (!matchesQuery(assignment, query)) return false
    if (subjectId && assignment.subjectId !== subjectId) return false
    if (filter === 'upcoming') return isUpcoming(assignment, now)
    if (filter === 'overdue') return isOverdue(assignment, now)
    if (filter === 'nodate') return !assignment.dueAt
    return true
  })
}

/** Upcoming soonest first, then undated, then past most recent first. */
export function groupAssignments(assignments, now = new Date()) {
  const upcoming = assignments.filter((item) => isUpcoming(item, now)).sort((a, b) => time(a.dueAt) - time(b.dueAt))
  const undated = assignments.filter((item) => !item.dueAt)
  const past = assignments.filter((item) => item.dueAt && !isUpcoming(item, now)).sort((a, b) => time(b.dueAt) - time(a.dueAt))
  return [
    { key: 'upcoming', label: 'Próximas', items: upcoming },
    { key: 'nodate', label: 'Sin fecha', items: undated },
    { key: 'past', label: 'Pasadas', items: past },
  ].filter((group) => group.items.length)
}

/** Splits an instant into local date and time inputs for the course timezone. */
export function toLocalInputs(dueAt, timeZone) {
  if (!dueAt) return { date: '', time: DEFAULT_TIME }
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(dueAt)).map((part) => [part.type, part.value]))
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

/** Local wall time sent without offset; the backend applies the course timezone. */
export function toDueAt(date, timeValue) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) return null
  return `${date}T${/^\d{2}:\d{2}$/.test(timeValue ?? '') ? timeValue : DEFAULT_TIME}`
}

export const emptyAssignmentForm = () => ({ subjectId: '', title: '', description: '', date: '', time: DEFAULT_TIME, type: 'homework' })

export function assignmentForm(assignment, timeZone) {
  const { date, time: localTime } = toLocalInputs(assignment.dueAt, timeZone)
  return {
    subjectId: assignment.subjectId,
    title: assignment.title,
    description: assignment.description ?? '',
    date,
    time: localTime,
    type: assignment.type,
  }
}

export function validateAssignment(form) {
  const errors = {}
  if (!form.subjectId) errors.subjectId = 'Elige una materia.'
  if (!form.title.trim()) errors.title = 'Escribe un título.'
  if (!toDueAt(form.date, form.time)) errors.date = 'Elige la fecha de entrega.'
  if (!TYPE_LABEL[form.type]) errors.type = 'Elige un tipo.'
  return errors
}

export function assignmentPayload(form) {
  const body = {
    subject_id: form.subjectId,
    title: form.title.trim(),
    type: form.type,
    due_at: toDueAt(form.date, form.time),
    status: 'pending',
  }
  const description = form.description.trim()
  if (description) body.description = description
  return body
}

export function assignmentChanges(initial, form) {
  const changes = {}
  if (form.subjectId !== initial.subjectId) changes.subject_id = form.subjectId
  if (form.title.trim() !== initial.title.trim()) changes.title = form.title.trim()
  if (form.description.trim() !== initial.description.trim()) changes.description = form.description.trim() || null
  if (form.type !== initial.type) changes.type = form.type
  const dueAt = toDueAt(form.date, form.time)
  if (dueAt !== toDueAt(initial.date, initial.time)) changes.due_at = dueAt
  return changes
}

export function formChanged(initial, form) {
  return ['subjectId', 'title', 'description', 'date', 'time', 'type'].some((key) => (initial[key] ?? '') !== (form[key] ?? ''))
}

export const UPLOAD_EXTENSIONS = Object.freeze([
  '.pdf', '.txt', '.md', '.csv', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.jpg', '.jpeg', '.png', '.webp',
])
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024

/** `type` for unsupported extensions, `size` above 25 MB, otherwise null. */
export function uploadProblem(file) {
  const name = String(file?.name ?? '').toLowerCase()
  if (!UPLOAD_EXTENSIONS.some((extension) => name.endsWith(extension))) return 'type'
  return file.size > MAX_UPLOAD_BYTES ? 'size' : null
}

export function isSafeLink(value) {
  try {
    const url = new URL(String(value ?? '').trim())
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password
  } catch {
    return false
  }
}

export function isYoutubeLink(value) {
  if (!isSafeLink(value)) return false
  const host = new URL(value.trim()).hostname.toLowerCase().replace(/^www\./, '')
  return ['youtu.be', 'youtube.com', 'm.youtube.com'].includes(host)
}

export function linkResourcePayload(type, url, title) {
  const body = { type, url: url.trim() }
  if (title?.trim()) body.title = title.trim()
  return body
}

export function notificationPayload(assignment, kind = 'updated') {
  const subject = assignment.subject.displayName || assignment.subject.name
  return {
    title: kind === 'created' ? 'Nueva asignación' : 'Asignación actualizada',
    body: `${assignment.title} — ${subject}`,
    url: `/asignaciones/${assignment.id}`,
  }
}

/** "Hoy · 3:00 p. m.", "Mañana · …", weekday within a week, else "25 nov · …". */
export function formatDue(dueAt, timeZone, now = new Date()) {
  if (!dueAt) return 'Sin fecha'
  const date = new Date(dueAt)
  const day = (value) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(value)
  const diff = Math.round((Date.parse(`${day(date)}T12:00:00Z`) - Date.parse(`${day(now)}T12:00:00Z`)) / 86_400_000)
  const hour = new Intl.DateTimeFormat('es-DO', { timeZone, hour: 'numeric', minute: '2-digit' }).format(date)
  let label
  if (diff === 0) label = 'Hoy'
  else if (diff === 1) label = 'Mañana'
  else if (diff === -1) label = 'Ayer'
  else if (diff > 1 && diff < 7) {
    const weekday = new Intl.DateTimeFormat('es-DO', { timeZone, weekday: 'long' }).format(date)
    label = weekday.charAt(0).toUpperCase() + weekday.slice(1)
  } else {
    label = new Intl.DateTimeFormat('es-DO', { timeZone, day: 'numeric', month: 'short' }).format(date)
  }
  return `${label} · ${hour}`
}

export function assignmentErrorMessage(error) {
  if (error?.offline) return ADMIN_MESSAGES.offline
  const code = String(error?.code ?? '')
  const details = Array.isArray(error?.details?.details) ? error.details.details : []
  if (error?.status === 404) return ASSIGNMENT_MESSAGES.notFound
  if (error?.status === 413 || details.some((item) => item.field === 'size')) return ASSIGNMENT_MESSAGES.tooLarge
  if (['unsupported_file_extension', 'mime_extension_mismatch', 'file_signature_mismatch'].includes(code)) return ASSIGNMENT_MESSAGES.fileType
  if (details.some((item) => item.field === 'url' && item.message === 'invalid_youtube_url')) return ASSIGNMENT_MESSAGES.badYoutube
  if (details.some((item) => item.field === 'url')) return ASSIGNMENT_MESSAGES.badUrl
  if (code === 'resource_scope_denied' || code === 'subject_scope_denied') return ADMIN_MESSAGES.denied
  return adminErrorMessage(error)
}
