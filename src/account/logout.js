import { devicePayload } from '../push-link.js'
import { logoutAccount } from './api.js'
import { SELF_HOSTED } from '../config.js'

export const LOGOUT_MESSAGES = Object.freeze({
  offline: 'Necesitas conexión para cerrar sesión de forma segura en este dispositivo.',
  failed: 'No se pudo cerrar la sesión. Inténtalo nuevamente.',
})

/**
 * Secure logout: tells the backend which push endpoint belongs to this device so it
 * stops receiving this account's notifications. It never calls unsubscribe(): the
 * browser subscription stays and can be linked again by the next account.
 * Offline logout is blocked because the device could keep receiving notifications.
 */
export async function secureLogout({ clearLocal, deps = {} }) {
  const online = deps.online ?? (typeof navigator === 'undefined' || navigator.onLine !== false)
  if (!online) return { ok: false, message: LOGOUT_MESSAGES.offline }
  const payload = SELF_HOSTED ? null : await (deps.devicePayload ?? devicePayload)()
  try {
    await (deps.request ?? logoutAccount)(payload)
  } catch (error) {
    // 401 means the session was already gone; the device can still be cleared.
    if (error?.status !== 401) return { ok: false, message: error?.status ? LOGOUT_MESSAGES.failed : LOGOUT_MESSAGES.offline }
  }
  clearLocal()
  return { ok: true }
}
