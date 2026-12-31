export class AccountApiError extends Error {
  constructor(message, status, code) {
    super(message)
    this.name = 'AccountApiError'
    this.status = status
    this.code = code
  }
}

export async function accountFetch(path, options = {}) {
  const headers = { Accept: 'application/json', ...options.headers }
  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  })

  const text = await response.text()
  let body = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = null
  }

  if (!response.ok || body?.ok === false) {
    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('campus:session-expired'))
    }
    throw new AccountApiError('Account request failed', response.status, body?.error)
  }
  return body?.data ?? body
}

export function getCurrentAccount(signal) {
  return accountFetch('/api/account/me', { signal })
}

export function getAccountContext(signal) {
  return accountFetch('/api/account/context', { signal })
}

export function getAssignmentProgress(ids, signal) {
  if (!ids.length) return Promise.resolve([])
  return accountFetch(`/api/account/assignments/progress?ids=${encodeURIComponent(ids.join(','))}`, { signal })
}

function expectedOwner(owner) {
  return owner ? { 'X-Campus-Account': encodeURIComponent(owner) } : {}
}

export function completeAssignment(id, signal, owner) {
  return accountFetch(`/api/account/assignments/${encodeURIComponent(id)}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...expectedOwner(owner) },
    body: '{}',
    signal,
  })
}

export function uncompleteAssignment(id, signal, owner) {
  return accountFetch(`/api/account/assignments/${encodeURIComponent(id)}/complete`, {
    method: 'DELETE',
    headers: expectedOwner(owner),
    signal,
  })
}

export function getAccountSummary(signal) {
  return accountFetch('/api/account/summary', { signal })
}

export function getCompletedAssignments(page = 1, limit = 25, signal) {
  return accountFetch(`/api/account/assignments/completed?page=${page}&limit=${limit}`, { signal })
}

/** Associates this device's PushSubscription (its `toJSON()`) with the signed-in account. */
export async function linkPushSubscription(subscriptionJson, signal) {
  const response = await fetch('/api/account/push/link', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(subscriptionJson),
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  })
  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('campus:session-expired'))
    }
    throw new AccountApiError('Push link failed', response.status)
  }
  return null
}

/** `device` is `{ endpoint }` or `{ subscription_id }` for this device's push subscription, or null. */
export function logoutAccount(device = null, signal) {
  const body = device?.endpoint
    ? { endpoint: device.endpoint }
    : device?.subscription_id ? { subscription_id: device.subscription_id } : null
  return accountFetch('/auth/logout', {
    method: 'POST',
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    signal,
  })
}

export function loginHref(locationObject = window.location, returnToOverride) {
  const returnTo = returnToOverride ?? `${locationObject.pathname}${locationObject.search}`
  return `/auth/login?returnTo=${encodeURIComponent(returnTo)}`
}

export function beginGoogleLogin(locationObject = window.location, returnToOverride) {
  locationObject.assign(loginHref(locationObject, returnToOverride))
}
