export const DEFAULT_PUSH_PREFERENCES = Object.freeze({
  new_assignment: true,
  reminders: true,
  exams: true,
  presentations: true,
  schedule_changes: true,
  reminder_3_days: false,
  reminder_1_day: true,
  reminder_3_hours: true,
})

const PUSH_MANAGEMENT_KEY = 'campus.push.management.v1'
const LEGACY_PUSH_MANAGEMENT_KEY = 'elo.push.management.v1'

export function isStandalone(windowObject = window, navigatorObject = navigator) {
  return windowObject.matchMedia?.('(display-mode: standalone)').matches === true
    || navigatorObject.standalone === true
}

export function isAppleMobile(navigatorObject = navigator) {
  return 'standalone' in navigatorObject && navigatorObject.maxTouchPoints > 0
}

export function supportsPush(windowObject = window, navigatorObject = navigator) {
  return 'Notification' in windowObject
    && 'serviceWorker' in navigatorObject
    && 'PushManager' in windowObject
}

export function urlBase64ToUint8Array(value) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Invalid VAPID public key')
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  return Uint8Array.from(raw, (character) => character.charCodeAt(0))
}

export function publicVapidKey(configuration) {
  return configuration?.vapid_public_key
    ?? configuration?.public_key
    ?? configuration?.vapidPublicKey
    ?? null
}

export function managementFromResponse(response) {
  const id = response?.id ?? response?.subscription_id
  const token = response?.management_token ?? response?.token
  return typeof id === 'string' && typeof token === 'string' ? { id, token } : null
}

export function preferencesFromResponse(response) {
  const incoming = response?.preferences
  if (!incoming || typeof incoming !== 'object') return { ...DEFAULT_PUSH_PREFERENCES }
  return Object.fromEntries(Object.entries(DEFAULT_PUSH_PREFERENCES).map(([key, fallback]) => [
    key,
    typeof incoming[key] === 'boolean' ? incoming[key] : fallback,
  ]))
}

export function readPushManagement(storage = localStorage) {
  try {
    const value = JSON.parse(storage.getItem(PUSH_MANAGEMENT_KEY) ?? storage.getItem(LEGACY_PUSH_MANAGEMENT_KEY))
    return typeof value?.id === 'string' && typeof value?.token === 'string' ? value : null
  } catch {
    return null
  }
}

export function writePushManagement(value, storage = localStorage) {
  if (!value) {
    storage.removeItem(PUSH_MANAGEMENT_KEY)
    storage.removeItem(LEGACY_PUSH_MANAGEMENT_KEY)
    return
  }
  storage.setItem(PUSH_MANAGEMENT_KEY, JSON.stringify({ id: value.id, token: value.token }))
  storage.removeItem(LEGACY_PUSH_MANAGEMENT_KEY)
}

export function updateAppBadge(count, navigatorObject = navigator) {
  if (!('setAppBadge' in navigatorObject) || !Number.isFinite(count)) return Promise.resolve()
  return count > 0 ? navigatorObject.setAppBadge(count) : navigatorObject.clearAppBadge?.()
}
