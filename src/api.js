import { API_URL } from './config.js'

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

function queryString(parameters) {
  const query = new URLSearchParams()
  Object.entries(parameters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value)
  })
  const result = query.toString()
  return result ? `?${result}` : ''
}

export function getAcademicNow(signal) {
  return request('/public/now', signal)
}

export function getCalendar({ from, to }, signal) {
  return request(`/public/calendar${queryString({ from, to })}`, signal)
}

export function getSchedule(date, signal) {
  return request(`/public/schedule${queryString({ date })}`, signal)
}

export function getAssignments(filters, signal) {
  return request(`/public/assignments${queryString(filters)}`, signal)
}

export function getAssignment(id, signal) {
  return request(`/public/assignments/${encodeURIComponent(id)}`, signal)
}

export function getSubjects(signal) {
  return request('/public/subjects', signal)
}
