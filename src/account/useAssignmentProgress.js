import { useCallback, useEffect, useState } from 'react'
import { getAssignmentProgress } from './api.js'
import { progressByAssignment } from './progress.js'
import { useAccount } from './AccountContext.jsx'
import { useCourseCacheKey } from './CampusContext.jsx'
import { useProgressSync } from './ProgressSync.jsx'
import { readStoredValue, storeValue } from '../offline.js'
import { useOnlineStatus } from '../hooks.js'

function readCache(key) {
  return progressByAssignment(readStoredValue(key)?.data)
}

function saveCache(key, ids, records) {
  const known = readCache(key)
  for (const id of ids) known.delete(id)
  for (const row of records) {
    const { assignment_id, completed, completed_at, seconds_before_due, due_at_snapshot } = row
    if (completed) known.set(assignment_id, { assignment_id, completed, completed_at, seconds_before_due, due_at_snapshot })
  }
  storeValue(key, [...known.values()])
}

export function useAssignmentProgress(ids) {
  const { status, expireSession } = useAccount()
  const authenticated = status === 'authenticated'
  const online = useOnlineStatus()
  const key = 'progress:' + useCourseCacheKey()
  const { pending, confirmed, owner, message, enqueue } = useProgressSync()
  const idKey = [...new Set(ids.filter(Boolean))].join(',')
  const [snapshot, setSnapshot] = useState(() => ({ key, data: readCache(key) }))
  const [loading, setLoading] = useState(false)
  const [warning, setWarning] = useState('')

  useEffect(() => {
    // Keep the last confirmed state available across offline reloads.
    const saved = idKey.split(',').filter(id => confirmed.has(id))
    if (saved.length) saveCache(key, saved, saved.map(id => confirmed.get(id)))
  }, [key, idKey, confirmed])

  useEffect(() => {
    if (!authenticated || !idKey || !online) {
      setLoading(false)
      return
    }
    const controller = new AbortController()
    const ids = idKey.split(',')
    setWarning('')
    setLoading(true)
    getAssignmentProgress(ids, controller.signal)
      .then((records) => {
        if (controller.signal.aborted || !Array.isArray(records)) return
        saveCache(key, ids, records)
        setSnapshot({ key, data: progressByAssignment(records), confirmed })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error.status === 401) expireSession()
        setWarning('No se pudo actualizar tu progreso personal.')
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
    // Track the confirmations already included when starting this read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated, idKey, key, online, expireSession])

  const progress = new Map(snapshot.key === key ? snapshot.data : [])
  for (const [id, record] of confirmed) {
    if (snapshot.key !== key || snapshot.confirmed?.get(id) !== record) progress.set(id, record)
  }
  for (const [id, item] of pending) {
    progress.set(id, { assignment_id: id, completed: item.completed, optimistic: true })
  }
  const toggle = useCallback((id) => {
    if (authenticated && owner) enqueue(id, progress.get(id)?.completed !== true)
  }, [authenticated, owner, progress, enqueue])

  return {
    authenticated,
    progress,
    loading: loading || !owner,
    message: message || warning,
    toggle,
  }
}
