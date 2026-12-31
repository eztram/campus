import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { handle } from './index.js'

// Los centros pueden reemplazar course.json sin tener que modificar estas pruebas.
vi.mock('./course.json', () => ({
  default: {
    organization: { id: 'escuela', name: 'Escuela', timezone: 'America/Santo_Domingo' },
    course: { id: 'curso', name: 'Curso' },
    subjects: [{ id: 'musica', name: 'Música' }, { id: 'arte', name: 'Arte' }],
    schedule: [{ id: 'clase', days: [1], starts_at: '08:00', ends_at: '09:00', subject_id: 'arte' }],
    assignments: [
      { id: 'a', title: 'Partitura', due_at: '2026-04-01T01:00:00Z', subject_id: 'musica', status: 'pending' },
      { id: 'b', title: 'Paisaje', due_at: '2026-03-31T18:00:00-04:00', subject_id: 'arte', status: 'pending' },
    ],
    events: [{ id: 'e', title: 'Dibujo', at: '2026-03-30T10:00:00-04:00' }],
  },
}))

const origin = 'https://curso.example.org'
const base = '/api/academic/courses/curso'
const complete = '/api/account/assignments/a/complete'
const token = 'x'.repeat(43)
const token2 = 'y'.repeat(43)
const hash = async value => Array.from(new Uint8Array(
  await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)),
), byte => byte.toString(16).padStart(2, '0')).join('')
const users = [
  { id: 'ana', name: 'Ana', list_number: 1, email: 'ana@example.org', tokenHash: await hash(token) },
  { id: 'luz', name: 'Luz', list_number: 2, email: 'luz@example.org', tokenHash: await hash(token2) },
]
const env = { CAMPUS_ORIGIN: origin, CAMPUS_USERS: JSON.stringify(users), CAMPUS_SESSION_SECRET: 'z'.repeat(40) }

let store
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-03-31T02:00:00Z'))
  const records = new Map()
  store = {
    get: vi.fn(async id => [...(records.get(id) ?? [])].map(([assignment_id, completed_at]) => ({ assignment_id, completed_at }))),
    set: vi.fn(async (id, task, time) => {
      if (!records.has(id)) records.set(id, new Map())
      if (time) records.get(id).set(task, time)
      else records.get(id).delete(task)
    }),
  }
})
afterEach(() => vi.useRealTimers())

function send(path, { method = 'GET', cookie, body, source = origin, vars = env } = {}) {
  const headers = {}
  if (source) headers.Origin = source
  if (cookie) headers.Cookie = cookie
  return handle(new Request(origin + path, { headers, method, body }), vars, store)
}

function signIn(key = token, returnTo = '/inicio') {
  return send('/auth/login', { method: 'POST', body: new URLSearchParams({ token: key, returnTo }) })
}

async function session(key) {
  const response = await signIn(key)
  expect(response.status).toBe(303)
  return response.headers.get('Set-Cookie').split(';')[0]
}

it('sirve un formulario local, rechaza claves incorrectas y limita el cuerpo de la solicitud', async () => {
  const page = await send('/auth/login?returnTo=%2Fhorario', { source: null })
  expect(page.headers.get('Cache-Control')).toContain('no-store')
  expect(page.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'")
  const html = await page.text()
  expect(html).toContain('action="/auth/login" method="post"')
  expect(html).toContain('value="/horario"')
  const bad = await signIn('w'.repeat(43))
  expect(bad.status).toBe(401)
  expect(bad.headers.has('Set-Cookie')).toBe(false)
  expect((await signIn('x'.repeat(5000))).status).toBe(400)
  expect((await send('/auth/login?token=' + token)).headers.has('Set-Cookie')).toBe(false)
})

it('redirige solo a la interfaz local y al salir borra la cookie de sesión', async () => {
  for (const dest of ['https://evil.example', '//evil.example', '/\\evil.example', '/auth/login', '/inicio/..//evil.example']) {
    expect((await signIn(token, dest)).headers.get('Location')).toBe('/inicio')
  }
  const response = await signIn(token, '/asignaciones?view=history&subject=arte')
  expect(response.headers.get('Location')).toBe('/asignaciones?view=history&subject=arte')
  const field = response.headers.get('Set-Cookie')
  for (const part of ['__Host-campus=', 'HttpOnly', 'SameSite=Lax', 'Path=/', 'Secure', 'Max-Age=604800']) {
    expect(field).toContain(part)
  }
  expect(field).not.toContain(token)
  const exit = await send('/auth/logout', { method: 'POST', cookie: field.split(';')[0] })
  expect(exit.headers.get('Set-Cookie')).toContain('Max-Age=0')
})

it('protege las lecturas, las escrituras y el acceso por origen', async () => {
  for (const path of ['/api/account/me', base + '/students', base + '/assignments/a', '/api/account/summary']) {
    expect((await send(path)).status).toBe(401)
  }
  const cookie = await session()
  for (const source of [null, 'https://otro.example.org']) {
    for (const path of ['/auth/login', '/auth/logout', complete]) {
      expect((await send(path, { method: 'POST', source, cookie })).status).toBe(403)
    }
  }
  expect((await send(complete, { method: 'DELETE' })).status).toBe(401)
  expect((await send(complete, { method: 'GET', cookie })).status).toBe(404)
  expect((await send(complete.replace('/a/', '/otra/'), { method: 'POST', cookie })).status).toBe(404)
  expect((await send('/api/academic/courses/otro/subjects', { cookie })).status).toBe(404)
  expect(store.set).not.toHaveBeenCalled()
})

it('invalida la sesión al expirar, al alterar el usuario o al rotar la clave personal', async () => {
  const cookie = await session()
  const me = '/api/account/me'
  expect((await send(me, { cookie: cookie.replace('ana.', 'luz.') })).status).toBe(401)
  const vars = { ...env, CAMPUS_USERS: JSON.stringify([{ ...users[0], tokenHash: await hash('v'.repeat(43)) }]) }
  expect((await send(me, { cookie, vars })).status).toBe(401)
  vi.setSystemTime(Date.now() + 7 * 86400000)
  expect((await send(me, { cookie })).status).toBe(401)
})

it('acepta HTTP en la interfaz local y rechaza solicitudes dirigidas a otro dominio', async () => {
  const local = 'http://127.0.0.1:3000'
  const vars = { ...env, CAMPUS_ORIGIN: local }
  const form = new Request(local + '/auth/login', {
    method: 'POST', headers: { Origin: local }, body: new URLSearchParams({ token }),
  })
  const cookie = (await handle(form, vars, store)).headers.get('Set-Cookie')
  expect(cookie).toContain('campus-local=')
  expect(cookie).not.toContain('Secure')
  const read = new Request(local + '/api/account/me', { headers: { Cookie: cookie.split(';')[0] } })
  expect((await handle(read, vars, store)).status).toBe(200)
  expect((await handle(read, env, store)).status).toBe(403)
})

it('rechaza configuraciones incompletas y oculta los errores internos', async () => {
  for (const vars of [{}, { ...env, CAMPUS_SESSION_SECRET: 'corta' },
    { ...env, CAMPUS_USERS: JSON.stringify([users[0], users[0]]) }, { ...env, CAMPUS_ORIGIN: 'http://campus.example.org' }]) {
    expect((await send('/auth/login', { vars })).status).toBe(503)
  }
  store.get.mockRejectedValueOnce(new Error('private'))
  const response = await send('/api/account/summary', { cookie: await session() })
  expect(response.status).toBe(503)
  expect(await response.text()).not.toContain('private')
})

it('entrega solo el perfil propio, el contexto del curso y los nombres del directorio', async () => {
  const cookie = await session()
  const profile = await (await send('/api/account/me', { cookie, source: null })).json()
  expect(profile.user).toEqual({ id: 'ana', name: 'Ana', list_number: 1, email: 'ana@example.org' })
  const context = await (await send('/api/account/context', { cookie })).json()
  expect(context.default_course_id).toBe('curso')
  expect(context.memberships[0].admin_permissions).toEqual([])
  expect(await (await send(base + '/students', { cookie })).json()).toEqual([
    { name: 'Ana', list_number: 1 }, { name: 'Luz', list_number: 2 },
  ])
})

it('resuelve fechas locales, días lectivos, filtros y detalles de las asignaciones', async () => {
  const cookie = await session()
  const get = async path => (await send(base + path, { cookie })).json()
  expect((await get('/now')).today_classes[0].subject.name).toBe('Arte')
  expect(await get('/schedule?date=2026-03-31')).toEqual([])
  expect((await send(base + '/schedule?date=2026-02-30', { cookie })).status).toBe(400)
  expect(await get('/subjects')).toHaveLength(2)
  expect(await get('/calendar?from=2026-03-30&to=2026-03-30')).toMatchObject([{ kind: 'event', title: 'Dibujo' }])
  expect(await get('/calendar?from=2026-03-31&to=2026-03-31')).toHaveLength(2)
  expect(await get('/assignments?subject=musica&to=2026-03-31')).toEqual([await get('/assignments/a')])
  expect(await get('/assignments?status=cancelled')).toEqual([])
})

it('impide aplicar cambios pendientes de otra cuenta a la sesión activa', async () => {
  const cookie = await session()
  for (const method of ['POST', 'DELETE']) {
    const response = await handle(new Request(origin + complete, {
      method, headers: { Origin: origin, Cookie: cookie, 'X-Campus-Account': 'luz' },
    }), env, store)
    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ error: 'account_changed' })
  }
  expect(store.set).not.toHaveBeenCalled()
})

it('mantiene progreso por estudiante, fechas de realización, historial y resumen', async () => {
  const cookie = await session()
  const other = await session(token2)
  const mark = async (path, method = 'POST') => (await send(path, { method, cookie })).json()
  const first = await mark(complete)
  expect(first).toMatchObject({ assignment_id: 'a', completed: true, subject: 'Música' })
  vi.setSystemTime(new Date('2026-04-01T04:00:00Z'))
  expect(await mark(complete)).toEqual(first)
  const second = await mark(complete.replace('/a/', '/b/'))
  const get = async (path, key = cookie) => (await send('/api/account/' + path, { cookie: key })).json()
  expect(await get('assignments/progress?ids=a')).toEqual([first])
  expect(await get('assignments/progress?ids=a,b', other)).toEqual([])
  expect(await get('summary')).toEqual({ completed_total: 2, completed_on_time: 1, completed_late: 1 })
  expect(await get('assignments/completed?page=1&limit=1')).toMatchObject({
    items: [second], pagination: { page: 1, pages: 2 },
  })
  expect(await mark(complete, 'DELETE')).toEqual({ assignment_id: 'a', completed: false })
  expect((await get('summary')).completed_total).toBe(1)
})
