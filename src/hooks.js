import { useEffect, useState } from 'react'
import { readStoredValue, storeValue } from './offline.js'

export function useRequest(load, dependencies = []) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading', data: null, error: null })

    load(controller.signal)
      .then((data) => setState({ status: 'success', data, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setState({ status: 'error', data: null, error })
        }
      })

    return () => controller.abort()
    // The caller supplies the values that should trigger a new request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies)

  return state
}

export function useOnlineStatus() {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine)

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  return online
}

export function useCachedRequest(cacheKey, load, dependencies = []) {
  const [state, setState] = useState(() => {
    const cached = readStoredValue(cacheKey)
    return cached
      ? { status: 'success', data: cached.data, error: null, cached: true, updatedAt: cached.updatedAt }
      : { status: 'loading', data: null, error: null, cached: false, updatedAt: null }
  })

  useEffect(() => {
    const controller = new AbortController()
    const cached = readStoredValue(cacheKey)
    setState(cached
      ? { status: 'success', data: cached.data, error: null, cached: true, updatedAt: cached.updatedAt }
      : { status: 'loading', data: null, error: null, cached: false, updatedAt: null })

    load(controller.signal)
      .then((data) => {
        const stored = storeValue(cacheKey, data)
        setState({
          status: 'success',
          data,
          error: null,
          cached: false,
          updatedAt: stored?.updatedAt ?? new Date().toISOString(),
        })
      })
      .catch((error) => {
        if (error.name === 'AbortError') return
        const fallback = readStoredValue(cacheKey)
        setState(fallback
          ? { status: 'success', data: fallback.data, error, cached: true, updatedAt: fallback.updatedAt }
          : { status: 'error', data: null, error, cached: false, updatedAt: null })
      })

    return () => controller.abort()
    // The caller supplies the values that should trigger a new request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies)

  return state
}
