import { isLegalPath, notificationDetails, safeAppUrl, shouldHandleFetch } from './sw-logic.js'

const CACHE_NAME = 'campus-shell-v13'
const SHELL_URLS = [
  '/',
  '/inicio',
  '/manifest.webmanifest',
  '/icons/favicon.ico',
  '/icons/favicon-32x32.png',
  '/icons/apple-touch-icon.png',
  '/icons/android-chrome-192x192.png',
  '/icons/android-chrome-512x512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
  if (event.data?.type === 'SET_BADGE') setBadge(event.data.count)
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (!shouldHandleFetch(request, self.location.origin)) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          const cacheResponse = response.ok ? response.clone() : null
          if (cacheResponse) {
            const cache = await caches.open(CACHE_NAME)
            await cache.put(isLegalPath(url.pathname) ? request : '/', cacheResponse)
          }
          return response
        })
        .catch(async () => {
          if (isLegalPath(url.pathname)) {
            const legalResponse = await caches.match(request)
            if (legalResponse) return legalResponse
          }
          return caches.match('/')
        }),
    )
    return
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname === '/manifest.webmanifest') {
    event.respondWith(
      caches.match(request).then((cached) => cached ?? fetch(request).then(async (response) => {
        const cacheResponse = response.ok ? response.clone() : null
        if (cacheResponse) {
          const cache = await caches.open(CACHE_NAME)
          await cache.put(request, cacheResponse)
        }
        return response
      })),
    )
  }
})

self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data?.json() ?? {}
  } catch {
    payload = { body: event.data?.text() ?? '' }
  }

  const { title, body, url } = notificationDetails(payload, self.location.origin)
  event.waitUntil(Promise.all([
    self.registration.showNotification(title, {
      body,
      icon: '/icons/android-chrome-192x192.png',
      badge: '/icons/android-chrome-192x192.png',
      tag: typeof payload.tag === 'string' ? payload.tag : undefined,
      data: { url },
    }),
    setBadge(payload.badge_count),
  ]))
})

// When the browser rotates this device's subscription, tell the account about the new one.
// It never subscribes again and never unsubscribes; the app re-registers on next open.
self.addEventListener('pushsubscriptionchange', (event) => {
  const subscription = event.newSubscription
  if (!subscription) return
  event.waitUntil(
    fetch('/api/account/push/link', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription.toJSON()),
      credentials: 'same-origin',
      cache: 'no-store',
    }).catch(() => undefined),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = safeAppUrl(event.notification.data?.url, self.location.origin)
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      const exact = clients.find((client) => client.url === target)
      if (exact) return exact.focus()
      const existing = clients.find((client) => new URL(client.url).origin === self.location.origin)
      if (existing) {
        await existing.navigate(target)
        return existing.focus()
      }
      return self.clients.openWindow(target)
    }),
  )
})

function setBadge(count) {
  if (!Number.isFinite(count) || !('setAppBadge' in self.navigator)) return Promise.resolve()
  return count > 0 ? self.navigator.setAppBadge(count) : self.navigator.clearAppBadge?.()
}
