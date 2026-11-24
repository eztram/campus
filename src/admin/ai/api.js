import { ADMIN_API, adminFetch, coursePath, encode } from '../client.js'
import { normalizeAiSettings } from './model.js'

/** Admin assistant. Returns the flat payload (message + optional change_set). */
export function adminChat(courseId, message, conversationId, attachments = []) {
  const body = { course_id: courseId, message }
  if (conversationId) body.conversation_id = conversationId
  if (attachments.length) body.attachments = attachments.map(({ upload_id: uploadId }) => ({ upload_id: uploadId }))
  return adminFetch(`${ADMIN_API}/chat`, { method: 'POST', body, envelope: 'flat' })
}

export const applyChangeSet = (courseId, changeSetId) => adminFetch(
  `${coursePath(courseId)}/change-sets/${encode(changeSetId)}/apply`,
  { method: 'POST' },
)

export const discardChangeSet = (courseId, changeSetId) => adminFetch(
  `${coursePath(courseId)}/change-sets/${encode(changeSetId)}/discard`,
  { method: 'POST' },
)

export async function getCourseSettings(courseId, signal) {
  return normalizeAiSettings(await adminFetch(`${coursePath(courseId)}/settings`, { signal }))
}

export async function updateCourseSettings(courseId, body) {
  return normalizeAiSettings(await adminFetch(`${coursePath(courseId)}/settings`, { method: 'PATCH', body }))
}
