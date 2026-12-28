import { CAMPUS_TIME_ZONE } from './academic/dates.js'

const PREFIX = 'eztram-campus:'

export function readStoredValue(key) {
  if (typeof window === 'undefined') return null
  try {
    const stored = JSON.parse(window.localStorage.getItem(`${PREFIX}${key}`))
    if (!stored || stored.version !== 1 || !('data' in stored)) return null
    return stored
  } catch {
    return null
  }
}

export function storeValue(key, data, updatedAt = new Date().toISOString()) {
  if (typeof window === 'undefined') return null
  const stored = { version: 1, data, updatedAt }
  try {
    window.localStorage.setItem(`${PREFIX}${key}`, JSON.stringify(stored))
    return stored
  } catch {
    return null
  }
}

export function removeStoredValue(key) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(`${PREFIX}${key}`)
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
}

/**
 * Drops cached home and admin-assignment data for one `user:course` key after an
 * admin change, so the next read refetches. Returns the removed keys.
 */
export function invalidateCourseCaches(courseKey) {
  if (typeof window === 'undefined' || !courseKey) return []
  const removed = []
  try {
    const storage = window.localStorage
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
    for (const fullKey of keys) {
      if (!fullKey?.startsWith(PREFIX)) continue
      const key = fullKey.slice(PREFIX.length)
      if (/^(home-|admin-assignments:)/.test(key) && (key.includes(`:${courseKey}:`) || key.endsWith(`:${courseKey}`))) {
        storage.removeItem(fullKey)
        removed.push(key)
      }
    }
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
  return removed
}

export function formatStoredUpdate(value, now = new Date()) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const sameDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: CAMPUS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const dayLabel = sameDay.format(date) === sameDay.format(now)
    ? 'hoy'
    : new Intl.DateTimeFormat('es-DO', {
      timeZone: CAMPUS_TIME_ZONE,
      day: 'numeric',
      month: 'short',
    }).format(date)
  const time = new Intl.DateTimeFormat('es-DO', {
    timeZone: CAMPUS_TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
  return `Actualizado ${dayLabel} a las ${time}`
}

