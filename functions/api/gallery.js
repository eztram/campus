import { handleGalleryRequest } from '../_lib/gallery.js'

export function onRequest(context) {
  return handleGalleryRequest(context)
}
