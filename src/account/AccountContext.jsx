import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getCurrentAccount, logoutAccount } from './api.js'
import { readStoredValue, removeStoredValue, storeValue } from '../offline.js'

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
      if (identity) {
        storeValue('account', identity)
        setAccount({ status: 'authenticated', ...identity })
      } else {
        removeStoredValue('account')
        setAccount({ status: 'guest', user: null, student: null })
      }
    } catch (error) {
      if (error.name === 'AbortError') return
      const cached = readStoredValue('account')
      if (!error.status && cached?.data?.user) {
        setAccount({ status: 'authenticated', ...cached.data, cached: true })
      } else {
        if (error.status === 401 || error.status === 403) removeStoredValue('account')
        setAccount({ status: 'guest', user: null, student: null })
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    refresh(controller.signal)
    return () => controller.abort()
  }, [refresh])

  useEffect(() => {
    const handleExpiredSession = () => {
      removeStoredValue('account')
      setAccount({ status: 'guest', user: null, student: null })
    }
    window.addEventListener('campus:session-expired', handleExpiredSession)
    return () => window.removeEventListener('campus:session-expired', handleExpiredSession)
  }, [])

  const expireSession = useCallback(() => {
    removeStoredValue('account')
    setAccount({ status: 'guest', user: null, student: null })
  }, [])

  const logout = useCallback(async () => {
    removeStoredValue('account')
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
