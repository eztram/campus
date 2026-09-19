import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createPushSubscription,
  deletePushSubscription,
  getPushConfiguration,
  getPushSubscription,
  updatePushPreferences,
} from './api.js'

afterEach(() => vi.unstubAllGlobals())

describe('public Push API', () => {
  it('uses the centralized public endpoints without caching', async () => {
    const fetch = vi.fn().mockImplementation(() => Promise.resolve(
      new Response(JSON.stringify({ ok: true, data: { id: 'device' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ))
    vi.stubGlobal('fetch', fetch)

    await getPushConfiguration()
    await createPushSubscription({ endpoint: 'push-endpoint' }, { reminders: true })
    await getPushSubscription('device/id', 'management-token')
    await updatePushPreferences('device/id', 'management-token', { reminders: false })
    await deletePushSubscription('device/id', 'management-token')

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      'https://api.eztram.co/campus/v1/public/push/config',
      'https://api.eztram.co/campus/v1/public/push/subscriptions',
      'https://api.eztram.co/campus/v1/public/push/subscriptions/device%2Fid',
      'https://api.eztram.co/campus/v1/public/push/subscriptions/device%2Fid',
      'https://api.eztram.co/campus/v1/public/push/subscriptions/device%2Fid',
    ])
    expect(fetch.mock.calls.map(([, options]) => options.method)).toEqual(['GET', 'POST', 'GET', 'PATCH', 'DELETE'])
    expect(fetch.mock.calls[1][1].body).toBe(JSON.stringify({ subscription: { endpoint: 'push-endpoint' }, preferences: { reminders: true } }))
    expect(fetch.mock.calls[2][1].headers.Authorization).toBe('Bearer management-token')
    fetch.mock.calls.forEach(([, options]) => expect(options.cache).toBe('no-store'))
  })
})
