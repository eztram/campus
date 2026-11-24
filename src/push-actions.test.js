import { describe, expect, it, vi } from 'vitest'
import { deactivateSubscription, registerSubscription } from './push-actions.js'
import { isOptedOut, linkPushToAccount, readOptOut, writeOptOut } from './push-link.js'

function browserSubscription({ unsubscribe = vi.fn().mockResolvedValue(true) } = {}) {
  return { endpoint: 'https://push/1', toJSON: () => ({ endpoint: 'https://push/1' }), unsubscribe }
}

function memoryStorage() {
  const values = new Map()
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  }
}

describe('A. registration failure keeps the browser subscription', () => {
  it('does not unsubscribe and does not mark anything as registered', async () => {
    const subscription = browserSubscription()
    const writeManagement = vi.fn()
    const register = vi.fn().mockRejectedValue({ status: 500 })
    await expect(registerSubscription(subscription, {}, { register, writeManagement, writeOptOut: vi.fn() })).rejects.toBeTruthy()
    expect(subscription.unsubscribe).not.toHaveBeenCalled()
    expect(writeManagement).not.toHaveBeenCalled()
  })

  it('treats a response without credentials as a failure, still without unsubscribing', async () => {
    const subscription = browserSubscription()
    const writeManagement = vi.fn()
    await expect(registerSubscription(subscription, {}, { register: vi.fn().mockResolvedValue({}), writeManagement, writeOptOut: vi.fn() }))
      .rejects.toThrow('Missing management credentials')
    expect(subscription.unsubscribe).not.toHaveBeenCalled()
    expect(writeManagement).not.toHaveBeenCalled()
  })

  it('reuses the same subscription and clears a previous opt-out when activating again', async () => {
    const subscription = browserSubscription()
    const register = vi.fn().mockResolvedValue({ id: 'sub-1', management_token: 'tok' })
    const writeManagement = vi.fn()
    const optOut = vi.fn()
    expect(await registerSubscription(subscription, { reminders: true }, { register, writeManagement, writeOptOut: optOut }))
      .toEqual({ id: 'sub-1', token: 'tok' })
    expect(register).toHaveBeenCalledWith({ endpoint: 'https://push/1' }, { reminders: true })
    expect(optOut).toHaveBeenCalledWith(null)
    expect(writeManagement).toHaveBeenCalledWith({ id: 'sub-1', token: 'tok' })
  })
})

describe('explicit deactivation', () => {
  const management = { id: 'sub-1', token: 'tok' }

  it('B. deletes on the server first, then unsubscribes and clears management', async () => {
    const order = []
    const subscription = browserSubscription({ unsubscribe: vi.fn(async () => { order.push('unsubscribe') }) })
    const deleteRemote = vi.fn(async () => { order.push('delete') })
    const writeManagement = vi.fn()
    const optOut = vi.fn()
    expect(await deactivateSubscription(management, { deleteRemote, getSubscription: async () => subscription, writeManagement, writeOptOut: optOut }))
      .toEqual({ unsubscribed: true })
    expect(order).toEqual(['delete', 'unsubscribe'])
    expect(deleteRemote).toHaveBeenCalledWith('sub-1', 'tok')
    expect(writeManagement).toHaveBeenCalledWith(null)
    expect(optOut).toHaveBeenLastCalledWith(null)
  })

  it('C. clears management and remembers the opt-out even if unsubscribe fails', async () => {
    const storage = memoryStorage()
    const subscription = browserSubscription({ unsubscribe: vi.fn().mockRejectedValue(new Error('browser')) })
    const writeManagement = vi.fn()
    const result = await deactivateSubscription(management, {
      deleteRemote: vi.fn().mockResolvedValue(null),
      getSubscription: async () => subscription,
      writeManagement,
      writeOptOut: (value) => writeOptOut(value, storage),
    })
    expect(result).toEqual({ unsubscribed: false })
    expect(writeManagement).toHaveBeenCalledWith(null)
    expect(readOptOut(storage)).toBe('https://push/1')
    expect(isOptedOut(subscription, readOptOut(storage))).toBe(true)

    // Next app load: PushLinker must not register the opted-out subscription again.
    const register = vi.fn()
    const linkAccount = vi.fn()
    const state = await linkPushToAccount({
      userId: 'u1',
      force: true,
      deps: {
        permission: 'granted',
        getSubscription: async () => subscription,
        readManagement: () => null,
        writeManagement: vi.fn(),
        getRemote: vi.fn(),
        register,
        linkAccount,
        readRecord: () => null,
        writeRecord: vi.fn(),
        readOptOut: () => readOptOut(storage),
        now: () => 1,
      },
    })
    expect(state).toEqual({ status: 'opted-out' })
    expect(register).not.toHaveBeenCalled()
    expect(linkAccount).not.toHaveBeenCalled()
  })

  it('D. keeps everything when the server DELETE fails', async () => {
    const subscription = browserSubscription()
    const writeManagement = vi.fn()
    const optOut = vi.fn()
    await expect(deactivateSubscription(management, {
      deleteRemote: vi.fn().mockRejectedValue({ status: 503 }),
      getSubscription: async () => subscription,
      writeManagement,
      writeOptOut: optOut,
    })).rejects.toMatchObject({ status: 503 })
    expect(subscription.unsubscribe).not.toHaveBeenCalled()
    expect(writeManagement).not.toHaveBeenCalled()
    expect(optOut).not.toHaveBeenCalled()
  })

  it('still unsubscribes a browser-only subscription that was never registered', async () => {
    const subscription = browserSubscription()
    const deleteRemote = vi.fn()
    expect(await deactivateSubscription(null, { deleteRemote, getSubscription: async () => subscription, writeManagement: vi.fn(), writeOptOut: vi.fn() }))
      .toEqual({ unsubscribed: true })
    expect(deleteRemote).not.toHaveBeenCalled()
    expect(subscription.unsubscribe).toHaveBeenCalledTimes(1)
  })
})

describe('opt-out marker', () => {
  it('only matches the exact deactivated endpoint', () => {
    expect(isOptedOut({ endpoint: 'https://push/1' }, 'https://push/1')).toBe(true)
    expect(isOptedOut({ endpoint: 'https://push/2' }, 'https://push/1')).toBe(false)
    expect(isOptedOut(null, 'https://push/1')).toBe(false)
    expect(isOptedOut({ endpoint: 'https://push/1' }, null)).toBe(false)
  })
})
