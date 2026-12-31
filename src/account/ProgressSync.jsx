import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useAccount } from './AccountContext.jsx'
import { useOnlineStatus } from '../hooks.js'
import { createProgressQueue, progressOwner } from './pendingProgress.js'

const ProgressSync = createContext(null)

// Keep synchronizing while navigating anywhere inside the signed-in app.
export function ProgressProvider({ children }) {
  const account = useAccount()
  const owner = progressOwner(account)
  return <Queue key={owner} owner={owner} expire={account.expireSession}>{children}</Queue>
}

function Queue({ owner, expire, children }) {
  const [state, update] = useState({ pending: new Map(), confirmed: new Map() })
  const queue = useMemo(() => createProgressQueue(owner, ({ result, ...next }) => {
    update(previous => {
      const confirmed = result
        ? new Map(previous.confirmed).set(result.assignment_id, result)
        : previous.confirmed
      return { ...next, confirmed }
    })
  }, expire), [owner, expire])
  useEffect(() => queue.start(), [queue])
  const count = state.pending.size
  const online = useOnlineStatus()
  const message = state.volatile
    ? 'Hay cambios pendientes. Mantén esta pestaña abierta porque el navegador no permite guardarlos en este dispositivo.'
    : count ? (count === 1 ? '1 cambio pendiente de sincronizar.' : count + ' cambios pendientes de sincronizar.') +
        (online ? '' : ' Se guardarán con tu cuenta al recuperar la conexión.')
      : state.warning
  return (
    <ProgressSync.Provider value={{ ...state, enqueue: queue.enqueue, message, owner }}>
      {children}
    </ProgressSync.Provider>
  )
}

export function useProgressSync() {
  return useContext(ProgressSync)
}
