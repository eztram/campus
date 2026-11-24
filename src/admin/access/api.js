import { ADMIN_API, adminFetch, encode } from '../client.js'
import { normalizeGrant, normalizePermission, normalizeRole } from './model.js'

function scopeQuery({ organizationId, courseId } = {}) {
  const query = new URLSearchParams()
  if (organizationId) query.set('organization_id', organizationId)
  if (courseId) query.set('course_id', courseId)
  return query.toString() ? `?${query}` : ''
}

export async function listRoles(scope, signal) {
  return (await adminFetch(`${ADMIN_API}/access/roles${scopeQuery(scope)}`, { signal })).map(normalizeRole)
}

export async function listPermissionCatalog(scope, signal) {
  return (await adminFetch(`${ADMIN_API}/access/permissions${scopeQuery(scope)}`, { signal }))
    .filter((item) => item.key.startsWith('campus.'))
    .map(normalizePermission)
}

export async function listGrants({ organizationId }, signal) {
  return (await adminFetch(`${ADMIN_API}/access/grants${scopeQuery({ organizationId })}`, { signal })).map(normalizeGrant)
}

export async function createGrant(body) {
  return normalizeGrant(await adminFetch(`${ADMIN_API}/access/grants`, { method: 'POST', body }))
}

export async function updateGrant(grantId, body) {
  return normalizeGrant(await adminFetch(`${ADMIN_API}/access/grants/${encode(grantId)}`, { method: 'PATCH', body }))
}

export function revokeGrant(grantId) {
  return adminFetch(`${ADMIN_API}/access/grants/${encode(grantId)}/revoke`, { method: 'POST', body: {} })
}
