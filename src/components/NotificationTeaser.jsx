import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supportsPush } from '../pwa.js'

export default function NotificationTeaser() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!supportsPush() || Notification.permission === 'denied') return
    let active = true
    navigator.serviceWorker.getRegistration('/')
      .then((registration) => registration?.pushManager.getSubscription())
      .then((subscription) => {
        if (active) setVisible(!subscription)
      })
      .catch(() => {})
    return () => { active = false }
  }, [])

  if (!visible) return null
  return (
    <div className="notification-teaser">
      <span>Recibe recordatorios de tareas</span>
      <Link className="simple-button" to="/notificaciones">Activar</Link>
    </div>
  )
}
