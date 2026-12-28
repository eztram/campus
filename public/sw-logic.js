export function safeAppUrl(value, origin) {
  try {
    if (typeof value !== 'string' || (!value.startsWith('/') && !value.startsWith(`${origin}/`))) {
      return new URL('/', origin).href
    }
    const url = new URL(value, origin)
    return url.origin === origin ? url.href : new URL('/', origin).href
  } catch {
    return new URL('/', origin).href
  }
}

export function notificationDetails(payload, origin) {
  return {
    title: typeof payload?.title === 'string' ? payload.title : 'Campus',
    body: typeof payload?.body === 'string' ? payload.body : 'Tienes una nueva notificación.',
    url: safeAppUrl(payload?.url, origin),
  }
}

export function shouldHandleFetch(request, origin) {
  if (request.method !== 'GET') return false
  const url = new URL(request.url)
  if (url.origin !== origin) return false
  // A standalone English page must never replace the offline application shell.
  if (url.pathname === '/en' || url.pathname.startsWith('/en/')) return false
  return !['/api/', '/auth/', '/media/', '/campus-api/'].some((prefix) => url.pathname.startsWith(prefix))
}

export function isLegalPath(pathname) {
  return pathname === '/legal' || pathname.startsWith('/legal/')
}
