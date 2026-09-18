import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getAcademicNow, getAssignments, getCalendar, getSchedule } from '../api.js'
import { arrayData, calendarActivities, isImportantInstitutionalEvent, scheduleItems, subjectVisualName, TYPE_LABELS } from '../academic/data.js'
import { addDays, dateKey, dateKeyFromInstant, ELO_TIME_ZONE, formatDateTime, timestamp } from '../academic/dates.js'
import NowSummary from '../academic/NowSummary.jsx'
import ScheduleList from '../academic/ScheduleList.jsx'
import { useMinuteNow } from '../academic/useMinuteNow.js'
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
  const now = useMinuteNow()
  const today = dateKey(now)
  const calendarRange = { from: today, to: addDays(today, 7) }
  const nowRequest = useRequest(getAcademicNow, [])
  const scheduleRequest = useRequest((signal) => getSchedule(today, signal), [today])
  const assignmentsRequest = useRequest((signal) => getAssignments({}, signal), [])
  const calendarRequest = useRequest(
    (signal) => getCalendar(calendarRange, signal),
    [calendarRange.from, calendarRange.to],
  )
  const assignments = assignmentsRequest.status === 'success' ? arrayData(assignmentsRequest.data) : []
  const progress = useAssignmentProgress(assignments.map((assignment) => assignment.id))
  const pending = assignments.filter((assignment) => assignment.status === 'pending' && !progress.progress.get(assignment.id)?.completed)
    .sort((left, right) => (timestamp(left.due_at) ?? Number.MAX_SAFE_INTEGER) - (timestamp(right.due_at) ?? Number.MAX_SAFE_INTEGER))
  const tomorrow = addDays(today, 1)
  const dueTomorrow = pending.filter((assignment) => dateKeyFromInstant(assignment.due_at) === tomorrow).length
  const institutional = calendarRequest.status === 'success'
    ? calendarActivities(calendarRequest.data).filter((activity) => activity.kind !== 'assignment').slice(0, 3)
    : []

  useEffect(() => { document.title = 'ELO' }, [])

  return (
    <main className="page home-page">
      <header className="home-header">
        <h1>ELO</h1>
        <p>{greetingForTime(now)}, {firstName(account.user)}</p>
      </header>

      <NotificationTeaser />

      <section className="home-section">
        <NowSummary request={nowRequest} now={now} />
      </section>

      <section className="home-section home-today-schedule">
        <div className="home-section-heading">
          <h2>Hoy / Horario</h2>
          <Link to="/horario">Ver horario</Link>
        </div>
        {scheduleRequest.status === 'loading' && <p>Cargando...</p>}
        {scheduleRequest.status === 'error' && <p>No se pudo cargar el horario.</p>}
        {scheduleRequest.status === 'success' && (
          <ScheduleList schedule={scheduleItems(scheduleRequest.data)} date={today} now={now} compact />
        )}
      </section>

      <section className="home-section home-task-section">
        <div className="home-section-heading">
          <h2>Próximas tareas</h2>
          <Link to="/asignaciones">Ver todas</Link>
        </div>
        <div className="home-task-summary">
          {assignmentsRequest.status === 'loading' && <p>Cargando...</p>}
          {assignmentsRequest.status === 'error' && <p>No se pudo cargar.</p>}
          {assignmentsRequest.status === 'success' && (
            <>
              <p className="home-task-count">{pending.length} pendientes · {dueTomorrow} {dueTomorrow === 1 ? 'vence' : 'vencen'} mañana</p>
              {!pending.length && <p>No hay tareas próximas.</p>}
              {pending.slice(0, 3).map((assignment) => (
                <Link className={`home-task-item urgency-${String(assignment.urgency_level ?? 'low').toLowerCase()}`} to={`/asignaciones/${assignment.id}`} key={assignment.id}>
                  <span className="label">{TYPE_LABELS[assignment.type] ?? 'Tarea'}{assignment.urgency_level === 'URGENT' ? ' · Urgente' : ''}</span>
                  <strong>{assignment.title}</strong>
                  {assignment.due_at && <time dateTime={assignment.due_at}>{formatDateTime(assignment.due_at)}</time>}
                  {assignment.subject && <span>{subjectVisualName(assignment.subject)}</span>}
                </Link>
              ))}
            </>
          )}
        </div>
      </section>

      <section className="home-section home-institutional">
        <div className="home-section-heading">
          <h2>Eventos / ITESA</h2>
          <Link to="/horario?view=month">Ver calendario</Link>
        </div>
        {calendarRequest.status === 'loading' && <p>Cargando...</p>}
        {calendarRequest.status === 'error' && <p>No se pudieron cargar los eventos.</p>}
        {calendarRequest.status === 'success' && !institutional.length && <p>No hay eventos próximos.</p>}
        {institutional.length > 0 && (
          <div className="home-event-list">
          {institutional.map((activity) => (
            <article className={isImportantInstitutionalEvent(activity) ? 'important-event' : ''} key={`${activity.kind}-${activity.id}`}>
              <span className="label">Evento · ITESA</span>
              <strong>{activity.title}</strong>
              <time dateTime={activity.at}>{formatDateTime(activity.at)}</time>
            </article>
          ))}
          </div>
        )}
      </section>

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
