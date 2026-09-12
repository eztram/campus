import { isOverdue, timestamp } from '../academic/dates.js'

export function progressByAssignment(records) {
  return new Map((Array.isArray(records) ? records : []).map((record) => [record.assignment_id, record]))
}

function plural(value, singular, pluralValue) {
  return `${value} ${value === 1 ? singular : pluralValue}`
}

export function formatSecondsBeforeDue(seconds) {
  if (!Number.isFinite(seconds)) return ''
  const totalMinutes = Math.max(0, Math.round(Math.abs(seconds) / 60))
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60
  const units = []

  if (days) units.push(plural(days, 'día', 'días'))
  if (hours && units.length < 2) units.push(plural(hours, 'hora', 'horas'))
  if (!days && minutes && units.length < 2) units.push(`${minutes} min`)
  if (!units.length) units.push('menos de 1 min')

  return `${units.join(' y ')} ${seconds >= 0 ? 'antes' : 'después'}`
}

export function personalAssignments(assignments, view, progress, now = new Date(), authenticated = false) {
  return (Array.isArray(assignments) ? assignments : []).filter((assignment) => {
    const personal = progress.get(assignment.id)
    const completed = authenticated && personal?.completed === true
    const overdue = isOverdue(assignment, now)

    if (view === 'completed') return completed
    if (view === 'overdue') return overdue && !completed
    if (view === 'history') return completed || overdue || assignment.status === 'completed' || assignment.status === 'cancelled'
    return assignment.status === 'pending' && !overdue && !completed
  }).sort((left, right) => {
    if (view === 'completed') {
      return (timestamp(progress.get(right.id)?.completed_at) ?? 0) - (timestamp(progress.get(left.id)?.completed_at) ?? 0)
    }
    const first = timestamp(left.due_at) ?? Number.MAX_SAFE_INTEGER
    const second = timestamp(right.due_at) ?? Number.MAX_SAFE_INTEGER
    return view === 'history' ? second - first : first - second
  })
}
