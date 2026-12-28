import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, BellRing, ChevronRight, Cookie, FileText, LogOut, Shield } from 'lucide-react'
import { useCampus } from '../account/CampusContext.jsx'
import { formatDate, formatMonthGroup, monthGroup } from '../academic/dates.js'
import { getAccountSummary, getCompletedAssignments } from '../account/api.js'
import { useAccount } from '../account/AccountContext.jsx'
import { formatSecondsBeforeDue } from '../account/progress.js'
import { formatListNumber } from '../account/students.js'
import { usePushStatus } from '../push-status.js'
import { usePushLinkState } from '../push-link.js'
import { readTheme, saveTheme } from '../theme.js'
import { SELF_HOSTED } from '../config.js'

function safeAvatar(user) {
  const value = user?.avatar_url ?? user?.avatarUrl ?? user?.avatar ?? user?.picture ?? user?.photoURL
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value, window.location.origin)
    return url.protocol === 'https:' || url.origin === window.location.origin ? url.href : null
  } catch {
    return null
  }
}

function Metric({ value, label }) {
  if (!Number.isFinite(value)) return null
  return <div className="account-metric"><strong>{value}</strong><span>{label}</span></div>
}

const DEVICE_STATES = {
  inactive: ['No configurado', 'Configura las notificaciones para recibir recordatorios de Campus.'],
  denied: ['Notificaciones bloqueadas', 'Actívalas desde la configuración del navegador o dispositivo para recibir recordatorios.'],
  'requires-install': ['No configurado', 'Instala Campus en tu pantalla de inicio para recibir notificaciones.'],
  unsupported: ['No disponible', 'Este navegador no admite notificaciones web.'],
}

function linkMessage(link) {
  if (link === 'linked') return 'Tus notificaciones están vinculadas a tu cuenta.'
  if (link === 'error') return 'No se pudo vincular con tu cuenta. Se reintentará al volver a abrir Campus.'
  return 'Vinculando con tu cuenta…'
}

/** Cuenta → Notificaciones: ACTIVO / NO CONFIGURADO / BLOQUEADO for this device. */
export function DeviceNotifications({ push, link }) {
  if (push === 'checking') return null
  const [title, detail] = DEVICE_STATES[push] ?? []
  return (
    <section className="account-section account-notifications" aria-labelledby="account-notifications-title">
      <h2 id="account-notifications-title">Notificaciones</h2>
      <div className="device-notifications">
        <BellRing aria-hidden="true" />
        <div>
          <span className="label">Este dispositivo</span>
          {push === 'active'
            ? (
              <>
                <strong>Activo</strong>
                <p>{linkMessage(link)}</p>
                <p className="admin-muted">Este dispositivo puede recibir recordatorios de Campus.</p>
              </>
            )
            : (
              <>
                <strong>{title}</strong>
                <p>{detail}</p>
              </>
            )}
        </div>
        {push === 'active' && <Link className="simple-button" to="/notificaciones">Administrar</Link>}
        {push === 'inactive' && <Link className="simple-button" to="/notificaciones">Configurar notificaciones</Link>}
      </div>
    </section>
  )
}

export function LogoutBlock({ busy, message, onLogout }) {
  return (
    <div className="account-logout-block">
      <button type="button" className="simple-button icon-button account-logout" disabled={busy} onClick={onLogout}>
        <LogOut aria-hidden="true" />{busy ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </button>
      {message && <p className="admin-form-error account-logout-error" role="alert">{message}</p>}
    </div>
  )
}

export function CourseSelector({ memberships, activeCourseId, onChange }) {
  if (memberships.length < 2) return null
  return (
    <section className="account-section" aria-labelledby="account-course-title">
      <h2 id="account-course-title">Curso</h2>
      <select
        className="account-course-select"
        aria-label="Curso activo"
        value={activeCourseId ?? ''}
        onChange={(event) => onChange(event.target.value)}
      >
        {memberships.map((item) => (
          <option key={item.courseId} value={item.courseId}>
            {[item.course.name, item.organization.shortName || item.organization.name].filter(Boolean).join(' · ')}
          </option>
        ))}
      </select>
    </section>
  )
}

export function AdminEntry({ memberships, onOpen }) {
  if (!memberships.length) return null
  const single = memberships.length === 1
  return (
    <section className="account-section account-admin" aria-labelledby="account-admin-title">
      <h2 id="account-admin-title">Administración</h2>
      <nav className="admin-module-list" aria-label="Cursos que administras">
        {memberships.map((item) => (
          <Link key={item.courseId} to="/administrar" onClick={() => onOpen(item.courseId)}>
            <span>{single ? `Administrar ${item.course.name}` : item.course.name}</span>
            <ChevronRight aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </section>
  )
}

function NotificationSettings() {
  const push = usePushStatus()
  const pushLink = usePushLinkState()
  return <DeviceNotifications push={push.status} link={pushLink.status} />
}

export default function AccountPage() {
  const account = useAccount()
  const campus = useCampus()
  const [summary, setSummary] = useState(null)
  const [history, setHistory] = useState({ items: [], pagination: null })
  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')
  const [theme, setTheme] = useState(readTheme)
  const [logoutState, setLogoutState] = useState({ busy: false, message: '' })

  async function logout() {
    if (logoutState.busy) return
    setLogoutState({ busy: true, message: '' })
    const result = await account.logout()
    if (!result?.ok) setLogoutState({ busy: false, message: result?.message ?? '' })
  }

  function changeTheme(value) {
    setTheme(saveTheme(value))
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.content = value === 'dark' ? '#111111' : '#ffffff'
  }

  useEffect(() => {
    document.title = 'Cuenta — eztram Campus'
    if (account.status !== 'authenticated') {
      setSummary(null)
      setHistory({ items: [], pagination: null })
      setStatus(account.status === 'loading' ? 'loading' : 'idle')
      return
    }

    const controller = new AbortController()
    let active = true
    setStatus('loading')
    Promise.allSettled([
      getAccountSummary(controller.signal),
      getCompletedAssignments(1, 25, controller.signal),
    ]).then(([summaryResult, historyResult]) => {
      if (!active) return
      const error = [summaryResult, historyResult].find((result) => result.status === 'rejected')?.reason
      if (error?.status === 401) {
        account.expireSession()
        setMessage('Tu sesión terminó.')
        setStatus('error')
        return
      }
      if (summaryResult.status === 'fulfilled') setSummary(summaryResult.value)
      if (historyResult.status === 'fulfilled') {
        setHistory({ items: historyResult.value?.items ?? [], pagination: historyResult.value?.pagination ?? null })
      }
      setMessage(error ? 'Una parte de tu progreso no se pudo cargar.' : '')
      setStatus('ready')
    })
    return () => {
      active = false
      controller.abort()
    }
  }, [account.status, account.expireSession])

  const groups = useMemo(() => history.items.reduce((result, item) => {
    const key = monthGroup(item.completed_at)
    result.set(key, [...(result.get(key) ?? []), item])
    return result
  }, new Map()), [history.items])

  async function loadMore() {
    const nextPage = (history.pagination?.page ?? 1) + 1
    setStatus('loading-more')
    try {
      const result = await getCompletedAssignments(nextPage, 25)
      setHistory((current) => ({
        items: [...current.items, ...(result?.items ?? [])],
        pagination: result?.pagination ?? current.pagination,
      }))
      setStatus('ready')
    } catch (error) {
      if (error.status === 401) account.expireSession()
      setMessage(error.status === 401 ? 'Tu sesión terminó.' : 'No se pudo cargar más historial.')
      setStatus('ready')
    }
  }

  const user = account.user
  const avatar = safeAvatar(user)
  const listNumber = Number(user?.list_number ?? user?.listNumber ?? user?.student?.list_number ?? user?.student?.listNumber)
  const enrollment = user?.student_code ?? user?.enrollment ?? user?.student_id ?? user?.studentId ?? user?.matricula ?? user?.student?.student_code ?? user?.student?.enrollment ?? user?.student?.matricula

  return (
    <main className="page account-page">
      <Link className="back-link" to="/inicio" aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
      <h1>Cuenta</h1>

      <section className="account-section appearance-settings" aria-labelledby="appearance-title">
        <h2 id="appearance-title">Apariencia</h2>
        <fieldset>
          <legend>Tema</legend>
          <label>
            <input type="radio" name="theme" value="light" checked={theme === 'light'} onChange={() => changeTheme('light')} />
            Claro
          </label>
          <label>
            <input type="radio" name="theme" value="dark" checked={theme === 'dark'} onChange={() => changeTheme('dark')} />
            Oscuro
          </label>
        </fieldset>
      </section>

      {account.status === 'authenticated' && (
        <>
          <section className="account-identity">
            {avatar && <img src={avatar} alt="" referrerPolicy="no-referrer" />}
            <div>
              <strong>{user?.name ?? user?.display_name ?? user?.displayName ?? 'Estudiante'}</strong>
              {user?.email && <span>{user.email}</span>}
            </div>
          </section>

          <CourseSelector
            memberships={campus.context.memberships}
            activeCourseId={campus.active?.courseId}
            onChange={campus.setActiveCourse}
          />
          <AdminEntry
            memberships={campus.administrable}
            onOpen={(courseId) => {
              if (courseId !== campus.active?.courseId) campus.setActiveCourse(courseId)
            }}
          />

          {(Number.isFinite(listNumber) || enrollment) && (
            <section className="account-course-details">
              {Number.isFinite(listNumber) && <div><span>Número de lista</span><strong>{formatListNumber(listNumber)}</strong></div>}
              {enrollment && <div><span>Matrícula</span><strong>{enrollment}</strong></div>}
            </section>
          )}

          {status === 'loading' && <p>Cargando progreso...</p>}
          {message && <p role="status">{message}</p>}
          {summary && (
            <section className="account-section">
              <h2>Progreso</h2>
              <div className="account-metrics">
                <Metric value={summary.completed_total} label="Realizadas" />
                <Metric value={summary.completed_on_time} label="A tiempo" />
                <Metric value={summary.completed_late} label="Después de la entrega" />
                {Number.isFinite(summary.average_seconds_before_due) && (
                  <div className="account-metric">
                    <strong>{formatSecondsBeforeDue(summary.average_seconds_before_due)}</strong>
                    <span>Promedio respecto a la entrega</span>
                  </div>
                )}
              </div>
            </section>
          )}

          {!SELF_HOSTED && <NotificationSettings />}

          {status !== 'loading' && (
            <section className="account-section">
              <h2>Tareas realizadas</h2>
              {!history.items.length && <p>Sin tareas realizadas todavía.</p>}
              {[...groups].map(([month, items]) => (
                <section className="completed-history-group" key={month}>
                  <h3>{formatMonthGroup(month)}</h3>
                  <div className="completed-history-list">
                    {items.map((item) => (
                      <Link className="completed-history-item" to={`/asignaciones/${item.assignment_id}`} key={`${item.assignment_id}-${item.completed_at}`}>
                        <div>
                          <span className="label">{item.subject ?? item.subject_short_name ?? 'Asignación'}</span>
                          <strong>{item.title}</strong>
                        </div>
                        <div>
                          <time dateTime={item.completed_at}>{formatDate(item.completed_at)}</time>
                          <span>✓ {formatSecondsBeforeDue(item.seconds_before_due)}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              ))}
              {(history.pagination?.page ?? 1) < (history.pagination?.pages ?? 1) && (
                <button type="button" className="simple-button" disabled={status === 'loading-more'} onClick={loadMore}>Cargar más</button>
              )}
            </section>
          )}
          <LogoutBlock busy={logoutState.busy} message={logoutState.message} onLogout={logout} />
        </>
      )}

      {SELF_HOSTED ? (
        <section className="account-section">
          <h2>Privacidad</h2>
          <p>Esta instalación usa una cookie para mantener tu sesión y guarda datos del curso en el navegador para consultarlos sin conexión. Si compartes el dispositivo, cierra sesión y borra los datos del sitio al terminar.</p>
        </section>
      ) : <section className="account-section account-legal" aria-labelledby="account-legal-title">
        <h2 id="account-legal-title">Legal</h2>
        <nav aria-label="Documentos legales">
          <Link to="/legal/terminos"><FileText aria-hidden="true" />Términos de servicio</Link>
          <Link to="/legal/privacidad"><Shield aria-hidden="true" />Política de privacidad</Link>
          <Link to="/legal/cookies"><Cookie aria-hidden="true" />Cookies y almacenamiento</Link>
        </nav>
      </section>}
    </main>
  )
}
