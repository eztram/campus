import { accountFetch } from '../account/api.js'
import { clearExternalCourse, findCachedAssignment, readExternalCache, removeExternalCache, writeExternalCache } from './cache.js'
import { externalItem, externalItems } from './content.js'

export function externalResource(kind, { id, subjectId, from, to } = {}) {
  if (id) return `${kind}/${encodeURIComponent(id)}`
  const query = new URLSearchParams({ limit: '200' })
  if (subjectId) query.set('subject_id', subjectId)
  if (from) query.set('from', from)
  if (to) query.set('to', to)
  return `${kind}?${query}`
}

export async function loadExternal(scope, resource, options = {}) {
  const { signal, online = true, fetch = accountFetch, cache = {
    read: readExternalCache, write: writeExternalCache, remove: removeExternalCache,
    clear: clearExternalCourse, findAssignment: findCachedAssignment,
  } } = options
  const [userId, courseId] = scope
  const detail = resource.startsWith('assignments/')
  const canCache = Boolean(userId && courseId)
  const cached = async () => {
    if (!canCache) return null
    const data = await cache.read(scope, resource)
    if (data === false) return null
    if (data || !detail) return data
    const id = decodeURIComponent(resource.slice('assignments/'.length))
    return cache.findAssignment(scope, id)
  }
  if (!online) return { data: await cached(), cached: true }
  try {
    const raw = await fetch(`/api/account/courses/${encodeURIComponent(courseId)}/external/${resource}`, { signal })
    const data = detail ? externalItem(raw) : externalItems(raw)
    if (canCache && !signal?.aborted) await cache.write(scope, resource, data)
    return { data, cached: false }
  } catch (error) {
    if (signal?.aborted || error.name === 'AbortError') throw error
    if (!error.status) return { data: await cached(), cached: true, error }
    if (canCache && [401, 403].includes(error.status)) await cache.clear(scope)
    if (canCache && error.status === 404) {
      if (detail) await cache.write(scope, resource, false)
      else await cache.remove(scope, resource)
    }
    throw error
  }
}
