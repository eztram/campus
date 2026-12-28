const encoder = new TextEncoder()
const lifetime = 7 * 24 * 60 * 60
const userId = /^[a-zA-Z0-9_-]{1,80}$/
const digest = /^[a-f0-9]{64}$/

function hex(buffer) {
  return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('')
}

export function readConfig(env) {
  const { CAMPUS_ORIGIN: origin, CAMPUS_SESSION_SECRET: secret } = env
  const url = new URL(origin)
  const secure = url.protocol === 'https:'
  const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.origin !== origin || !(secure || local) || typeof secret !== 'string' || secret.trim().length < 32) {
    throw new Error('Invalid Campus configuration')
  }

  const users = JSON.parse(env.CAMPUS_USERS)
  if (!Array.isArray(users) || !users.length || users.some(user =>
    typeof user.id !== 'string' || !userId.test(user.id) ||
    typeof user.name !== 'string' || !user.name.trim() ||
    typeof user.tokenHash !== 'string' || !digest.test(user.tokenHash) ||
    (user.email != null && typeof user.email !== 'string') ||
    (user.list_number != null && (!Number.isSafeInteger(user.list_number) || user.list_number < 1))
  ) || new Set(users.map(user => user.id)).size !== users.length ||
    new Set(users.map(user => user.tokenHash)).size !== users.length) {
    throw new Error('Invalid Campus roster')
  }

  return { origin, users, secret, secure, cookieName: secure ? '__Host-campus' : 'campus-local' }
}

function cookie(config, value, maxAge) {
  return `${config.cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${config.secure ? '; Secure' : ''}`
}

export function logout(config) {
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie(config, '', 0) } })
}

// La firma también depende de la clave personal. Rotarla invalida las sesiones anteriores.
async function signedFields(config, user, expires) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(config.secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
  const bytes = encoder.encode(JSON.stringify([config.origin, user.id, expires, user.tokenHash]))
  return { key, bytes }
}

export async function sessionUser(request, config) {
  const field = (request.headers.get('cookie') || '').split(';')
    .map(value => value.trim()).find(value => value.startsWith(config.cookieName + '='))
  if (!field) return null
  const parts = field.slice(config.cookieName.length + 1).split('.')
  const [id, expires, signature] = parts
  if (parts.length !== 3 || !digest.test(signature) || !/^\d{10}$/.test(expires) ||
    Number(expires) <= Date.now() / 1000) return null
  const user = config.users.find(item => item.id === id)
  if (!user) return null
  const { key, bytes } = await signedFields(config, user, expires)
  const mac = Uint8Array.from(signature.match(/../g), pair => parseInt(pair, 16))
  return await crypto.subtle.verify('HMAC', key, mac, bytes) ? user : null
}

function destination(value) {
  // Admitir rutas de la aplicación, nunca una URL externa ni un segundo formulario de acceso.
  if (!/^\/(?:inicio|horario|calendario|cuenta|asignaciones|tareas|estudiantes|materias)(?:\/[a-zA-Z0-9_-]+)*(?:\?[^#\\\s]*)?$/.test(value)
    || value.length > 1024) return '/inicio'
  const url = new URL(value, 'https://campus.invalid')
  return url.pathname + url.search
}

function loginPage(path, invalid = false) {
  const target = path.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return new Response(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Acceso al curso — eztram Campus</title>
  <style>
    :root { color-scheme: light dark; font: 100%/1.5 Arial, sans-serif; }
    * { box-sizing: border-box; }
    body { min-height: 100vh; min-height: 100svh; margin: 0; display: grid; place-items: center; padding: 24px; }
    main { max-width: 26rem; width: 100%; }
    a { color: inherit; text-underline-offset: .2em; }
    h1 { margin: 2.5rem 0 .8rem; font-size: clamp(2rem,7vw,2.8rem); line-height: 1.05; letter-spacing: -.04em; }
    p { margin: .8rem 0 2rem; }
    label, button { font-weight: bold; }
    input, button { font-size: 1rem; padding: .9rem; width: 100%; border: 2px solid CanvasText; border-radius: 0; }
    input { margin: .5rem 0 1rem; background: Canvas; color: CanvasText; }
    button { cursor: pointer; background: CanvasText; color: Canvas; }
    :focus-visible { outline: 3px solid Highlight; outline-offset: 3px; }
    [role=alert] { border-left: 3px solid; margin: 0 0 1rem; padding-left: 1rem; }
  </style>
</head>
<body>
  <main>
    <a href="/">eztram <strong>Campus</strong></a>
    <h1>Entra a tu curso</h1>
    <p>Usa la clave personal que te entregó tu centro. Si la perdiste, pide una nueva a quien administra el curso.</p>
    <form action="/auth/login" method="post">
      <input type="hidden" name="returnTo" value="${target}">
      <label for="token">Clave personal</label>
      <input id="token" name="token" type="password" maxlength="128" autocomplete="current-password" required>
      ${invalid ? '<p role="alert">La clave no es válida. Comprueba que la copiaste completa.</p>' : ''}
      <button type="submit">Entrar</button>
    </form>
  </main>
</body>
</html>`, {
    status: invalid ? 401 : 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    },
  })
}

async function readForm(request) {
  if (!request.body || !/^application\/x-www-form-urlencoded(?:;|$)/i.test(request.headers.get('content-type'))) return null
  const reader = request.body.getReader()
  const buffer = new Uint8Array(4096)
  let offset = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return new URLSearchParams(new TextDecoder().decode(buffer.subarray(0, offset)))
    if (value.length > buffer.length - offset) {
      await reader.cancel()
      return null
    }
    buffer.set(value, offset)
    offset += value.length
  }
}

export async function login(request, url, config) {
  if (request.method === 'GET') return loginPage(destination(url.searchParams.get('returnTo')))
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'GET, POST' } })
  const form = await readForm(request)
  if (!form) return new Response(null, { status: 400 })
  const target = destination(form.get('returnTo'))
  const token = form.get('token')?.trim() ?? ''
  if (!/^[a-zA-Z0-9_-]{32,128}$/.test(token)) return loginPage(target, true)
  const tokenHash = hex(await crypto.subtle.digest('SHA-256', encoder.encode(token)))
  const user = config.users.find(item => item.tokenHash === tokenHash)
  if (!user) return loginPage(target, true)

  const expires = String(Math.floor(Date.now() / 1000) + lifetime)
  const { key, bytes } = await signedFields(config, user, expires)
  const signature = hex(await crypto.subtle.sign('HMAC', key, bytes))
  const value = `${user.id}.${expires}.${signature}`
  return new Response(null, {
    status: 303,
    headers: { Location: target, 'Set-Cookie': cookie(config, value, lifetime) },
  })
}
