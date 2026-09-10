import { handleAssignmentMediaRequest } from '../../_lib/assignment-media.js'

export function onRequest(context) {
  return handleAssignmentMediaRequest(context)
}
