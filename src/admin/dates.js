import { DEFAULT_TIMEZONE } from './permissions.js'

function validDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** "7:42 p. m." in the course timezone. */
export function formatTime(value, timeZone = DEFAULT_TIMEZONE) {
  const date = validDate(value)
  return date ? new Intl.DateTimeFormat('es-DO', { timeZone, hour: 'numeric', minute: '2-digit' }).format(date) : ''
}

/** "23 nov · 7:42 p. m." */
export function formatDateTime(value, timeZone = DEFAULT_TIMEZONE) {
  const date = validDate(value)
  if (!date) return ''
  const day = new Intl.DateTimeFormat('es-DO', { timeZone, day: 'numeric', month: 'short' }).format(date)
  return `${day} · ${formatTime(value, timeZone)}`
}

/** "23 de noviembre". Plain YYYY-MM-DD dates are read as calendar days, not instants. */
export function formatLongDay(value, timeZone = DEFAULT_TIMEZONE) {
  const match = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const date = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12))
    : validDate(value)
  if (!date) return ''
  return new Intl.DateTimeFormat('es-DO', { timeZone: match ? 'UTC' : timeZone, day: 'numeric', month: 'long' }).format(date)
}

export function dayKey(date, timeZone = DEFAULT_TIMEZONE) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}
