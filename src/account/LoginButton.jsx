import { beginGoogleLogin } from './api.js'

export default function LoginButton({ children = 'Iniciar sesión con Google' }) {
  return (
    <button type="button" className="simple-button google-login-button" onClick={() => beginGoogleLogin()}>
      <img src="/icons/google-g.svg" alt="" aria-hidden="true" />
      <span>{children}</span>
    </button>
  )
}
