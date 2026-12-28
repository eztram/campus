import data from './course.json' with { type: 'json' }

const { organization, course, subjects, events } = data
const identifier = /^[a-zA-Z0-9_-]{1,80}$/

function indexById(items) {
  const index = new Map(items.map(item => [item.id, item]))
  if (items.length !== index.size || items.some(item => typeof item.id !== 'string' || !identifier.test(item.id))) {
    throw new Error('Los identificadores de course.json deben ser únicos y usar letras, números, guiones o guiones bajos.')
  }
  return index
}

function withSubject(item) {
  const subject = subjectIndex.get(item.subject_id)
  if (!subject && (item.subject_id || !item.title)) throw new Error('Materia desconocida en course.json.')
  return { ...item, subject }
}

const subjectIndex = indexById(subjects)
const schedule = data.schedule.map(withSubject)
const assignments = data.assignments.map(withSubject)
export const tasks = indexById(assignments)
const calendar = [
  ...assignments.map(assignment => ({ kind: 'assignment', at: assignment.due_at, assignment })),
  ...events.map(event => ({ ...event, kind: 'event' })),
]

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: organization.timezone, year: 'numeric', month: '2-digit', day: '2-digit',
})

function localDate(instant) {
  const parts = Object.fromEntries(formatter.formatToParts(new Date(instant)).map(({ type, value }) => [type, value]))
  return [parts.year, parts.month, parts.day].join('-')
}

function validDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const date = new Date(day)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day
}

function validInstant(instant) {
  return typeof instant === 'string' && validDay(instant.slice(0, 10)) &&
    /T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(instant) &&
    Number.isFinite(Date.parse(instant))
}

if (!organization.timezone || typeof course.id !== 'string' || !identifier.test(course.id) ||
  calendar.some(item => !validInstant(item.at) || (item.ends_at && !validInstant(item.ends_at))) ||
  schedule.some(item => !Array.isArray(item.days) || !item.days.length ||
    item.days.some(day => !Number.isInteger(day) || day < 0 || day > 6) ||
    ![item.starts_at, item.ends_at].every(time => /^([01]\d|2[0-3]):[0-5]\d$/.test(time)) ||
    item.starts_at >= item.ends_at)) {
  throw new Error('Revisa las fechas, las horas y el identificador de curso de course.json.')
}

export function context(user) {
  return {
    default_course_id: course.id,
    memberships: [{
      organization, course,
      membership: { kind: 'student', is_student: true, student_id: user.id, list_number: user.list_number },
      permissions: ['campus.view', 'campus.assignments.view', 'campus.schedule.view', 'campus.calendar.view',
        'campus.students.view', 'campus.subjects.view'],
      admin_permissions: [],
      features: {
        collections: false, transparency: false, notifications: false, ai: false,
        external_integrations: false, public_sheets: false,
      },
      settings: { timezone: organization.timezone },
    }],
  }
}

export function academic({ pathname, searchParams }, users) {
  const prefix = `/api/academic/courses/${course.id}/`
  if (!pathname.startsWith(prefix)) return null
  const path = pathname.slice(prefix.length)
  if (path === 'subjects') return Response.json(subjects)
  if (path === 'students') return Response.json(users.map(({ name, list_number }) => ({ name, list_number })))
  if (path.startsWith('assignments/')) {
    const item = tasks.get(path.slice('assignments/'.length))
    return item ? Response.json(item) : null
  }

  const from = searchParams.get('from')
  const to = searchParams.get('to')
  const day = (path === 'schedule' && searchParams.get('date')) || localDate(Date.now())
  if (![from, to, day].every(value => !value || validDay(value)) || (from && to && from > to)) {
    return Response.json({ ok: false, error: 'invalid_date' }, { status: 400 })
  }
  if (path === 'schedule' || path === 'now') {
    const weekday = new Date(day).getUTCDay()
    const classes = schedule.filter(item => item.days.includes(weekday))
    return Response.json(path === 'schedule' ? classes : { today_classes: classes })
  }

  const inRange = (start, end = start) => (!from || localDate(end) >= from) && (!to || localDate(start) <= to)
  if (path === 'calendar') return Response.json(calendar.filter(item => inRange(item.at, item.ends_at || item.at)))
  if (path === 'assignments') {
    const accepts = (key, value) => !searchParams.get(key) || searchParams.get(key) === value
    return Response.json(assignments.filter(item => inRange(item.due_at) && accepts('subject', item.subject_id)
      && accepts('type', item.type) && accepts('status', item.status)))
  }
  return null
}
