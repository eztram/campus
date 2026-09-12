import { useCallback, useEffect, useState } from 'react'
import { completeAssignment, getAssignmentProgress, uncompleteAssignment } from './api.js'
import { progressByAssignment } from './progress.js'
import { useAccount } from './AccountContext.jsx'

export function useAssignmentProgress(ids) {
  const { status: accountStatus, expireSession } = useAccount()
  const authenticated = accountStatus === 'authenticated'
  const idKey = [...new Set(ids.filter(Boolean))].join(',')
  const [progress, setProgress] = useState(() => new Map())
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(() => new Set())
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!authenticated || !idKey) {
      setProgress(new Map())
      setLoading(false)
      return
    }
    const controller = new AbortController()
    let active = true
    setLoading(true)
    getAssignmentProgress(idKey.split(','), controller.signal)
      .then((records) => { if (active) setProgress(progressByAssignment(records)) })
      .catch((error) => {
        if (!active || error.name === 'AbortError') return
        if (error.status === 401) expireSession()
        setMessage(error.status === 401
          ? 'Tu sesión terminó. Inicia sesión de nuevo para guardar tu progreso.'
          : 'No se pudo cargar tu progreso personal.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => {
      active = false
      controller.abort()
    }
  }, [authenticated, idKey, expireSession])

  const toggle = useCallback(async (id) => {
    if (!authenticated || saving.has(id)) return
    const previous = progress.get(id) ?? null
    const completing = previous?.completed !== true
    const optimistic = completing
      ? { assignment_id: id, completed: true, optimistic: true }
      : { assignment_id: id, completed: false, optimistic: true }

    setMessage('')
    setProgress((current) => new Map(current).set(id, optimistic))
    setSaving((current) => new Set(current).add(id))
    try {
      const result = completing ? await completeAssignment(id) : await uncompleteAssignment(id)
      setProgress((current) => new Map(current).set(id, result))
    } catch (error) {
      setProgress((current) => {
        const next = new Map(current)
        if (previous) next.set(id, previous)
        else next.delete(id)
        return next
      })
      if (error.status === 401) expireSession()
      setMessage(error.status === 401
        ? 'Tu sesión terminó. Inicia sesión de nuevo para guardar tu progreso.'
        : 'No se pudo guardar el cambio. Intenta nuevamente.')
    } finally {
      setSaving((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
    }
  }, [authenticated, saving, progress, expireSession])

  return { authenticated, progress, loading, saving, message, toggle }
}
