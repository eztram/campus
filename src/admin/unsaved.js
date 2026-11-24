import { useEffect, useId } from 'react'

const dirtyForms = new Set()

export function hasUnsavedChanges() {
  return dirtyForms.size > 0
}

/** Returns true when it is safe to leave: nothing dirty, or the user accepted discarding. */
export function confirmDiscard(ask = (message) => window.confirm(message)) {
  if (!hasUnsavedChanges()) return true
  if (!ask('¿Descartar los cambios?')) return false
  dirtyForms.clear()
  return true
}

/**
 * Registers a form as dirty while `dirty` is true: warns before closing the tab
 * and asks before following an in-app link to another page.
 */
export function useUnsavedGuard(dirty) {
  const id = useId()
  useEffect(() => {
    if (!dirty) return undefined
    dirtyForms.add(id)
    const beforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    const onClick = (event) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!link || link.target === '_blank') return
      if (link.origin !== window.location.origin || link.pathname === window.location.pathname) return
      if (!confirmDiscard()) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', beforeUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      dirtyForms.delete(id)
      window.removeEventListener('beforeunload', beforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty, id])
}
