export const ADMIN_API = '/api/campus-admin'

export class AdminApiError extends Error {
  constructor({ status = 0, code = '', retryAfter = null, details = null, offline = false } = {}) {
    super(code || (offline ? 'offline' : `HTTP ${status}`))
    this.name = 'AdminApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
    this.details = details
    this.offline = offline
  }
}

export function isOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

function parseRetryAfter(value) {
  if (!value) return null
  const seconds = Number(value)
  if (Number.isFinite(seconds)) return Math.max(0, seconds)
  const date = Date.parse(value)
  return Number.isNaN(date) ? null : Math.max(0, Math.round((date - Date.now()) / 1000))
}

/**
 * Same-origin JSON client. Mutations are online-only: they fail fast offline
 * instead of being queued.
 */
export async function adminFetch(path, { method = 'GET', body, signal, envelope = 'data' } = {}) {
  if (method !== 'GET' && method !== 'HEAD' && isOffline()) throw new AdminApiError({ offline: true })

  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include',
      cache: 'no-store',
      signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new AdminApiError({ offline: isOffline() })
  }

  const text = await response.text()
  let payload = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }

  if (!response.ok || payload?.ok === false) {
    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('campus:session-expired'))
    }
    throw new AdminApiError({
      status: response.status,
      code: typeof payload?.error === 'string' ? payload.error : '',
      retryAfter: parseRetryAfter(response.headers?.get?.('Retry-After')),
      details: payload && typeof payload === 'object' ? payload : null,
    })
  }

  return envelope === 'flat' ? payload : payload?.data
}

export const encode = encodeURIComponent
export const coursePath = (courseId) => `${ADMIN_API}/courses/${encode(courseId)}`
