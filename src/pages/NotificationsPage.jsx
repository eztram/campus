import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import {
  createPushSubscription,
  getPushConfiguration,
  getPushSubscription,
  updatePushPreferences,
} from '../api.js'
import InstallCampus from '../components/InstallCampus.jsx'
import {
  DEFAULT_PUSH_PREFERENCES,
  isAppleMobile,
  isStandalone,
  managementFromResponse,
  preferencesFromResponse,
  publicVapidKey,
  readPushManagement,
  supportsPush,
  urlBase64ToUint8Array,
  writePushManagement,
} from '../pwa.js'
import { deactivateSubscription, registerSubscription } from '../push-actions.js'
import { isOptedOut } from '../push-link.js'

const NOTIFICATION_OPTIONS = [
  ['new_assignment', 'Nueva asignación'],
  ['reminders', 'Recordatorios'],
  ['exams', 'Exámenes'],
  ['presentations', 'Presentaciones'],
  ['schedule_changes', 'Cambios de horario'],
]

const REMINDER_OPTIONS = [
  ['reminder_3_days', '3 días antes'],
  ['reminder_1_day', '1 día antes'],
  ['reminder_3_hours', '3 horas antes'],
]

async function serviceWorkerRegistration() {
  const current = await navigator.serviceWorker.getRegistration('/')
  return current ?? navigator.serviceWorker.register('/sw.js', { scope: '/', type: 'module' })
}

export default function NotificationsPage() {
  const pushSupported = supportsPush()
  const requiresAppleInstall = isAppleMobile() && !isStandalone()
  const [state, setState] = useState({ status: 'checking', message: '' })
  const [preferences, setPreferences] = useState({ ...DEFAULT_PUSH_PREFERENCES })
  const [management, setManagement] = useState(() => readPushManagement())

  useEffect(() => {
    document.title = 'Notificaciones — eztram Campus'
    if (requiresAppleInstall) {
      setState({ status: 'requires-install', message: '' })
      return
    }
    if (!pushSupported) {
      setState({ status: 'unsupported', message: 'Este dispositivo no admite notificaciones web.' })
      return
    }
    if (Notification.permission === 'denied') {
      setState({ status: 'denied', message: 'Las notificaciones están bloqueadas en este dispositivo.' })
      return
    }

    let active = true
    serviceWorkerRegistration()
      .then((registration) => registration.pushManager.getSubscription())
      .then(async (subscription) => {
        if (!active) return
        if (subscription && management) {
          try {
            const remote = await getPushSubscription(management.id, management.token)
            if (active) setPreferences(preferencesFromResponse(remote))
          } catch {
            // The browser subscription remains valid if preferences cannot be refreshed.
          }
        }
        // A subscription the user explicitly deactivated stays off even if the browser kept it.
        if (active) setState({ status: subscription && !isOptedOut(subscription) ? 'active' : 'inactive', message: '' })
      })
      .catch(() => {
        if (active) setState({ status: 'error', message: 'No se pudo comprobar el estado de las notificaciones.' })
      })
    return () => { active = false }
  }, [pushSupported, requiresAppleInstall, management])

  async function activate() {
    setState({ status: 'working', message: '' })
    try {
      const permission = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission()
      if (permission !== 'granted') {
        setState({
          status: permission === 'denied' ? 'denied' : 'inactive',
          message: permission === 'denied' ? 'Las notificaciones están bloqueadas en este dispositivo.' : '',
        })
        return
      }

      const [registration, configuration] = await Promise.all([
        serviceWorkerRegistration(),
        getPushConfiguration(),
      ])
      const applicationServerKey = urlBase64ToUint8Array(publicVapidKey(configuration))
      const existing = await registration.pushManager.getSubscription()
      const subscription = existing ?? await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      })

      // If registering fails the browser subscription is kept on purpose: it is not
      // marked as registered, PushLinker retries on the next load and "Activar" reuses it.
      const nextManagement = await registerSubscription(subscription, preferences)
      setManagement(nextManagement)
      setState({ status: 'active', message: 'Notificaciones activadas.' })
      window.dispatchEvent(new Event('campus:push-changed'))
    } catch {
      setState({ status: 'error', message: 'No se pudieron activar las notificaciones. Intenta nuevamente más tarde.' })
    }
  }

  async function changePreference(key, checked) {
    const previous = preferences
    const next = { ...preferences, [key]: checked }
    setPreferences(next)
    setState((current) => ({ ...current, message: '' }))
    try {
      let currentManagement = management
      if (!currentManagement) {
        const registration = await serviceWorkerRegistration()
        const subscription = await registration.pushManager.getSubscription()
        if (!subscription) throw new Error('Missing subscription')
        currentManagement = managementFromResponse(await createPushSubscription(subscription.toJSON(), next))
        if (!currentManagement) throw new Error('Missing management credentials')
        writePushManagement(currentManagement)
        setManagement(currentManagement)
      } else {
        await updatePushPreferences(currentManagement.id, currentManagement.token, next)
      }
      setState({ status: 'active', message: 'Preferencias guardadas.' })
    } catch {
      setPreferences(previous)
      setState({ status: 'active', message: 'No se pudieron guardar las preferencias.' })
    }
  }

  async function deactivate() {
    setState({ status: 'working', message: '' })
    let result
    try {
      result = await deactivateSubscription(management, {
        getSubscription: async () => (await serviceWorkerRegistration()).pushManager.getSubscription(),
      })
    } catch {
      // The server did not confirm the DELETE: nothing local changed.
      setState({ status: 'active', message: 'No se pudieron desactivar las notificaciones.' })
      return
    }
    setManagement(null)
    setState({
      status: 'inactive',
      message: result.unsubscribed
        ? 'Notificaciones desactivadas.'
        : 'Notificaciones desactivadas. El navegador no pudo borrar por completo el permiso local, pero Campus no enviará avisos a este dispositivo.',
    })
    window.dispatchEvent(new Event('campus:push-changed'))
  }

  const active = state.status === 'active'
  const working = state.status === 'working' || state.status === 'checking'

  return (
    <main className="page notification-page">
      <Link className="back-link" to="/inicio" aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
      <h1>Notificaciones</h1>

      {requiresAppleInstall ? (
        <section className="notification-intro">
          <p>Instala Campus en tu pantalla de inicio para activar notificaciones.</p>
          <InstallCampus label="Cómo instalar" />
        </section>
      ) : (
        <>
          {!active && pushSupported && state.status !== 'denied' && (
            <button type="button" className="simple-button" disabled={working} onClick={activate}>
              Activar notificaciones
            </button>
          )}
          {active && (
            <button type="button" className="simple-button" disabled={working} onClick={deactivate}>
              Desactivar notificaciones
            </button>
          )}
        </>
      )}

      {state.message && <p className="notification-message" role="status">{state.message}</p>}

      <fieldset className="notification-options" disabled={!active || working}>
        <legend>Tipos</legend>
        {NOTIFICATION_OPTIONS.map(([key, label]) => (
          <label key={key}>
            <span>{label}</span>
            <input type="checkbox" checked={preferences[key]} onChange={(event) => changePreference(key, event.target.checked)} />
          </label>
        ))}
      </fieldset>

      <fieldset className="notification-options reminder-options" disabled={!active || working}>
        <legend>Recordarme</legend>
        {REMINDER_OPTIONS.map(([key, label]) => (
          <label key={key}>
            <input type="checkbox" checked={preferences[key]} onChange={(event) => changePreference(key, event.target.checked)} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>

      <p className="future-option">Próximamente: elegir materias específicas.</p>
    </main>
  )
}
