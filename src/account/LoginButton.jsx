import { loginHref } from './api.js'

export default function LoginButton({ children = 'Iniciar sesión con Google', className = '', returnTo }) {
  const locationObject = typeof window === 'undefined' ? { pathname: '/', search: '' } : window.location

  return (
    <a className={`simple-button google-login-button ${className}`.trim()} href={loginHref(locationObject, returnTo)}>
      <img src="/icons/google-g.svg" alt="" aria-hidden="true" />
      <span>{children}</span>
    </a>
  )
}
