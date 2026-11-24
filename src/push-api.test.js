import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createPushSubscription,
  deletePushSubscription,
  getPushConfiguration,
  getPushSubscription,
  getExpenses,
  updatePushPreferences,
} from './api.js'
import { linkPushSubscription } from './account/api.js'

afterEach(() => vi.unstubAllGlobals())

describe('Push API through the same-origin BFF', () => {
  it('uses /api/elo/public/push with the session, never the cross-origin API', async () => {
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
      '/api/elo/public/push/config',
      '/api/elo/public/push/subscriptions',
      '/api/elo/public/push/subscriptions/device%2Fid',
      '/api/elo/public/push/subscriptions/device%2Fid',
      '/api/elo/public/push/subscriptions/device%2Fid',
    ])
    fetch.mock.calls.forEach(([url, options]) => {
      expect(url).not.toContain('api.eztram.co')
      expect(options.credentials).toBe('same-origin')
    })
    expect(fetch.mock.calls.map(([, options]) => options.method)).toEqual(['GET', 'POST', 'GET', 'PATCH', 'DELETE'])
    expect(fetch.mock.calls[1][1].body).toBe(JSON.stringify({ subscription: { endpoint: 'push-endpoint' }, preferences: { reminders: true } }))
    expect(fetch.mock.calls[2][1].headers.Authorization).toBe('Bearer management-token')
    fetch.mock.calls.forEach(([, options]) => expect(options.cache).toBe('no-store'))
  })

  it('keeps public transparency reads cross-origin', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true, data: [] }), { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    await getExpenses()
    expect(fetch.mock.calls[0][0]).toBe('https://api.eztram.co/campus/v1/public/transparency/expenses')
  })

  it('syncs the subscription to the account with POST /api/account/push/link', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetch)
    const json = { endpoint: 'https://push/1', keys: { p256dh: 'k', auth: 'a' } }
    await linkPushSubscription(json)
    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe('/api/account/push/link')
    expect(options).toMatchObject({ method: 'POST', credentials: 'same-origin', cache: 'no-store' })
    expect(JSON.parse(options.body)).toEqual(json)
  })
})
