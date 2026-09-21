import { handleMediaRequest } from '../_lib/gallery.js'
import { handleAssignmentMediaRequest } from '../_lib/assignment-media.js'

export function onRequest(context) {
  const value = context.params?.path
  const segments = Array.isArray(value) ? value : String(value ?? '').split('/')
  if (segments[0] === 'assignments') {
    return handleAssignmentMediaRequest({
      ...context,
      params: { ...context.params, path: segments.slice(1) },
    })
  }
  return handleMediaRequest(context)
}
