import { serveApi } from '../server/router.js'
import { tursoStore } from '../server/storage/turso.js'

export default {
  fetch(request) {
    // Un proxy puede entregar la URL original o la de destino de la reescritura.
    const url = new URL(request.url)
    const route = url.searchParams.get('campusPath')
    if (url.pathname === '/api/campus' && /^\/(api|auth|media)\//.test(route)) {
      url.pathname = route
      url.searchParams.delete('campusPath')
      request = new Request(url, request)
    }
    return serveApi(request, process.env, tursoStore)
  },
}
