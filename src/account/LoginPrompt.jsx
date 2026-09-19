import { useState } from 'react'
import LoginButton from './LoginButton.jsx'
import { X } from 'lucide-react'

const DISMISSED_KEY = 'campus.account.prompt.dismissed'

function wasDismissed() {
  try {
    return sessionStorage.getItem(DISMISSED_KEY) === 'true'
  } catch {
    return false
  }
}

export default function LoginPrompt() {
  const [dismissed, setDismissed] = useState(wasDismissed)
  if (dismissed) return null

  function dismiss() {
    try {
      sessionStorage.setItem(DISMISSED_KEY, 'true')
    } catch {
      // The in-memory state still prevents repetition on this page.
    }
    setDismissed(true)
  }

  return (
    <aside className="account-prompt">
      <button type="button" className="account-prompt-close" onClick={dismiss} aria-label="Cerrar aviso"><X aria-hidden="true" /></button>
      <p>Inicia sesión con Google para tachar tareas, guardar tu progreso y consultar tu historial.</p>
      <p className="account-prompt-note">Campus funciona sin cuenta. Iniciar sesión no es obligatorio.</p>
      <LoginButton />
    </aside>
  )
}
