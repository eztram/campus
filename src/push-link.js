import { useEffect, useState } from 'react'
import { createPushSubscription, getPushSubscription } from './api.js'
import { linkPushSubscription } from './account/api.js'
import { DEFAULT_PUSH_PREFERENCES, managementFromResponse, readPushManagement, writePushManagement } from './pwa.js'

/**
 * Links this device's real PushSubscription to the signed-in account with two defenses:
 * 1. registration through the same-origin BFF (/api/elo/public/push/*), reusing an
 *    existing record and only re-registering when the backend no longer knows it;
 * 2. account sync: POST /api/account/push/link with subscription.toJSON().
 * Runs on login/context load, when a subscription is created (campus:push-changed) and
 * at most every 12 hours otherwise. It never asks for permission, never creates a new
 * browser subscription and never calls unsubscribe().
 */

const LINK_KEY = 'campus.push.link.v1'
const RELINK_AFTER_MS = 12 * 60 * 60 * 1000

export function readLinkRecord(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(LINK_KEY))
    return value && typeof value.userId === 'string' && typeof value.endpoint === 'string' ? value : null
  } catch {
    return null
  }
}

export function writeLinkRecord(value, storage = globalThis.localStorage) {
  try {
    if (value) storage?.setItem(LINK_KEY, JSON.stringify(value))
    else storage?.removeItem(LINK_KEY)
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
}

/**
 * Endpoint the user explicitly deactivated. If the browser could not drop that
 * subscription, Campus must still treat it as off and never re-register it on its own.
 */
const OPT_OUT_KEY = 'campus.push.opt-out.v1'

export function readOptOut(storage = globalThis.localStorage) {
  try {
    return storage?.getItem(OPT_OUT_KEY) || null
  } catch {
    return null
  }
}

export function writeOptOut(endpoint, storage = globalThis.localStorage) {
  try {
    if (endpoint) storage?.setItem(OPT_OUT_KEY, endpoint)
    else storage?.removeItem(OPT_OUT_KEY)
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
}

export const isOptedOut = (subscription, optOut = readOptOut()) => Boolean(subscription?.endpoint) && subscription.endpoint === optOut

export function needsRelink(record, { userId, endpoint, now }) {
  return !record || record.userId !== userId || record.endpoint !== endpoint || now - record.at > RELINK_AFTER_MS
}

export async function currentPushSubscription() {
  if (typeof navigator === 'undefined' || !navigator.serviceWorker) return null
  const registration = await navigator.serviceWorker.getRegistration('/')
  return (await registration?.pushManager.getSubscription()) ?? null
}

const defaultDeps = () => ({
  permission: typeof Notification === 'undefined' ? 'default' : Notification.permission,
  getSubscription: currentPushSubscription,
  readManagement: () => readPushManagement(),
  writeManagement: (value) => writePushManagement(value),
  getRemote: getPushSubscription,
  register: createPushSubscription,
  linkAccount: linkPushSubscription,
  readRecord: () => readLinkRecord(),
  readOptOut: () => readOptOut(),
  writeRecord: (value) => writeLinkRecord(value),
  now: () => Date.now(),
})

let inFlight = null
let linkState = { status: 'unknown' }

export function getLinkState() {
  return linkState
}

function setLinkState(next) {
  linkState = next
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('campus:push-link-changed'))
  return next
}

export function linkPushToAccount({ userId, force = false, deps = {} } = {}) {
  if (!userId) return Promise.resolve(setLinkState({ status: 'error' }))
  if (inFlight) return inFlight
  const d = { ...defaultDeps(), ...deps }
  inFlight = (async () => {
    if (d.permission !== 'granted') return setLinkState({ status: 'not-granted' })
    const subscription = await d.getSubscription()
    if (!subscription) return setLinkState({ status: 'no-subscription' })
    if (isOptedOut(subscription, d.readOptOut())) return setLinkState({ status: 'opted-out' })
    const { endpoint } = subscription
    const now = d.now()
    if (!force && !needsRelink(d.readRecord(), { userId, endpoint, now })) {
      return setLinkState({ status: 'linked', cached: true })
    }
    let registered = false
    const management = d.readManagement()
    if (management) {
      try {
        await d.getRemote(management.id, management.token)
        registered = true
      } catch (error) {
        if (![401, 403, 404].includes(error?.status)) return setLinkState({ status: 'error' })
      }
    }
    if (!registered) {
      const created = managementFromResponse(await d.register(subscription.toJSON(), { ...DEFAULT_PUSH_PREFERENCES }))
      if (!created) return setLinkState({ status: 'error' })
      d.writeManagement(created)
    }
    await d.linkAccount(subscription.toJSON())
    d.writeRecord({ userId, endpoint, at: now })
    return setLinkState({ status: 'linked' })
  })()
    .catch(() => setLinkState({ status: 'error' }))
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

export function resetPushLink() {
  writeLinkRecord(null)
  setLinkState({ status: 'unknown' })
}

/** What logout sends so the backend can detach this device: endpoint first, else subscription id. */
export async function devicePayload(deps = {}) {
  const d = { getSubscription: currentPushSubscription, readManagement: () => readPushManagement(), ...deps }
  try {
    const subscription = await d.getSubscription()
    if (typeof subscription?.endpoint === 'string' && subscription.endpoint) return { endpoint: subscription.endpoint }
  } catch {
    // Fall back to the stored subscription id.
  }
  try {
    const management = d.readManagement()
    if (management?.id) return { subscription_id: management.id }
  } catch {
    // Nothing to detach.
  }
  return null
}

export function usePushLinkState() {
  const [state, setState] = useState(getLinkState)
  useEffect(() => {
    const update = () => setState(getLinkState())
    window.addEventListener('campus:push-link-changed', update)
    return () => window.removeEventListener('campus:push-link-changed', update)
  }, [])
  return state
}
