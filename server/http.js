import { createServer } from 'node:http'
import { createReadStream, readdirSync } from 'node:fs'
import { extname, join, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { handle } from './core/index.js'
import { readConfig } from './core/auth.js'
import { isDynamic } from './router.js'

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
}

export function campusServer(env, store, root = 'dist') {
  const { origin } = readConfig(env)
  const { host } = new URL(origin)
  const files = new Set(readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && types[extname(entry.name)])
    .map(entry => join(entry.parentPath, entry.name).slice(root.length).split(sep).join('/')))
  if (!files.has('/index.html') || files.has('/_worker.js')) throw new Error('Ejecuta npm run build:self antes de arrancar.')

  return createServer(async (req, res) => {
    try {
      res.setHeader('X-Content-Type-Options', 'nosniff')
      if (!req.url.startsWith('/')) return res.writeHead(400).end()
      const url = new URL(origin + req.url)
      const path = url.pathname
      if (isDynamic(path)) {
        if (req.headers.host !== host) return res.writeHead(403).end()
        const request = new Request(url, {
          method: req.method, headers: req.headers, duplex: 'half',
          body: ['GET', 'HEAD'].includes(req.method) ? undefined : req,
        })
        const response = await handle(request, env, store)
        res.writeHead(response.status, Object.fromEntries(response.headers))
        return res.end(Buffer.from(await response.arrayBuffer()))
      }
      if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end()
      if (path === '/healthz') return res.writeHead(200).end('ok')
      if (!files.has(path) && (extname(path) || path.includes('/.'))) return res.writeHead(404).end()
      const file = files.has(path) ? path : '/index.html'
      res.writeHead(200, {
        'Content-Type': types[extname(file)],
        'Cache-Control': file.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      })
      if (req.method === 'HEAD') return res.end()
      await pipeline(createReadStream(join(root, file)), res)
    } catch {
      if (!res.headersSent) res.writeHead(500)
      res.end()
    }
  })
}
