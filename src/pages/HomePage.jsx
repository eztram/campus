import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getAcademicNow, getAssignments } from '../api.js'
import { arrayData, calendarActivities } from '../academic/data.js'
import { addDays, dateKey, dateKeyFromInstant, ELO_TIME_ZONE, formatDateTime, timestamp } from '../academic/dates.js'
import NowSummary from '../academic/NowSummary.jsx'
import { useAccount } from '../account/AccountContext.jsx'
import { useAssignmentProgress } from '../account/useAssignmentProgress.js'
import NotificationTeaser from '../components/NotificationTeaser.jsx'
import { useRequest } from '../hooks.js'

function firstName(user) {
  const name = user?.name ?? user?.display_name ?? user?.displayName ?? ''
  return name.trim().split(/\s+/)[0] || 'estudiante'
}

export function greetingForTime(value = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en', {
    timeZone: ELO_TIME_ZONE,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(value))
  if (hour < 12) return 'Buenos días'
  if (hour < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

export default function HomePage() {
  const account = useAccount()
  const nowRequest = useRequest(getAcademicNow, [])
  const assignmentsRequest = useRequest((signal) => getAssignments({}, signal), [])
  const assignments = assignmentsRequest.status === 'success' ? arrayData(assignmentsRequest.data) : []
  const progress = useAssignmentProgress(assignments.map((assignment) => assignment.id))
  const pending = assignments.filter((assignment) => assignment.status === 'pending' && !progress.progress.get(assignment.id)?.completed)
    .sort((left, right) => (timestamp(left.due_at) ?? Number.MAX_SAFE_INTEGER) - (timestamp(right.due_at) ?? Number.MAX_SAFE_INTEGER))
  const tomorrow = addDays(dateKey(), 1)
  const dueTomorrow = pending.filter((assignment) => dateKeyFromInstant(assignment.due_at) === tomorrow).length
  const institutional = nowRequest.status === 'success'
    ? calendarActivities(nowRequest.data?.nearby_events).filter((activity) => activity.kind !== 'assignment').slice(0, 2)
    : []

  useEffect(() => { document.title = 'ELO' }, [])

  return (
    <main className="page home-page">
      <header className="home-header">
        <h1>ELO</h1>
        <p>{greetingForTime()}, {firstName(account.user)}</p>
      </header>

      <NotificationTeaser />

      <section className="home-section">
        <NowSummary request={nowRequest} />
      </section>

      <section className="home-section home-tasks-summary">
        <div>
          <p className="label">Tareas</p>
          {assignmentsRequest.status === 'loading' && <p>Cargando...</p>}
          {assignmentsRequest.status === 'error' && <p>No se pudo cargar.</p>}
          {assignmentsRequest.status === 'success' && (
            <>
              <strong>{pending.length} pendientes</strong>
              <span>{dueTomorrow} {dueTomorrow === 1 ? 'vence' : 'vencen'} mañana</span>
              {pending.slice(0, 2).map((assignment) => (
                <Link className="home-summary-item" to={`/asignaciones/${assignment.id}`} key={assignment.id}>
                  <span>{assignment.title}</span>
                  {assignment.due_at && <time dateTime={assignment.due_at}>{formatDateTime(assignment.due_at)}</time>}
                </Link>
              ))}
            </>
          )}
        </div>
        <Link className="simple-button" to="/asignaciones">Ver tareas</Link>
      </section>

      {institutional.length > 0 && (
        <section className="home-section home-institutional">
          <h2>ITESA</h2>
          {institutional.map((activity) => (
            <article key={`${activity.kind}-${activity.id}`}>
              <strong>{activity.title}</strong>
              <time dateTime={activity.at}>{formatDateTime(activity.at)}</time>
            </article>
          ))}
        </section>
      )}

      <section className="home-section home-more">
        <h2>Más</h2>
        <div className="box-list">
          <Link className="box-link" to="/galeria">Galería</Link>
          <Link className="box-link" to="/transparencia">Transparencia</Link>
        </div>
      </section>
    </main>
  )
}
