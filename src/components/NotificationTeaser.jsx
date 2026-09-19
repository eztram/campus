import { Link } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { usePushStatus } from '../push-status.js'
import InstallCampus from './InstallCampus.jsx'

export default function NotificationTeaser() {
  const { status } = usePushStatus()
  if (status === 'checking' || status === 'active' || status === 'unsupported') return null

  if (status === 'denied') {
    return <p className="notification-blocked">Las notificaciones están bloqueadas en este dispositivo.</p>
  }

  return (
    <div className="notification-teaser">
      <Bell aria-hidden="true" />
      <div>
        <strong>Activa las notificaciones</strong>
        <p>{status === 'requires-install'
          ? 'Instala Campus en tu pantalla de inicio para recibir notificaciones.'
          : 'Recibe avisos de nuevas tareas y recordatorios antes de entregar.'}</p>
        {status === 'requires-install'
          ? <InstallCampus label="Instalar Campus" />
          : <Link className="simple-button" to="/notificaciones">Activar notificaciones</Link>}
      </div>
    </div>
  )
}
