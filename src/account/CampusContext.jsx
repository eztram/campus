import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getAccountContext } from './api.js'
import { academicApi } from '../api.js'
import { useAccount } from './AccountContext.jsx'
import { accountKey, buildCampusValue, normalizeCampusContext } from './campusContext.js'
import { readStoredValue, removeStoredValue, storeValue } from '../offline.js'
import { confirmDiscard } from '../admin/unsaved.js'

const CampusContext = createContext(null)
const LOADING_VALUE = buildCampusValue(null, null, { status: 'loading' })

export function CampusProvider({ children }) {
  const account = useAccount()
  const user = accountKey(account)
  const contextKey = `account-context:${user}`
  const activeKey = `active-course:${user}`

  const [state, setState] = useState(() => {
    const cached = readStoredValue(contextKey)
    return cached ? { status: 'ready', context: cached.data, cached: true } : { status: 'loading', context: null }
  })
  const [preferredCourseId, setPreferredCourseId] = useState(() => readStoredValue(activeKey)?.data ?? null)

  const refresh = useCallback(async (signal) => {
    if (account.status !== 'authenticated') return
    try {
      const context = normalizeCampusContext(await getAccountContext(signal))
      storeValue(contextKey, context)
      setState({ status: 'ready', context, cached: false })
    } catch (error) {
      if (error?.name === 'AbortError') return
      const cached = readStoredValue(contextKey)
      setState(cached ? { status: 'ready', context: cached.data, cached: true } : { status: 'error', context: null })
    }
  }, [account.status, contextKey])

  useEffect(() => {
    const controller = new AbortController()
    refresh(controller.signal)
    const onOnline = () => refresh()
    window.addEventListener('online', onOnline)
    return () => {
      controller.abort()
      window.removeEventListener('online', onOnline)
    }
  }, [refresh])

  const setActiveCourse = useCallback((courseId) => {
    if (!confirmDiscard()) return false
    storeValue(activeKey, courseId)
    setPreferredCourseId(courseId)
    refresh()
    return true
  }, [activeKey, refresh])

  // Forget a stored course that the fresh context no longer contains.
  useEffect(() => {
    if (state.status !== 'ready' || state.cached || !preferredCourseId) return
    if (!state.context?.memberships.some((item) => item.courseId === preferredCourseId)) {
      removeStoredValue(activeKey)
      setPreferredCourseId(null)
    }
  }, [state, preferredCourseId, activeKey])

  const value = useMemo(() => buildCampusValue(state.context, preferredCourseId, {
    status: state.status,
    cached: Boolean(state.cached),
    setActiveCourse,
    refresh,
  }), [state, preferredCourseId, setActiveCourse, refresh])

  return <CampusContext.Provider value={value}>{children}</CampusContext.Provider>
}

export function useCampus() {
  return useContext(CampusContext) ?? LOADING_VALUE
}

export function useActiveCourseId() {
  return useCampus().active?.courseId ?? null
}

export function useCapabilities() {
  return useCampus().capabilities
}

/** Academic reads bound to the active course. */
export function useAcademicApi() {
  const courseId = useActiveCourseId()
  return useMemo(() => academicApi(courseId), [courseId])
}

/** Namespaces offline caches by account and course so courses never mix. */
export function useCourseCacheKey() {
  const account = useAccount()
  const { active } = useCampus()
  return `${accountKey(account)}:${active?.courseId ?? 'default'}`
}
