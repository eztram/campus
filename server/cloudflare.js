import { d1Store } from './storage/d1.js'
import { isDynamic, serveApi } from './router.js'

export default {
  fetch(request, env) {
    if (!isDynamic(new URL(request.url).pathname)) return env.ASSETS.fetch(request)
    return serveApi(request, env, () => d1Store(env.DB))
  },
}
