import { handleMediaRequest } from '../_lib/gallery.js'

export function onRequest(context) {
  return handleMediaRequest(context)
}
