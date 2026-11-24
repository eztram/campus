import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Loads admin data for the current dependencies. `reload({ quiet: true })`
 * refreshes in place without flashing the loading state.
 */
export function useAdminRequest(load, dependencies = [], { enabled = true } = {}) {
  const [state, setState] = useState({ status: enabled ? 'loading' : 'idle', data: null, error: null })
  const loadRef = useRef(load)
  loadRef.current = load
  const controllerRef = useRef(null)

  const reload = useCallback(async ({ quiet = false } = {}) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    if (!quiet) setState((current) => ({ ...current, status: 'loading', error: null }))
    try {
      const data = await loadRef.current(controller.signal)
      if (!controller.signal.aborted) setState({ status: 'success', data, error: null })
      return data
    } catch (error) {
      if (error?.name !== 'AbortError' && !controller.signal.aborted) {
        setState((current) => (quiet && current.status === 'success'
          ? current
          : { status: 'error', data: null, error }))
      }
      return null
    }
  }, [])

  useEffect(() => {
    if (!enabled) {
      setState({ status: 'idle', data: null, error: null })
      return undefined
    }
    reload()
    return () => controllerRef.current?.abort()
    // The caller supplies the values that should trigger a new request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...dependencies])

  const setData = useCallback((next) => {
    setState((current) => ({
      ...current,
      status: 'success',
      data: typeof next === 'function' ? next(current.data) : next,
    }))
  }, [])

  return { ...state, reload, setData }
}
