import { arrayData, calendarActivities } from '../academic/data.js'
import { dateKeyFromInstant, timestamp } from '../academic/dates.js'

export const CVI_LABEL = 'CVI'
const dueTime = (value) => value ? timestamp(value) : null

export function isExternalAssignment(item) {
  return item.kind === 'external_assignment'
}

export function assignmentKey(item) {
  return `${isExternalAssignment(item) ? 'external' : 'native'}:${item.id}`
}

export function assignmentHref(item) {
  return `/asignaciones/${isExternalAssignment(item) ? 'cvi/' : ''}${encodeURIComponent(item.id)}`
}

export function externalUrl(value) {
  if (typeof value !== 'string' || !value) return null
  try {
    const url = new URL(value)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null
    const tokenParameter = /^(?:token|wstoken|access_token|auth_token|private_token|sesskey)$/i
    for (const params of [url.searchParams, new URLSearchParams(url.hash.slice(1))]) {
      if ([...params.keys()].some((key) => tokenParameter.test(key))) return null
    }
    return value
  } catch {
    return null
  }
}

function descriptionText(item) {
  if (item.description_text) return item.description_text
  if (!item.description_html || typeof document === 'undefined') return item.description ?? null
  const template = document.createElement('template')
  template.innerHTML = item.description_html
  template.content.querySelectorAll('script, style').forEach((node) => node.remove())
  template.content.querySelectorAll('br, p, div, li').forEach((node) => node.after('\n'))
  return template.content.textContent.trim() || item.description || null
}

// Keep only fields rendered by Campus when persisting a member response.
export function externalItem(item) {
  if (item?.provider !== 'moodle' || item.status !== 'active' || typeof item.id !== 'string') return null
  const common = {
    id: item.id, kind: item.kind, title: item.title, subject_id: item.subject_id,
    subject: item.subject_name ? { id: item.subject_id, name: item.subject_name } : null,
    description: descriptionText(item), source_url: externalUrl(item.source_url),
  }
  switch (item.kind) {
    case 'external_assignment': return { ...common, due_at: item.due_at }
    case 'external_material': return { ...common, type: item.type, url: externalUrl(item.url) }
    case 'external_event': return { ...common, starts_at: item.starts_at, ends_at: item.ends_at, location: item.location }
    default: return null
  }
}

export function externalItems(items) {
  return arrayData(items).map(externalItem).filter(Boolean)
}

export function assignmentsInView(items, view, { subjectId, type, status, from, to } = {}, now = new Date()) {
  if (view === 'completed' || (type && type !== 'homework') || status) return []
  return items.filter((item) => {
    if (subjectId && item.subject_id !== subjectId) return false
    const date = item.due_at ? dateKeyFromInstant(item.due_at) : null
    if ((from && (!date || date < from)) || (to && (!date || date > to))) return false
    const due = dueTime(item.due_at)
    const overdue = due !== null && due < now.getTime()
    if (view === 'history' || view === 'overdue') return overdue
    return !overdue
  })
}

export function mergeAssignments(native, external, { descending = false } = {}) {
  const unique = new Map([...native, ...external].map((item) => [assignmentKey(item), item]))
  return [...unique.values()].sort((left, right) => {
    const first = dueTime(left.due_at)
    const second = dueTime(right.due_at)
    if (first === null) return second === null ? 0 : 1
    if (second === null) return -1
    return descending ? second - first : first - second
  })
}

export function upcomingWithExternal(native, external, now = new Date()) {
  return mergeAssignments(native, external.filter((item) => item.due_at && timestamp(item.due_at) > now.getTime()))
}

export function mergeCalendar(data, assignments, events) {
  const native = calendarActivities(data).map((item, index) => ({
    ...item, key: `native:${item.kind}:${item.id}:${index}`,
  }))
  const deadlines = assignments.filter((item) => dueTime(item.due_at) !== null).map((item) => ({
    ...item, kind: 'assignment', key: assignmentKey(item), at: item.due_at, external: true, source: item,
  }))
  const shared = events.filter((item) => item.starts_at && timestamp(item.starts_at) !== null).map((item) => ({
    ...item, kind: 'event', key: `external:event:${item.id}`, at: item.starts_at, endsAt: item.ends_at, external: true, source: item,
  }))
  const unique = new Map([...deadlines, ...shared].map((item) => [item.key, item]))
  return [...native, ...unique.values()].sort((left, right) => timestamp(left.at) - timestamp(right.at))
}
