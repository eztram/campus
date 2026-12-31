import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { arrayData, calendarActivities, isImportantInstitutionalEvent, scheduleItems, subjectVisualName, TYPE_LABELS, upcomingAssignments } from '../academic/data.js'
import { addDays, CAMPUS_TIME_ZONE, dateKey, dateKeyFromInstant, formatDate, formatDateTime } from '../academic/dates.js'
import NowSummary from '../academic/NowSummary.jsx'
import ScheduleList from '../academic/ScheduleList.jsx'
import { useMinuteNow } from '../academic/useMinuteNow.js'
import { useAccount } from '../account/AccountContext.jsx'
import { useAcademicApi, useCampus, useCourseCacheKey } from '../account/CampusContext.jsx'
import { useAssignmentProgress } from '../account/useAssignmentProgress.js'
import NotificationTeaser from '../components/NotificationTeaser.jsx'
import { useCachedRequest, useOnlineStatus } from '../hooks.js'
import { formatStoredUpdate } from '../offline.js'
import { assignmentHref, assignmentKey, CVI_LABEL, isExternalAssignment, upcomingWithExternal } from '../external/content.js'
import { useExternal } from '../external/useExternal.js'
import { SELF_HOSTED } from '../config.js'

function firstName(user) {
  const name = user?.name ?? user?.display_name ?? user?.displayName ?? ''
  return name.trim().split(/\s+/)[0] || 'estudiante'
}

export function greetingForTime(value = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en', {
    timeZone: CAMPUS_TIME_ZONE,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(value))
  if (hour < 12) return 'Buenos días'
  if (hour < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

export default function HomePage() {
  const account = useAccount()
  const online = useOnlineStatus()
  const now = useMinuteNow()
  const today = dateKey(now)
  const academic = useAcademicApi()
  const { active, capabilities, context } = useCampus()
  const showContributions = capabilities.featureEnabled('collections')
  const showTransparency = capabilities.featureEnabled('transparency')
    && (!context.defaultCourseId || capabilities.courseId === context.defaultCourseId)
  const organizationName = active?.organization?.shortName
  const cacheScope = useCourseCacheKey()
  const calendarRange = { from: today, to: addDays(today, 7) }
  const nowRequest = useCachedRequest(`home-now:${cacheScope}:${today}`, academic.now, [cacheScope, today])
  const scheduleRequest = useCachedRequest(`home-schedule:${cacheScope}:${today}`, (signal) => academic.schedule(today, signal), [cacheScope, today])
  const assignmentsRequest = useCachedRequest(`home-assignments:${cacheScope}`, (signal) => academic.assignments({}, signal), [cacheScope])
  const calendarRequest = useCachedRequest(
    `home-calendar:${cacheScope}:${calendarRange.from}:${calendarRange.to}`,
    (signal) => academic.calendar(calendarRange, signal),
    [cacheScope, calendarRange.from, calendarRange.to],
  )
  const assignments = assignmentsRequest.status === 'success' ? arrayData(assignmentsRequest.data) : []
  const externalAssignments = useExternal('assignments')
  const progress = useAssignmentProgress(assignments.map((assignment) => assignment.id))
  const upcoming = upcomingAssignments(assignments, now)
    .filter((assignment) => !progress.progress.get(assignment.id)?.completed)
  const pending = upcomingWithExternal(upcoming, externalAssignments.data ?? [], now)
  const assignmentsLoading = assignmentsRequest.status === 'loading' || externalAssignments.status === 'loading'
  const tomorrow = addDays(today, 1)
  const dueTomorrow = pending.filter((assignment) => dateKeyFromInstant(assignment.due_at) === tomorrow).length
  const institutional = calendarRequest.status === 'success'
    ? calendarActivities(calendarRequest.data).filter((activity) => activity.kind !== 'assignment').slice(0, 3)
    : []
  const requests = [nowRequest, scheduleRequest, assignmentsRequest, calendarRequest]
  const networkFallback = account.cached || requests.some((request) => request.cached && request.error && !request.error.status)
  const showingSavedData = !online || networkFallback
  const lastUpdated = requests
    .filter((request) => request.updatedAt)
    .map((request) => request.updatedAt)
    .sort()
    .at(0)

  const nothingSaved = !online && requests.every((request) => request.status === 'error')
    && externalAssignments.status !== 'loading' && !externalAssignments.data?.length

  useEffect(() => { document.title = 'eztram Campus' }, [])

  if (nothingSaved) {
    return (
      <main className="page home-page">
        <p className="offline-label" role="status">Sin internet</p>
        <header className="home-header">
          <h1>eztram Campus</h1>
          <p>{active?.course?.name ?? greetingForTime(now)}</p>
        </header>
        <p role="status">No hay información guardada de este curso en este dispositivo.</p>
      </main>
    )
  }

  return (
    <main className="page home-page">
      {showingSavedData && <p className="offline-label" role="status">Sin internet</p>}
      {progress.message && <p className="account-inline-message" role="status">{progress.message}</p>}
      <header className="home-header">
        <h1>eztram Campus</h1>
        <p>{greetingForTime(now)}, {firstName(account.user)}</p>
      </header>

      {!SELF_HOSTED && !showingSavedData && <NotificationTeaser />}

      <section className="home-section">
        <NowSummary request={nowRequest} now={now} />
      </section>

      {!showingSavedData && <section className="home-section home-today-schedule">
        <div className="home-section-heading">
          <h2>Hoy / Horario</h2>
          <Link to="/horario">Ver horario</Link>
        </div>
        {scheduleRequest.status === 'loading' && <p>Cargando...</p>}
        {scheduleRequest.status === 'error' && <p>No se pudo cargar el horario.</p>}
        {scheduleRequest.status === 'success' && (
          <ScheduleList schedule={scheduleItems(scheduleRequest.data)} date={today} now={now} compact />
        )}
      </section>}

      <section className="home-section home-task-section">
        <div className="home-section-heading">
          <h2>Próximas tareas</h2>
          {!showingSavedData && <Link to="/asignaciones">Ver todas</Link>}
        </div>
        <div className="home-task-summary">
          {assignmentsLoading && !pending.length && <p>Cargando...</p>}
          {assignmentsRequest.status === 'error' && <p>No se pudo cargar.</p>}
          {(assignmentsRequest.status === 'success' || pending.length > 0) && (
            <>
              {!showingSavedData && <p className="home-task-count">{pending.length} pendientes · {dueTomorrow} {dueTomorrow === 1 ? 'vence' : 'vencen'} mañana</p>}
              {!pending.length && !assignmentsLoading && <p>No hay tareas próximas.</p>}
              {pending.slice(0, 3).map((assignment) => (
                <Link className={`home-task-item${showingSavedData ? ' offline-task-item' : ''} urgency-${String(assignment.urgency_level ?? 'low').toLowerCase()}`} to={assignmentHref(assignment)} key={assignmentKey(assignment)}>
                  {!showingSavedData && <span className="label">{TYPE_LABELS[assignment.type] ?? 'Tarea'}{assignment.urgency_level === 'URGENT' ? ' · Urgente' : ''}</span>}
                  <strong>{assignment.title}</strong>
                  {isExternalAssignment(assignment) && <span className="text-tag">{CVI_LABEL}</span>}
                  {assignment.due_at && <time dateTime={assignment.due_at}>{showingSavedData && dateKeyFromInstant(assignment.due_at) === tomorrow ? 'Mañana' : formatDateTime(assignment.due_at, { weekday: true, long: true })}</time>}
                  {!showingSavedData && assignment.subject && <span>{subjectVisualName(assignment.subject)}</span>}
                </Link>
              ))}
            </>
          )}
        </div>
      </section>

      {!showingSavedData && <section className="home-section home-institutional">
        <div className="home-section-heading">
          <h2>Eventos</h2>
          <Link to="/horario?view=month">Ver calendario</Link>
        </div>
        {calendarRequest.status === 'loading' && <p>Cargando...</p>}
        {calendarRequest.status === 'error' && <p>No se pudieron cargar los eventos.</p>}
        {calendarRequest.status === 'success' && !institutional.length && <p>No hay eventos próximos.</p>}
        {institutional.length > 0 && (
          <div className="home-event-list">
          {institutional.map((activity) => (
            <article className={isImportantInstitutionalEvent(activity) ? 'important-event' : ''} key={`${activity.kind}-${activity.id}`}>
              <span className="label">Evento{organizationName ? ` · ${organizationName}` : ''}</span>
              <strong>{activity.title}</strong>
              <time dateTime={activity.at}>{formatDate(activity.at, { weekday: true, long: true })}</time>
            </article>
          ))}
          </div>
        )}
      </section>}

      {!SELF_HOSTED && !showingSavedData && <section className="home-section home-more">
        <h2>Más</h2>
        <div className="box-list">
          {capabilities.canUseMemberAI() && <Link className="box-link" to="/estudiantes">Estudiantes</Link>}
          <Link className="box-link" to="/galeria">Galería</Link>
          {showContributions && <Link className="box-link" to="/aportes">Aportes</Link>}
          {showTransparency && <Link className="box-link" to="/transparencia">Transparencia</Link>}
        </div>
      </section>}

      {showingSavedData && (
        <footer className="offline-footer">
          <strong>Mostrando datos guardados</strong>
          {lastUpdated && <span>{formatStoredUpdate(lastUpdated, now)}</span>}
        </footer>
      )}
    </main>
  )
}
