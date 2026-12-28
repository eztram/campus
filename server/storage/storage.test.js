import { randomUUID } from 'node:crypto'
import { unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { localStore } from './local.js'
import { d1Store } from './d1.js'
import { tursoStore } from './turso.js'

const first = '2026-09-04T12:30:00.000Z'
const next = '2026-09-05T12:30:00.000Z'
const env = { TURSO_DATABASE_URL: 'libsql://curso.example.org', TURSO_AUTH_TOKEN: 'prueba' }

afterEach(() => vi.unstubAllGlobals())

it('SQLite conserva el progreso al reiniciar y separa las cuentas', async () => {
  const path = join(tmpdir(), `campus-${randomUUID()}.sqlite`)
  const store = localStore(path)
  try {
    try {
      await store.set('alba', 'ondas', first)
      await store.set('alba', 'ondas', next)
      await store.set('alba', 'circuitos', first)
      await store.set('diego', 'ondas', first)
    } finally {
      store.close()
    }
    const reopened = localStore(path)
    try {
      expect(await reopened.get('alba')).toEqual([
        { assignment_id: 'ondas', completed_at: next },
        { assignment_id: 'circuitos', completed_at: first },
      ])
      await reopened.set('alba', 'ondas', null)
      expect(await reopened.get('alba')).toEqual([{ assignment_id: 'circuitos', completed_at: first }])
      expect(await reopened.get('diego')).toEqual([{ assignment_id: 'ondas', completed_at: first }])
      expect(await reopened.get('luna')).toEqual([])
    } finally {
      reopened.close()
    }
  } finally {
    unlinkSync(path)
  }
})

it('D1 enlaza los parámetros y distingue una consulta fallida de una lista vacía', async () => {
  const rows = [{ assignment_id: 'ondas', completed_at: first }]
  const run = vi.fn().mockResolvedValueOnce({ success: true, results: rows })
    .mockResolvedValueOnce({ success: false, results: [] })
  const bind = vi.fn(() => ({ run }))
  const store = d1Store({ prepare: () => ({ bind }) })
  expect(await store.get('alba')).toEqual(rows)
  expect(bind).toHaveBeenCalledWith('alba')
  await expect(store.set('alba', 'ondas', null)).rejects.toThrow('D1')
  expect(bind).toHaveBeenLastCalledWith('alba', 'ondas')
})

it.each(['libsql', 'turso', 'https'])('Turso convierte %s a HTTPS y usa parámetros de texto', async protocol => {
  const text = value => ({ type: 'text', value })
  const reply = rows => Response.json({ results: [
    { type: 'ok', response: { type: 'execute', result: { rows } } },
    { type: 'ok', response: { type: 'close' } },
  ] })
  const send = vi.fn().mockResolvedValueOnce(reply([]))
    .mockResolvedValueOnce(reply([[text('ondas'), text(first)]]))
  vi.stubGlobal('fetch', send)
  const store = tursoStore({ ...env, TURSO_DATABASE_URL: `${protocol}://curso.example.org/` })
  await store.set('alba', 'ondas', first)
  const [url, options] = send.mock.calls[0]
  expect(url).toBe('https://curso.example.org/v2/pipeline')
  expect(options.headers.Authorization).toBe('Bearer prueba')
  expect(options.redirect).toBe('error')
  expect(JSON.parse(options.body).requests).toEqual([
    { type: 'execute', stmt: { sql: expect.stringContaining('VALUES (?, ?, ?)'), args: [text('alba'), text('ondas'), text(first)] } },
    { type: 'close' },
  ])
  expect(await store.get('alba')).toEqual([{ assignment_id: 'ondas', completed_at: first }])
})

it('rechaza conexiones incompletas y errores HTTP o SQL de Turso', async () => {
  expect(() => d1Store()).toThrow('D1')
  expect(() => tursoStore({})).toThrow('Turso')
  expect(() => tursoStore({ ...env, TURSO_DATABASE_URL: 'http://curso.example.org' })).toThrow('TURSO_DATABASE_URL')
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 403 }))
    .mockResolvedValueOnce(Response.json({ results: [{ type: 'error', error: { message: 'interna' } }] })))
  const store = tursoStore(env)
  await expect(store.get('alba')).rejects.toThrow('HTTP 403')
  await expect(store.set('alba', 'ondas', first)).rejects.toThrow('Falló la consulta a Turso.')
})
