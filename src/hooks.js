import { useEffect, useState } from 'react'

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
