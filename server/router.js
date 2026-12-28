import { handle } from './core/index.js'

export function isDynamic(pathname) {
  return /^\/(api|auth|media)(\/|$)/.test(pathname)
}

export async function serveApi(request, env, createStore) {
  try {
    return await handle(request, env, createStore(env))
  } catch {
    return Response.json({ error: 'invalid_configuration' }, {
      status: 503, headers: { 'Cache-Control': 'private, no-store' },
    })
  }
}
