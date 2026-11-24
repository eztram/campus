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

/** Registers a form as dirty while `dirty` is true and warns before closing the tab. */
export function useUnsavedGuard(dirty) {
  const id = useId()
  useEffect(() => {
    if (!dirty) return undefined
    dirtyForms.add(id)
    const beforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => {
      dirtyForms.delete(id)
      window.removeEventListener('beforeunload', beforeUnload)
    }
  }, [dirty, id])
}
