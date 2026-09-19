import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getCurrentAccount, logoutAccount } from './api.js'

const AccountContext = createContext(null)

export function AccountProvider({ children }) {
  const [account, setAccount] = useState({ status: 'loading', user: null })

  const refresh = useCallback(async (signal) => {
    try {
      const result = await getCurrentAccount(signal)
      const user = result?.user ?? (result?.authenticated === undefined ? result : null)
      setAccount(user ? { status: 'authenticated', user } : { status: 'guest', user: null })
    } catch (error) {
      if (error.name === 'AbortError') return
      setAccount({ status: 'guest', user: null })
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    refresh(controller.signal)
    return () => controller.abort()
  }, [refresh])

  useEffect(() => {
    const handleExpiredSession = () => setAccount({ status: 'guest', user: null })
    window.addEventListener('campus:session-expired', handleExpiredSession)
    return () => window.removeEventListener('campus:session-expired', handleExpiredSession)
  }, [])

  const expireSession = useCallback(() => {
    setAccount({ status: 'guest', user: null })
  }, [])

  const logout = useCallback(async () => {
    setAccount({ status: 'guest', user: null })
    try {
      await logoutAccount()
    } catch {
      // Local account state is cleared even if the remote session already expired.
    }
  }, [])

  const value = useMemo(() => ({ ...account, refresh, expireSession, logout }), [account, refresh, expireSession, logout])
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}

export function useAccount() {
  const value = useContext(AccountContext)
  if (!value) throw new Error('useAccount must be used inside AccountProvider')
  return value
}
