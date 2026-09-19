import { useEffect, useState } from 'react'
import LoginButton from './LoginButton.jsx'
import { useAccount } from './AccountContext.jsx'

const ERROR_KEYS = ['auth', 'error', 'reason', 'code']

export function accessDeniedFromSearch(search) {
  const parameters = new URLSearchParams(search)
  return ERROR_KEYS.some((key) => {
    const value = parameters.get(key)?.toLowerCase() ?? ''
    return ['error', 'denied', 'forbidden', 'unauthor', 'not_allowed', 'not_authorized', 'roster'].some((token) => value.includes(token))
  })
}

function clearAuthErrors() {
  const url = new URL(window.location.href)
  ERROR_KEYS.forEach((key) => url.searchParams.delete(key))
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
}

export function LoadingScreen() {
  useEffect(() => { document.title = 'eztram Campus' }, [])
  return <main className="auth-screen"><h1>eztram Campus</h1><p>Cargando...</p></main>
}

export function LoginScreen() {
  const [denied] = useState(() => accessDeniedFromSearch(window.location.search))
  useEffect(() => {
    document.title = 'eztram Campus'
    if (ERROR_KEYS.some((key) => new URLSearchParams(window.location.search).has(key))) clearAuthErrors()
  }, [denied])

  return (
    <main className="auth-screen">
      <h1>eztram Campus</h1>
      <p className="auth-course">Taller de Electrónica<br />ITESA 5to A</p>
      {denied && <p className="auth-denied" role="alert">Esta cuenta no tiene acceso a eztram Campus.</p>}
      <LoginButton>{denied ? 'Intentar con otra cuenta' : 'Continuar con Google'}</LoginButton>
      <p className="auth-note">Solo pueden acceder estudiantes autorizados del curso.</p>
    </main>
  )
}

export default function PrivateApp({ children }) {
  const account = useAccount()
  if (account.status === 'loading') return <LoadingScreen />
  if (account.status !== 'authenticated') return <LoginScreen />
  return children
}
