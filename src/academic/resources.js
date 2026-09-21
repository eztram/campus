const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'])

function fileExtension(resource) {
  const filename = resource.filename ?? resource.public_path ?? ''
  const clean = filename.split(/[?#]/)[0]
  const extension = clean.includes('.') ? clean.split('.').at(-1).toLowerCase() : ''
  return extension
}

export function resourcesOf(assignment) {
  return Array.isArray(assignment?.resources) ? assignment.resources : []
}

export function isImageResource(resource) {
  return resource?.mime_type?.startsWith('image/') || IMAGE_EXTENSIONS.has(fileExtension(resource))
}

export function safeAssignmentPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/media/assignments/')) return null
  if (value.includes('\\') || value.includes('\0')) return null

  try {
    const pathname = value.split(/[?#]/)[0]
    const relative = decodeURIComponent(pathname.slice('/media/assignments/'.length))
    if (!relative || relative.split('/').some((part) => !part || part === '.' || part === '..' || part.startsWith('.'))) return null
    return value
  } catch {
    return null
  }
}

export function assignmentResourceUrl(resource) {
  const path = safeAssignmentPath(resource?.public_path)
  if (!path || !resource?.id) return path
  const separator = path.includes('?') ? '&' : '?'
  return `${path}${separator}resource=${encodeURIComponent(resource.id)}`
}

export function safeExternalUrl(value) {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

export function safeYoutubeUrl(value) {
  const href = safeExternalUrl(value)
  if (!href) return null
  const hostname = new URL(href).hostname.toLowerCase()
  return ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(hostname) ? href : null
}

export function validYoutubeId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{11}$/.test(value) ? value : null
}

export function resourceFormat(resource) {
  const extension = fileExtension(resource)
  if (extension) return extension.toUpperCase()
  const mime = resource?.mime_type
  if (mime === 'application/pdf') return 'PDF'
  return 'ARCHIVO'
}

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`
}
