import { completeAssignment, getCurrentAccount, uncompleteAssignment } from './api.js'

// The progress API identifies tasks globally, including when a student switches courses.
// Persist one desired value per task. Never store the account response or the task text.
export function progressOwner(account) {
  const user = account?.user ?? account
  const id = user?.id ?? user?.sub
  return typeof id === 'string' || Number.isSafeInteger(id) ? String(id) : ''
}

export function createProgressQueue(owner, onChange, expire, env = window) {
  const prefix = 'eztram-campus:pending-progress:' + encodeURIComponent(owner) + ':'
  const keys = id => prefix + encodeURIComponent(id)
  const pending = new Map()
  const memory = new Set()
  let active = false
  let blocked = false
  let controller = null
  let delay
  let failures = 0
  let warning = ''
  function publish(result) {
    onChange({ pending: new Map(pending), volatile: memory.size > 0, warning, result })
  }
  function syncStorage() {
    try {
      const storage = env.localStorage
      const loaded = new Map()
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i)
        if (!key?.startsWith(prefix)) continue
        try {
          const item = JSON.parse(storage.getItem(key))
          if (typeof item?.id !== 'string' || !item.id || keys(item.id) !== key ||
              typeof item.completed !== 'boolean' || typeof item.revision !== 'string') continue
          loaded.set(item.id, item)
        } catch { /* Ignore malformed entries. */ }
      }
      for (const id of pending.keys()) if (!memory.has(id) && !loaded.has(id)) pending.delete(id)
      for (const [id,item] of loaded) if (!memory.has(id)) pending.set(id,item)
    } catch { /* Keep this tab's changes in memory when storage is restricted. */ }
  }
  function forget(item) {
    if (pending.get(item.id)?.revision !== item.revision) return false
    if (!memory.has(item.id)) {
      try {
        const stored = JSON.parse(env.localStorage.getItem(keys(item.id)))
        if (stored && stored.revision !== item.revision) { syncStorage(); return false }
        env.localStorage.removeItem(keys(item.id))
      } catch { return false }
    }
    pending.delete(item.id)
    memory.delete(item.id)
    return true
  }
  function schedule(ms = 0) {
    clearTimeout(delay)
    if (active && !blocked && pending.size && !controller && env.navigator.onLine !== false)
      delay = setTimeout(flush, ms)
  }
  async function flush() {
    if (!active || blocked || controller || env.navigator.onLine === false) return
    syncStorage()
    const item = pending.values().next().value
    if (!item) { publish(); return }
    const request = controller = new AbortController()
    const timeout = setTimeout(() => request.abort(), 15000)
    let retry = 0
    try {
      // Cookies can change in another tab while the device is offline.
      const current = await getCurrentAccount(request.signal)
      if (!active || controller !== request || request.signal.aborted) return
      if (progressOwner(current) !== owner) {
        blocked = true
        expire()
        return
      }
      syncStorage()
      if (pending.get(item.id)?.revision !== item.revision) { publish(); return }
      const save = item.completed ? completeAssignment : uncompleteAssignment
      const result = await save(item.id, request.signal, owner)
      if (!active || controller !== request) return
      if (result?.completed !== item.completed || result.assignment_id !== item.id) throw Error('Unconfirmed change')
      failures = 0
      if (forget(item)) publish(result)
      else { publish(); retry = 5000 }
    } catch (error) {
      if (!active || controller !== request) return
      if (error.status === 401 || error.code === 'account_changed') {
        blocked = true
        expire()
        return
      }
      if (error.status >= 400 && error.status < 500 && ![408, 429].includes(error.status)) {
        if (forget(item)) warning = 'Una tarea ya no admite cambios. Revisa tus asignaciones.'
        else retry = 5000
        publish()
      } else {
        retry = Math.min(60000, 3000 * 2 ** Math.min(5, failures++))
        if (error.status === 429) retry = 60000
      }
    } finally {
      clearTimeout(timeout)
      if (controller === request) { controller = null; schedule(retry) }
    }
  }
  function resume(event) {
    if (event?.type === 'storage' && !event.key?.startsWith(prefix)) return
    syncStorage()
    publish()
    schedule()
  }
  function start() {
    if (!owner) return
    active = true
    env.addEventListener('online', resume)
    env.addEventListener('storage', resume)
    env.addEventListener('pageshow', resume)
    resume()
    return () => {
      active = false
      env.removeEventListener('online', resume)
      env.removeEventListener('storage', resume)
      env.removeEventListener('pageshow', resume)
      clearTimeout(delay)
      controller?.abort()
      controller = null
    }
  }
  function enqueue(id, completed) {
    if (!owner || !active || blocked || !id) return
    const item = { id: String(id), completed, revision: crypto.randomUUID?.() ?? Date.now() + '-' + Math.random() }
    pending.set(item.id, item)
    try {
      env.localStorage.setItem(keys(item.id), JSON.stringify(item))
      memory.delete(item.id)
    } catch { memory.add(item.id) }
    warning = ''
    publish()
    schedule(150)
  }
  return { start, enqueue, flush }
}
