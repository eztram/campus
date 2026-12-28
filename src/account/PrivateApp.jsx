import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import LoginButton from './LoginButton.jsx'
import { useAccount } from './AccountContext.jsx'
import { SELF_HOSTED } from '../config.js'

const ERROR_KEYS = ['auth', 'auth_error', 'error', 'reason', 'code']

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
      {denied && <p className="auth-denied" role="alert">Esta cuenta no tiene acceso a eztram Campus.</p>}
      <LoginButton>{denied ? 'Intentar con otra cuenta' : null}</LoginButton>
      {SELF_HOSTED ? (
        <p className="auth-legal-note">Si no tienes un código personal, solicítalo a quien administra tu curso.</p>
      ) : <p className="auth-legal-note">
        Al continuar, aceptas los <Link to="/legal/terminos">Términos de Servicio de eztram Campus</Link> y reconoces la{' '}
        <Link to="/legal/privacidad">Política de Privacidad</Link> y la <Link to="/legal/cookies">Política de Cookies</Link>.
      </p>}
    </main>
  )
}

export default function PrivateApp({ children }) {
  const account = useAccount()
  if (account.status === 'loading') return <LoadingScreen />
  if (account.status !== 'authenticated') return <LoginScreen />
  return children
}
