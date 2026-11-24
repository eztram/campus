import { ADMIN_API, adminFetch, coursePath, encode } from './client.js'

export function getActivity(courseId, { limit = 20 } = {}, signal) {
  return adminFetch(`${coursePath(courseId)}/activity?limit=${limit}`, { signal })
}

export function getCourseStudents(courseId, signal) {
  return adminFetch(`${coursePath(courseId)}/students`, { signal })
}

/** Presigned upload flow: presign → PUT file → complete. */
export async function uploadFile(courseId, file, purpose, signal) {
  const presigned = await adminFetch(`${ADMIN_API}/uploads/presign`, {
    method: 'POST',
    body: {
      course_id: courseId,
      filename: file.name,
      content_type: file.type || 'application/octet-stream',
      size: file.size,
      purpose,
    },
    signal,
  })
  const upload = await fetch(presigned.upload_url, {
    method: 'PUT',
    headers: presigned.upload_headers,
    body: file,
    signal,
  })
  if (!upload.ok) throw Object.assign(new Error('upload_failed'), { code: 'upload_failed' })
  const completed = await adminFetch(`${ADMIN_API}/uploads/${encode(presigned.upload_id)}/complete`, {
    method: 'POST',
    body: {},
    signal,
  })
  return { uploadId: completed.upload_id, filename: completed.filename }
}

export { encode }
