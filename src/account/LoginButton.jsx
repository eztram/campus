import { loginHref } from './api.js'
import { SELF_HOSTED } from '../config.js'

export default function LoginButton({ children, className = '', returnTo }) {
  const locationObject = typeof window === 'undefined' ? { pathname: '/', search: '' } : window.location

  return (
    <a className={`simple-button ${SELF_HOSTED ? '' : 'google-login-button'} ${className}`.trim()} href={loginHref(locationObject, returnTo)}>
      {!SELF_HOSTED && <img src="/icons/google-g.svg" alt="" aria-hidden="true" />}
      <span>{children ?? (SELF_HOSTED ? 'Entrar con mi código' : 'Continuar con Google')}</span>
    </a>
  )
}
