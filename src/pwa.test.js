import { describe, expect, it, vi } from 'vitest'
import {
  isAppleMobile,
  isStandalone,
  managementFromResponse,
  preferencesFromResponse,
  publicVapidKey,
  readPushManagement,
  supportsPush,
  urlBase64ToUint8Array,
  writePushManagement,
} from './pwa.js'

function storage() {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

describe('PWA capabilities', () => {
  it('detects standalone using display mode or the iOS property', () => {
    expect(isStandalone({ matchMedia: () => ({ matches: true }) }, {})).toBe(true)
    expect(isStandalone({ matchMedia: () => ({ matches: false }) }, { standalone: true })).toBe(true)
    expect(isStandalone({ matchMedia: () => ({ matches: false }) }, {})).toBe(false)
  })

  it('uses iOS capabilities and touch support instead of a user-agent string', () => {
    expect(isAppleMobile({ standalone: false, maxTouchPoints: 5 })).toBe(true)
    expect(isAppleMobile({ maxTouchPoints: 5 })).toBe(false)
  })

  it('requires every browser Push capability', () => {
    const windowObject = { Notification: vi.fn(), PushManager: vi.fn() }
    expect(supportsPush(windowObject, { serviceWorker: {} })).toBe(true)
    expect(supportsPush(windowObject, {})).toBe(false)
  })
})

describe('Push data', () => {
  it('decodes a URL-safe VAPID public key', () => {
    vi.stubGlobal('atob', (value) => Buffer.from(value, 'base64').toString('binary'))
    expect([...urlBase64ToUint8Array('AQIDBA')]).toEqual([1, 2, 3, 4])
    vi.unstubAllGlobals()
  })

  it('accepts documented configuration and management response aliases', () => {
    expect(publicVapidKey({ vapid_public_key: 'key' })).toBe('key')
    expect(publicVapidKey({ public_key: 'fallback' })).toBe('fallback')
    expect(managementFromResponse({ subscription_id: 'id', management_token: 'token' })).toEqual({ id: 'id', token: 'token' })
    expect(preferencesFromResponse({ preferences: { reminders: false } }).reminders).toBe(false)
    expect(preferencesFromResponse({ preferences: { reminders: false } }).new_assignment).toBe(true)
  })

  it('stores only the management identifier and token', () => {
    const local = storage()
    writePushManagement({ id: 'device', token: 'manage', endpoint: 'private' }, local)
    expect(readPushManagement(local)).toEqual({ id: 'device', token: 'manage' })
    expect(local.getItem('campus.push.management.v1')).not.toContain('private')
    writePushManagement(null, local)
    expect(readPushManagement(local)).toBeNull()
  })

  it('reads the previous ELO push management record during migration', () => {
    const local = storage()
    local.setItem('elo.push.management.v1', JSON.stringify({ id: 'legacy-device', token: 'legacy-token' }))
    expect(readPushManagement(local)).toEqual({ id: 'legacy-device', token: 'legacy-token' })
  })
})
