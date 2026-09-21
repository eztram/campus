const ASSIGNMENTS_PREFIX = 'assignments/'

const CONTENT_TYPES = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.avif', 'image/avif'],
  ['.pdf', 'application/pdf'],
  ['.doc', 'application/msword'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.ppt', 'application/vnd.ms-powerpoint'],
  ['.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ['.xls', 'application/vnd.ms-excel'],
  ['.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.zip', 'application/zip'],
])

function extension(path) {
  const dotIndex = path.lastIndexOf('.')
  return dotIndex === -1 ? '' : path.slice(dotIndex).toLowerCase()
}

function requestedPath(params) {
  const value = params?.path
  const path = Array.isArray(value) ? value.join('/') : value ?? ''
  try {
    return decodeURIComponent(path)
  } catch {
    return ''
  }
}

export function isSafeAssignmentPath(path) {
  if (!path || path.startsWith('/') || path.endsWith('/')) return false
  if (path.includes('\\') || path.includes('\0') || path.includes('%')) return false
  return path.split('/').every((segment) => segment && segment !== '.' && segment !== '..' && !segment.startsWith('.'))
}

export function assignmentContentType(path) {
  return CONTENT_TYPES.get(extension(path)) ?? 'application/octet-stream'
}

function shouldOpenInline(contentType) {
  return contentType.startsWith('image/') || contentType === 'application/pdf'
}

function notFound() {
  return new Response('Not Found', {
    status: 404,
    headers: { 'Cache-Control': 'private, no-store' },
  })
}

function headersFor(object, path) {
  const headers = new Headers()
  object.writeHttpMetadata?.(headers)
  const contentType = object.httpMetadata?.contentType || assignmentContentType(path)
  headers.set('Content-Type', contentType)
  headers.set('Cache-Control', 'public, max-age=86400, immutable')
  headers.set('X-Content-Type-Options', 'nosniff')

  if (!headers.has('Content-Disposition')) {
    const filename = path.split('/').at(-1)
    headers.set('Content-Disposition', `${shouldOpenInline(contentType) ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(filename)}`)
  }
  if (object.httpEtag) headers.set('ETag', object.httpEtag)
  if (Number.isFinite(object.size)) headers.set('Content-Length', String(object.size))
  return headers
}

export async function handleAssignmentMediaRequest(context) {
  const method = context.request.method
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
  }
  // Production objects still live in the existing ELO_BUCKET binding.
  // CAMPUS_BUCKET remains only as a migration fallback.
  const bucket = context.env?.ELO_BUCKET ?? context.env?.CAMPUS_BUCKET
  if (!bucket) return notFound()

  const path = requestedPath(context.params)
  if (!isSafeAssignmentPath(path)) return notFound()

  try {
    const key = `${ASSIGNMENTS_PREFIX}${path}`
    const object = method === 'HEAD'
      ? await bucket.head(key)
      : await bucket.get(key)
    if (!object) return notFound()

    const headers = headersFor(object, path)
    if (context.request.headers.get('If-None-Match') === object.httpEtag) {
      headers.delete('Content-Length')
      return new Response(null, { status: 304, headers })
    }

    return new Response(method === 'HEAD' ? null : object.body, { status: 200, headers })
  } catch {
    return notFound()
  }
}
