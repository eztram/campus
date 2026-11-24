const DB_NAME = 'eztram-campus-external'
const STORE = 'content'

function openDatabase() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function transaction(mode, run) {
  let database
  try {
    database = await openDatabase()
    if (!database) return null
    return await new Promise((resolve, reject) => {
      const tx = database.transaction(STORE, mode)
      const request = run(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result ?? null)
      tx.onabort = () => reject(tx.error)
    })
  } catch {
    return null
  } finally {
    database?.close()
  }
}

export function readExternalCache(scope, resource) {
  return transaction('readonly', (store) => store.get([...scope, resource]))
}

export function writeExternalCache(scope, resource, data) {
  return transaction('readwrite', (store) => store.put(data, [...scope, resource]))
}

export function removeExternalCache(scope, resource) {
  return transaction('readwrite', (store) => store.delete([...scope, resource]))
}

export async function findCachedAssignment(scope, id) {
  const range = () => IDBKeyRange.bound([...scope, 'assignments?'], [...scope, 'assignments@'], false, true)
  const lists = await transaction('readonly', (store) => store.getAll(range()))
  for (const list of lists ?? []) {
    const match = list.find((item) => item.id === id)
    if (match) return match
  }
  return null
}

export function clearExternalCourse(scope) {
  return transaction('readwrite', (store) => store.delete(IDBKeyRange.bound(scope, [...scope, []], false, true)))
}
