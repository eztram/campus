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

export function formatStoredUpdate(value, now = new Date()) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const sameDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santo_Domingo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const dayLabel = sameDay.format(date) === sameDay.format(now)
    ? 'hoy'
    : new Intl.DateTimeFormat('es-DO', {
      timeZone: 'America/Santo_Domingo',
      day: 'numeric',
      month: 'short',
    }).format(date)
  const time = new Intl.DateTimeFormat('es-DO', {
    timeZone: 'America/Santo_Domingo',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
  return `Actualizado ${dayLabel} a las ${time}`
}

