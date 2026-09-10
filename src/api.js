import { API_URL } from './config.js'

async function request(path, signal) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Accept: 'application/json' },
    signal,
  })

  if (!response.ok) throw new Error('Request failed')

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
