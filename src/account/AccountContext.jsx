import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getCurrentAccount, logoutAccount } from './api.js'

const AccountContext = createContext(null)

export function normalizeAccountResponse(result) {
  const sourceUser = result?.user ?? (result?.authenticated === undefined ? result : null)
  if (!sourceUser) return null
  const student = result?.student ?? sourceUser.student ?? null
  return {
    user: student ? { ...sourceUser, student } : sourceUser,
    student,
  }
}

export function AccountProvider({ children }) {
  const [account, setAccount] = useState({ status: 'loading', user: null })

  const refresh = useCallback(async (signal) => {
    try {
      const result = await getCurrentAccount(signal)
      const identity = normalizeAccountResponse(result)
      setAccount(identity ? { status: 'authenticated', ...identity } : { status: 'guest', user: null, student: null })
    } catch (error) {
      if (error.name === 'AbortError') return
      setAccount({ status: 'guest', user: null, student: null })
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    refresh(controller.signal)
    return () => controller.abort()
  }, [refresh])

  useEffect(() => {
    const handleExpiredSession = () => setAccount({ status: 'guest', user: null, student: null })
    window.addEventListener('campus:session-expired', handleExpiredSession)
    return () => window.removeEventListener('campus:session-expired', handleExpiredSession)
  }, [])

  const expireSession = useCallback(() => {
    setAccount({ status: 'guest', user: null, student: null })
  }, [])

  const logout = useCallback(async () => {
    setAccount({ status: 'guest', user: null, student: null })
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
