import { login, logout, readConfig, sessionUser } from './auth.js'
import { academic, context, tasks } from './academic.js'

function error(status, code) {
  return Response.json({ ok: false, error: code }, { status })
}

function completion(task, completedAt) {
  return {
    assignment_id: task.id, title: task.title, subject: task.subject?.name,
    completed: true, completed_at: completedAt,
    seconds_before_due: Math.floor((Date.parse(task.due_at) - Date.parse(completedAt)) / 1000),
  }
}

async function progress(store, user, { pathname, searchParams }) {
  const rows = await store.get(user.id)
  const items = rows.filter(row => tasks.has(row.assignment_id))
    .map(row => completion(tasks.get(row.assignment_id), row.completed_at))
    .sort((a, b) => Date.parse(b.completed_at) - Date.parse(a.completed_at))
  if (pathname === '/api/account/assignments/progress') {
    const ids = new Set((searchParams.get('ids') ?? '').split(','))
    return Response.json(items.filter(item => ids.has(item.assignment_id)))
  }
  if (pathname === '/api/account/summary') {
    const late = items.filter(item => item.seconds_before_due < 0).length
    return Response.json({
      completed_total: items.length, completed_on_time: items.length - late, completed_late: late,
    })
  }
  const page = Number(searchParams.get('page') ?? 1)
  const limit = Number(searchParams.get('limit') ?? 25)
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    return error(400, 'invalid_pagination')
  }
  return Response.json({
    items: items.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total: items.length, pages: Math.ceil(items.length / limit) },
  })
}

async function route(request, config, store) {
  const url = new URL(request.url)
  const { pathname } = url
  const { method, headers } = request
  if (url.origin !== config.origin || ((method !== 'GET' || headers.has('Origin')) &&
    headers.get('Origin') !== config.origin)) return error(403, 'invalid_origin')

  if (pathname === '/auth/login') return login(request, url, config)
  if (pathname === '/auth/logout' && method === 'POST') return logout(config)
  const user = await sessionUser(request, config)
  if (!user) return error(401, 'unauthenticated')

  const match = pathname.match(/^\/api\/account\/assignments\/([^/]+)\/complete$/)
  if (match && (method === 'POST' || method === 'DELETE')) {
    const expected = headers.get('X-Campus-Account')
    if (expected !== null && expected !== encodeURIComponent(user.id)) return error(409, 'account_changed')
    const task = tasks.get(match[1])
    if (!task) return error(404, 'unknown_assignment')
    if (method === 'DELETE') {
      await store.set(user.id, task.id, null)
      return Response.json({ assignment_id: task.id, completed: false })
    }
    const previous = (await store.get(user.id)).find(row => row.assignment_id === task.id)
    if (previous) return Response.json(completion(task, previous.completed_at))
    const now = new Date().toISOString()
    await store.set(user.id, task.id, now)
    return Response.json(completion(task, now))
  }
  if (method !== 'GET') return error(405, 'method_not_allowed')

  switch (pathname) {
    case '/api/account/me': {
      const { id, name, email, list_number } = user
      return Response.json({ user: { id, name, email, list_number } })
    }
    case '/api/account/context': return Response.json(context(user))
    case '/api/account/summary':
    case '/api/account/assignments/progress':
    case '/api/account/assignments/completed': return progress(store, user, url)
    case '/api/gallery': return Response.json({ items: [], hasMore: false, cursor: null })
    default: return academic(url, config.users) ?? error(404, 'not_found')
  }
}

// Cada adaptador proporciona las variables de servidor y un almacén persistente para un solo curso.
export async function handle(request, env, store) {
  let response
  let config
  try {
    config = readConfig(env)
    response = await route(request, config, store)
  } catch {
    response = error(503, config ? 'service_unavailable' : 'invalid_configuration')
  }
  response.headers.set('Cache-Control', 'private, no-store')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'same-origin')
  return response
}
