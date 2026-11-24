import { ACADEMIC_API_URL, API_URL } from './config.js'

async function request(path, signal) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  })

  if (!response.ok) {
    const error = new Error('Request failed')
    error.status = response.status
    throw error
  }

  const body = await response.json()
  if (body?.ok === false) throw new Error('Request failed')

  return body?.data ?? body
}

async function academicRequest(path, signal) {
  const response = await fetch(`${ACADEMIC_API_URL}${path}`, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
    cache: 'no-store',
    signal,
  })

  const body = await response.json().catch(() => null)
  if (!response.ok || body?.ok === false) {
    const error = new Error('Academic request failed')
    error.status = response.status
    error.code = body?.error
    throw error
  }

  return body?.data ?? body
}

/**
 * Push goes through the same-origin BFF so the Campus session travels with it and the
 * backend links the subscription to the person (the BFF adds X-Campus-Account-Token).
 * Public transparency reads above stay cross-origin.
 */
export const PUSH_BFF_URL = '/api/elo'

async function pushRequest(path, { method = 'GET', body, managementToken, signal } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (managementToken) headers.Authorization = `Bearer ${managementToken}`

  const response = await fetch(`${PUSH_BFF_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  })

  if (!response.ok) {
    const error = new Error('Push request failed')
    error.status = response.status
    throw error
  }

  if (response.status === 204) return null
  const text = await response.text()
  if (!text) return null
  const responseBody = JSON.parse(text)
  if (responseBody?.ok === false) throw new Error('Push request failed')
  return responseBody?.data ?? responseBody
}

export function getTransparency(signal) {
  return request('/public/transparency', signal)
}

export function getContributions(signal) {
  return request('/public/transparency/contributions', signal)
}

export function getContribution(slug, signal) {
  return request(
    `/public/transparency/contributions/${encodeURIComponent(slug)}`,
    signal,
  )
}

export function getExpenses(signal) {
  return request('/public/transparency/expenses', signal)
}

function queryString(parameters = {}) {
  const query = new URLSearchParams()
  Object.entries(parameters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value)
  })
  const result = query.toString()
  return result ? `?${result}` : ''
}

/**
 * Academic reads for one course (`/courses/:id/...`). Without a course id it falls
 * back to the legacy unscoped paths.
 */
export function academicApi(courseId) {
  const base = courseId ? `/courses/${encodeURIComponent(courseId)}` : ''
  return {
    now: (signal) => academicRequest(`${base}/now`, signal),
    calendar: ({ from, to }, signal) => academicRequest(`${base}/calendar${queryString({ from, to })}`, signal),
    schedule: (date, signal) => academicRequest(`${base}/schedule${queryString({ date })}`, signal),
    assignments: (filters, signal) => academicRequest(`${base}/assignments${queryString(filters)}`, signal),
    assignment: (id, signal) => academicRequest(`${base}/assignments/${encodeURIComponent(id)}`, signal),
    subjects: (signal) => academicRequest(`${base}/subjects`, signal),
    students: (signal) => academicRequest(`${base}/students`, signal),
  }
}

const legacyAcademic = academicApi(null)

export function getAcademicNow(signal) {
  return legacyAcademic.now(signal)
}

export function getCalendar(range, signal) {
  return legacyAcademic.calendar(range, signal)
}

export function getSchedule(date, signal) {
  return legacyAcademic.schedule(date, signal)
}

export function getAssignments(filters, signal) {
  return legacyAcademic.assignments(filters, signal)
}

export function getAssignment(id, signal) {
  return legacyAcademic.assignment(id, signal)
}

export function getSubjects(signal) {
  return legacyAcademic.subjects(signal)
}

export function getPushConfiguration(signal) {
  return pushRequest('/public/push/config', { signal })
}

export function createPushSubscription(subscription, preferences, signal) {
  return pushRequest('/public/push/subscriptions', {
    method: 'POST',
    body: { subscription, preferences },
    signal,
  })
}

export function getPushSubscription(id, managementToken, signal) {
  return pushRequest(`/public/push/subscriptions/${encodeURIComponent(id)}`, {
    managementToken,
    signal,
  })
}

export function updatePushPreferences(id, managementToken, preferences, signal) {
  return pushRequest(`/public/push/subscriptions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { preferences },
    managementToken,
    signal,
  })
}

export function deletePushSubscription(id, managementToken, signal) {
  return pushRequest(`/public/push/subscriptions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    managementToken,
    signal,
  })
}
