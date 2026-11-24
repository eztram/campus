const SESSION_COOKIE = '__Host-elo_account'
const EXACT_PATHS = new Set(['now', 'calendar', 'schedule', 'assignments', 'subjects'])
const COURSE_PATHS = new Set(['now', 'calendar', 'schedule', 'assignments', 'subjects'])

const safeSegment = (value) => Boolean(value)
  && value !== '.'
  && value !== '..'
  && !value.includes('\\')
  && !value.includes('\0')

function parseCookies(value) {
  const result = {}
  for (const part of String(value || '').split(';')) {
    const index = part.indexOf('=')
    if (index < 0) continue
    result[part.slice(0, index).trim()] = part.slice(index + 1).trim()
  }
  return result
}

function requestedPath(params) {
  const value = params?.path
  const path = Array.isArray(value) ? value.join('/') : value ?? ''
  try {
    return decodeURIComponent(path)
  } catch {
    return ''
  }
}

export function isAllowedAcademicPath(path) {
  if (EXACT_PATHS.has(path)) return true
  const courseMatch = path.match(/^courses\/([^/]+)\/([^/]+)$/)
  if (courseMatch) {
    const [, courseId, resource] = courseMatch
    return safeSegment(courseId) && COURSE_PATHS.has(resource)
  }
  const courseAssignment = path.match(/^courses\/([^/]+)\/assignments\/([^/]+)$/)
  if (courseAssignment) {
    const [, courseId, assignmentId] = courseAssignment
    return safeSegment(courseId) && safeSegment(assignmentId)
  }
  if (!path.startsWith('assignments/')) return false
  const id = path.slice('assignments/'.length)
  return Boolean(id) && !id.includes('/') && !id.includes('\\') && !id.includes('\0')
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
      Pragma: 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

export async function handleAcademicRequest(context) {
  const { request, env, params } = context
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json(405, { ok: false, error: 'method_not_allowed' })
  }

  const path = requestedPath(params)
  if (!isAllowedAcademicPath(path)) return json(404, { ok: false, error: 'not_found' })

  const token = parseCookies(request.headers.get('Cookie'))[SESSION_COOKIE]
  if (!token) return json(401, { ok: false, error: 'not_authenticated' })

  const apiBase = String(env?.API_BASE_URL || 'https://api.eztram.co').replace(/\/+$/, '')
  const requestUrl = new URL(request.url)
  const upstream = new URL(`${apiBase}/campus/v1/public/${path}${requestUrl.search}`)
  const response = await fetch(upstream, {
    method: request.method,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    redirect: 'manual',
  })

  const headers = new Headers()
  headers.set('Content-Type', response.headers.get('Content-Type') || 'application/json; charset=utf-8')
  headers.set('Cache-Control', 'private, no-store')
  headers.set('Pragma', 'no-cache')
  headers.set('X-Content-Type-Options', 'nosniff')
  return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, headers })
}
