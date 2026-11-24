import { createPushSubscription, deletePushSubscription } from './api.js'
import { managementFromResponse, writePushManagement } from './pwa.js'
import { writeOptOut } from './push-link.js'

/**
 * Registers an existing or freshly created browser subscription with the server.
 * On failure the browser subscription is kept (never unsubscribed) and nothing is
 * marked as registered, so PushLinker or a new "Activar" can finish the job later.
 */
export async function registerSubscription(subscription, preferences, deps = {}) {
  const d = { register: createPushSubscription, writeManagement: writePushManagement, writeOptOut, ...deps }
  // Activating again is an explicit opt-in: forget a previous explicit deactivation.
  d.writeOptOut(null)
  const management = managementFromResponse(await d.register(subscription.toJSON(), preferences))
  if (!management) throw new Error('Missing management credentials')
  d.writeManagement(management)
  return management
}

/**
 * Explicit deactivation: 1) DELETE on the server, 2) unsubscribe() in the browser.
 * If the server DELETE fails, nothing local changes. Once it succeeds, local
 * management is always cleared and the endpoint is remembered as opted out, even
 * if the browser cannot unsubscribe, so it is never re-registered automatically.
 */
export async function deactivateSubscription(management, deps = {}) {
  const d = {
    deleteRemote: deletePushSubscription,
    getSubscription: async () => null,
    writeManagement: writePushManagement,
    writeOptOut,
    ...deps,
  }
  if (management) await d.deleteRemote(management.id, management.token)
  d.writeManagement(null)

  let subscription = null
  try {
    subscription = await d.getSubscription()
  } catch {
    subscription = null
  }
  if (!subscription) return { unsubscribed: true }

  d.writeOptOut(subscription.endpoint)
  try {
    await subscription.unsubscribe()
    d.writeOptOut(null)
    return { unsubscribed: true }
  } catch {
    return { unsubscribed: false }
  }
}
