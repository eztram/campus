// La demo importa estas funciones en Node antes de que Vite defina import.meta.env.
export const CAMPUS_TIME_ZONE = (import.meta.env?.MODE === 'selfhost' && import.meta.env.VITE_CAMPUS_TIME_ZONE) || 'America/Santo_Domingo'

const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAMPUS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function parts(formatter, date) {
  return Object.fromEntries(
    formatter.formatToParts(date).filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]),
  )
}

export function dateKey(date = new Date()) {
  const value = parts(dateKeyFormatter, date)
  return `${value.year}-${value.month}-${value.day}`
}

export function addDays(key, amount) {
  const [year, month, day] = key.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + amount, 12))
  return date.toISOString().slice(0, 10)
}

export function dayOfWeek(key) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay()
}

export function startOfWeek(key) {
  const weekday = dayOfWeek(key)
  return addDays(key, weekday === 0 ? -6 : 1 - weekday)
}

export function addMonths(monthKey, amount) {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1 + amount, 1, 12))
  return date.toISOString().slice(0, 7)
}

export function monthGrid(monthKey) {
  const firstDay = `${monthKey}-01`
  const firstVisibleDay = addDays(firstDay, -dayOfWeek(firstDay))
  const lastDay = addDays(`${addMonths(monthKey, 1)}-01`, -1)
  const visibleCells = dayOfWeek(firstDay) + Number(lastDay.slice(-2))
  const cellCount = visibleCells > 35 ? 42 : 35
  return Array.from({ length: cellCount }, (_, index) => addDays(firstVisibleDay, index))
}

export function formatMonthTitle(monthKey) {
  const [year, month] = monthKey.split('-').map(Number)
  const label = new Intl.DateTimeFormat('es-DO', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, 1, 12)))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function dateKeyFromInstant(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : dateKeyFormatter.format(date)
}

export function timestamp(value) {
  const result = new Date(value).getTime()
  return Number.isNaN(result) ? null : result
}

export function isOverdue(assignment, now = new Date()) {
  const due = timestamp(assignment?.due_at)
  return assignment?.status === 'pending' && due !== null && due < now.getTime()
}

export function formatTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value ?? ''
  return new Intl.DateTimeFormat('es-DO', {
    timeZone: CAMPUS_TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function formatDate(value, options = {}) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value ?? ''
  const label = new Intl.DateTimeFormat('es-DO', {
    timeZone: CAMPUS_TIME_ZONE,
    weekday: options.weekday ? 'long' : undefined,
    day: 'numeric',
    month: options.long ? 'long' : 'short',
    ...(options.year ? { year: 'numeric' } : {}),
  }).format(date)
  return options.weekday ? label.charAt(0).toUpperCase() + label.slice(1) : label
}

export function formatDateTime(value, options = {}) {
  return `${formatDate(value, options)} · ${formatTime(value)}`
}

export function formatDayKey(key, options = {}) {
  const [year, month, day] = key.split('-').map(Number)
  return new Intl.DateTimeFormat('es-DO', {
    timeZone: 'UTC',
    weekday: options.weekday ? 'short' : undefined,
    day: 'numeric',
    month: options.month ?? 'short',
    year: options.year ? 'numeric' : undefined,
  }).format(new Date(Date.UTC(year, month - 1, day, 12)))
}

export function monthGroup(value) {
  const key = dateKeyFromInstant(value)
  return key?.slice(0, 7) ?? 'Sin fecha'
}

export function formatMonthGroup(key) {
  if (key === 'Sin fecha') return key
  const [year, month] = key.split('-').map(Number)
  return new Intl.DateTimeFormat('es-DO', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, 1, 12)))
}

export function relativeDue(value, now = new Date()) {
  const due = timestamp(value)
  if (due === null) return ''
  const difference = due - now.getTime()
  const absolute = Math.abs(difference)
  const hours = Math.max(1, Math.round(absolute / 3_600_000))
  const days = Math.round(absolute / 86_400_000)

  if (difference < 0) return days >= 1 ? `Venció hace ${days} ${days === 1 ? 'día' : 'días'}` : `Venció hace ${hours} ${hours === 1 ? 'hora' : 'horas'}`
  if (dateKey(now) === dateKeyFromInstant(value)) return 'Entrega hoy'
  return days >= 1 ? `Entrega en ${days} ${days === 1 ? 'día' : 'días'}` : `Entrega en ${hours} ${hours === 1 ? 'hora' : 'horas'}`
}

export function minutesInTimeZone(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const valueParts = parts(new Intl.DateTimeFormat('en', {
    timeZone: CAMPUS_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }), date)
  return Number(valueParts.hour) * 60 + Number(valueParts.minute)
}

export function clockMinutes(value) {
  const match = String(value ?? '').match(/^(\d{1,2}):(\d{2})/)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

const zonedDateTimeFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAMPUS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function zonedPartsTimestamp(value) {
  const valueParts = parts(zonedDateTimeFormatter, new Date(value))
  return Date.UTC(
    Number(valueParts.year),
    Number(valueParts.month) - 1,
    Number(valueParts.day),
    Number(valueParts.hour),
    Number(valueParts.minute),
    Number(valueParts.second),
  )
}

export function schoolTimeInstant(dayKey, clockValue) {
  const dayMatch = String(dayKey ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const timeMatch = String(clockValue ?? '').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)

  if (!dayMatch || !timeMatch) {
    const absolute = new Date(clockValue)
    return Number.isNaN(absolute.getTime()) ? null : absolute
  }

  const [, year, month, day] = dayMatch
  const [, hour, minute, second = '0'] = timeMatch
  const desiredWallTime = Date.UTC(
    Number(year), Number(month) - 1, Number(day),
    Number(hour), Number(minute), Number(second),
  )

  let instant = desiredWallTime
  for (let attempt = 0; attempt < 3; attempt += 1) {
    instant += desiredWallTime - zonedPartsTimestamp(instant)
  }
  return new Date(instant)
}
