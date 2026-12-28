import { createHash } from 'node:crypto'
import { afterEach, expect, it, vi } from 'vitest'
import vercel from '../api/campus.js'
import netlify from '../netlify/functions/campus.mjs'
import worker from './cloudflare.js'

const origin = 'https://curso.example.org'
const token = 't'.repeat(43)
const env = {
  CAMPUS_ORIGIN: origin, CAMPUS_SESSION_SECRET: 's'.repeat(43),
  CAMPUS_USERS: JSON.stringify([{ id: 'a', name: 'Alba', tokenHash: createHash('sha256').update(token).digest('hex') }]),
  TURSO_DATABASE_URL: 'https://db.example.org', TURSO_AUTH_TOKEN: 'test',
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it.each([
  ['Vercel', vercel.fetch, '/api/campus?campusPath='],
  ['Vercel (URL original)', vercel.fetch, ''],
  ['Netlify', netlify, ''],
])('%s admite entrar y consultar el progreso', async (_, dispatch, prefix) => {
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value)
  const request = (path, options) => dispatch(new Request(origin + prefix + path, options))
  const send = vi.fn(async () => Response.json({ results: [
    { type: 'ok', response: { result: { rows: [] } } },
  ] }))
  vi.stubGlobal('fetch', send)
  expect((await request('/api/account/me')).status).toBe(401)
  const response = await request('/auth/login', {
    method: 'POST', headers: { origin }, body: new URLSearchParams({ token, returnTo: '/horario' }),
  })
  expect(response.status).toBe(303)
  expect(response.headers.get('location')).toBe('/horario')
  const cookie = response.headers.get('set-cookie').split(';')[0]
  const summary = await request('/api/account/summary', { headers: { cookie } })
  expect((await summary.json()).completed_total).toBe(0)
  expect(send).toHaveBeenCalledOnce()
})

it('Cloudflare separa los recursos públicos de la API incluso si falta DB', async () => {
  const assets = { fetch: vi.fn(() => new Response('Campus')) }
  const request = path => worker.fetch(new Request(origin + path), { ...env, ASSETS: assets })
  expect(await (await request('/horario')).text()).toBe('Campus')
  expect((await request('/api/account/me')).status).toBe(503)
  expect((await request('/auth/login')).status).toBe(503)
  expect(assets.fetch).toHaveBeenCalledOnce()
})
