import { useEffect, useState } from 'react'
import { useAccount } from '../account/AccountContext.jsx'
import { useCampus } from '../account/CampusContext.jsx'
import { schoolTimeInstant } from '../academic/dates.js'
import { useOnlineStatus } from '../hooks.js'
import { externalResource, loadExternal } from './api.js'
import { mergeCalendar } from './content.js'

const IDLE = { status: 'idle', data: null, cached: false }
const LOADING = { status: 'loading', data: null, cached: false }

export function useExternal(kind, { id, subjectId, from, to, enabled = true } = {}) {
  const { user } = useAccount()
  const { active, capabilities } = useCampus()
  const courseId = active?.courseId
  const userId = user?.id ?? user?.sub ?? user?.email ?? null
  const online = useOnlineStatus()
  const allowed = enabled && Boolean(courseId) && capabilities.featureEnabled('external_integrations')
  const resource = externalResource(kind, { id, subjectId, from, to })
  const key = JSON.stringify([userId, courseId, resource])
  const [request, setRequest] = useState(null)

  useEffect(() => {
    if (!allowed) return
    const controller = new AbortController()
    loadExternal([userId, courseId], resource, { online, signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setRequest({ key, ...result, status: 'success' })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setRequest({ key, ...IDLE, status: 'error', error })
      })
    return () => controller.abort()
  }, [allowed, userId, courseId, resource, key, online])

  if (!allowed) return IDLE
  return request?.key === key ? request : LOADING
}

export function useCalendarContent(native, { from, to }) {
  const range = {
    from: schoolTimeInstant(from, '00:00')?.toISOString(),
    to: schoolTimeInstant(to, '23:59:59')?.toISOString().replace('.000Z', '.999Z'),
  }
  const assignments = useExternal('assignments', range)
  const events = useExternal('events', range)
  return {
    activities: mergeCalendar(native, assignments.data ?? [], events.data ?? []),
    loading: assignments.status === 'loading' || events.status === 'loading',
    error: [assignments, events].some((request) => request.status === 'error' && request.error?.code !== 'feature_disabled'),
  }
}
