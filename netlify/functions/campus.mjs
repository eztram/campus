import { serveApi } from '../../server/router.js'
import { tursoStore } from '../../server/storage/turso.js'

export const config = { path: ['/api/*', '/auth/*', '/media/*'] }

export default function campus(request) {
  return serveApi(request, process.env, tursoStore)
}
