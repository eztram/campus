export const GALLERY_PREFIX = 'gallery/'

const IMAGE_TYPES = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.avif', 'image/avif'],
])

const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
})

function extension(path) {
  const dotIndex = path.lastIndexOf('.')
  return dotIndex === -1 ? '' : path.slice(dotIndex).toLowerCase()
}

export function isSafeImagePath(path) {
  if (!path || path.startsWith('/') || path.endsWith('/')) return false
  if (path.includes('\\') || path.includes('\0') || path.includes('%')) return false

  const segments = path.split('/')
  if (segments.some((segment) => !segment || segment === '.' || segment === '..' || segment.startsWith('.'))) {
    return false
  }

  return IMAGE_TYPES.has(extension(path))
}

export function contentTypeFor(path) {
  return IMAGE_TYPES.get(extension(path)) ?? 'application/octet-stream'
}

export function naturalSort(items) {
  return [...items].sort((left, right) => naturalCollator.compare(left.key, right.key))
}

export function galleryItem(object) {
  if (!object?.key?.startsWith(GALLERY_PREFIX)) return null

  const key = object.key.slice(GALLERY_PREFIX.length)
  if (!isSafeImagePath(key)) return null

  return {
    key,
    url: `/media/${key.split('/').map(encodeURIComponent).join('/')}`,
  }
}

export function json(data, init = {}) {
  const headers = new Headers(init.headers)
  headers.set('Content-Type', 'application/json; charset=utf-8')
  headers.set('Cache-Control', 'no-store')
  return new Response(JSON.stringify(data), { ...init, headers })
}

export function methodNotAllowed() {
  return new Response('Method Not Allowed', {
    status: 405,
    headers: { Allow: 'GET, HEAD' },
  })
}

function mediaHeaders(object, path) {
  const headers = new Headers()
  object.writeHttpMetadata?.(headers)
  headers.set('Content-Type', object.httpMetadata?.contentType || contentTypeFor(path))
  headers.set('Cache-Control', 'public, max-age=3600')
  headers.set('X-Content-Type-Options', 'nosniff')

  if (object.httpEtag) headers.set('ETag', object.httpEtag)
  if (Number.isFinite(object.size)) headers.set('Content-Length', String(object.size))

  return headers
}

function requestedMediaPath(params) {
  const value = params?.path
  return Array.isArray(value) ? value.join('/') : value ?? ''
}

export async function handleGalleryRequest(context) {
  if (context.request.method !== 'GET') return methodNotAllowed()
  const bucket = context.env?.ELO_BUCKET ?? context.env?.CAMPUS_BUCKET
  if (!bucket) return json({ error: 'unavailable' }, { status: 500 })

  const cursor = new URL(context.request.url).searchParams.get('cursor') || undefined

  try {
    const result = await bucket.list({
      prefix: GALLERY_PREFIX,
      cursor,
      limit: 1000,
    })
    const items = naturalSort(result.objects.map(galleryItem).filter(Boolean))
    const hasMore = Boolean(result.truncated && result.cursor)

    return json({
      items,
      ...(hasMore ? { cursor: result.cursor } : {}),
      hasMore,
    })
  } catch {
    return json({ error: 'unavailable' }, { status: 500 })
  }
}

export async function handleMediaRequest(context) {
  const method = context.request.method
  if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed()
  const bucket = context.env?.ELO_BUCKET ?? context.env?.CAMPUS_BUCKET
  const notFound = () => new Response('Not Found', {
    status: 404,
    headers: { 'Cache-Control': 'private, no-store' },
  })
  if (!bucket) return notFound()

  const path = requestedMediaPath(context.params)
  if (!isSafeImagePath(path)) return notFound()

  const key = `${GALLERY_PREFIX}${path}`

  try {
    const object = method === 'HEAD'
      ? await bucket.head(key)
      : await bucket.get(key)

    if (!object) return notFound()

    const headers = mediaHeaders(object, path)
    if (context.request.headers.get('If-None-Match') === object.httpEtag) {
      headers.delete('Content-Length')
      return new Response(null, { status: 304, headers })
    }

    return new Response(method === 'HEAD' ? null : object.body, {
      status: 200,
      headers,
    })
  } catch {
    return notFound()
  }
}
