import { describe, expect, it } from 'vitest'
import { pushStatus } from './push-status.js'

describe('real push state', () => {
  const base = { supported: true, appleMobile: false, standalone: false, permission: 'default', subscription: null }

  it('requires both permission and a real subscription to be active', () => {
    expect(pushStatus({ ...base, permission: 'granted', subscription: { endpoint: 'push' } })).toBe('active')
    expect(pushStatus({ ...base, permission: 'granted', subscription: null })).toBe('inactive')
    expect(pushStatus(base)).toBe('inactive')
  })

  it('distinguishes denied, unsupported and iPhone installation states', () => {
    expect(pushStatus({ ...base, permission: 'denied' })).toBe('denied')
    expect(pushStatus({ ...base, supported: false })).toBe('unsupported')
    expect(pushStatus({ ...base, appleMobile: true, standalone: false })).toBe('requires-install')
    expect(pushStatus({ ...base, appleMobile: true, standalone: true })).toBe('inactive')
  })
})
