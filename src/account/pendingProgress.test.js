import { afterEach, expect, it, vi } from 'vitest'
import { createProgressQueue } from './pendingProgress.js'

const cleanups = []
afterEach(() => {
  for (const stop of cleanups.splice(0)) stop()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function setup() {
  vi.useFakeTimers()
  const env = new EventTarget()
  env.navigator = { onLine: false }
  const data = new Map()
  env.localStorage = {
    get length() { return data.size },
    key: n => [...data.keys()][n],
    getItem: key => data.get(key) ?? null,
    setItem: (key,value) => data.set(key,value),
    removeItem: key => data.delete(key),
  }
  const requests = []
  const state = { owner: 'one', expire: vi.fn(), errors: [] }
  function open(owner) {
    const q = createProgressQueue(owner, value => { state.view = value }, state.expire, env)
    const stop = q.start()
    cleanups.push(stop)
    return { ...q, stop }
  }
  vi.stubGlobal('fetch', vi.fn(async (path, options) => {
    if (path.endsWith('/me')) return Response.json({ data: { user: { id: state.owner } } })
    requests.push([path,options.method,options.headers['X-Campus-Account']])
    const error = state.errors.shift()
    if (error === 'disconnect') throw new TypeError('Offline')
    if (error) return Response.json({ok:false}, {status:error})
    return Response.json({ assignment_id: path.split('/').at(-2), completed: options.method === 'POST' })
  }))
  async function online() {
    env.navigator.onLine = true
    env.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(1)
  }
  return { open, state, env, online, data, requests }
}

it('retains only the final desired state, separated by account after reload', async () => {
  const { open, state, online, data, requests } = setup()
  const first = open('one')
  first.enqueue('task',true)
  first.enqueue('task',false)
  first.enqueue('next',true)
  await vi.advanceTimersByTimeAsync(10000)
  expect(requests).toHaveLength(0)
  expect(data.size).toBe(2)
  first.stop()
  const second = open('two')
  expect(state.view.pending.size).toBe(0)
  second.stop()
  open('one')
  await online()
  await vi.advanceTimersByTimeAsync(10)
  expect(requests).toEqual([
    ['/api/account/assignments/task/complete','DELETE','one'],
    ['/api/account/assignments/next/complete','POST','one'],
  ])
  expect(data.size).toBe(0)
})

it('does not write when the session changed while offline', async () => {
  const { open, state, online, requests, data } = setup()
  open('one').enqueue('task',true)
  state.owner = 'two'
  await online()
  expect(requests).toHaveLength(0)
  expect(state.expire).toHaveBeenCalledOnce()
  expect(data.size).toBe(1)
})

it('stops on a 401, preserves the change and waits for authenticated reentry', async () => {
  const { open, state, online, requests, data } = setup()
  state.errors.push(401)
  open('one').enqueue('task',true)
  await online()
  await online()
  await vi.advanceTimersByTimeAsync(70000)
  expect(requests).toHaveLength(1)
  expect(state.expire).toHaveBeenCalledOnce()
  expect(data.size).toBe(1)
})

it('retries temporary errors and discards a rejected change with an explanation', async () => {
  const { open, state, online, requests, data } = setup()
  state.errors.push('disconnect',503,404)
  open('one').enqueue('task',true)
  await online()
  expect(data.size).toBe(1)
  await vi.advanceTimersByTimeAsync(120000)
  expect(requests).toHaveLength(3)
  expect(data.size).toBe(0)
  expect(state.view.warning).toMatch(/ya no admite/)
})

it('keeps changes in memory if storage is unavailable', async () => {
  const { open, state, online, requests, env } = setup()
  env.localStorage.setItem = () => { throw new Error('Storage denied') }
  open('one').enqueue('task',true)
  expect(state.view.volatile).toBe(true)
  await online()
  expect(requests).toHaveLength(1)
  expect(state.view.volatile).toBe(false)
})
