import { getCourseAcademic } from '../../api.js'
import { uploadFile } from '../api.js'
import { adminFetch, coursePath, encode } from '../client.js'
import { normalizeAdminAssignment, normalizeSubjectOption } from './model.js'

const assignmentPath = (courseId, assignmentId) => `${coursePath(courseId)}/assignments/${encode(assignmentId)}`

export async function listAdminAssignments(courseId, signal) {
  return (await adminFetch(`${coursePath(courseId)}/assignments`, { signal })).map(normalizeAdminAssignment)
}

export async function listSubjectOptions(courseId, signal) {
  return (await getCourseAcademic(courseId, 'subjects', signal)).map(normalizeSubjectOption)
}

export const createAssignment = (courseId, body) => adminFetch(`${coursePath(courseId)}/assignments`, { method: 'POST', body })
export const updateAssignment = (courseId, assignmentId, body) => adminFetch(assignmentPath(courseId, assignmentId), { method: 'PATCH', body })
export const deleteAssignment = (courseId, assignmentId) => adminFetch(assignmentPath(courseId, assignmentId), { method: 'DELETE' })

export const addAssignmentResource = (courseId, assignmentId, body) => adminFetch(
  `${assignmentPath(courseId, assignmentId)}/resources`,
  { method: 'POST', body },
)
export const removeAssignmentResource = (courseId, assignmentId, resourceId) => adminFetch(
  `${assignmentPath(courseId, assignmentId)}/resources/${encode(resourceId)}`,
  { method: 'DELETE' },
)

export const uploadAssignmentFile = (courseId, file, signal) => uploadFile(courseId, file, 'assignment', signal)

export const notifyCourse = (courseId, body) => adminFetch(`${coursePath(courseId)}/notifications`, { method: 'POST', body })
