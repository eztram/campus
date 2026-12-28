import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAcademicApi, useCampus } from '../account/CampusContext.jsx'
import { SELF_HOSTED } from '../config.js'
import DaySelector from '../academic/DaySelector.jsx'
import ScheduleList from '../academic/ScheduleList.jsx'
import {
  addDays,
  dateKey,
  formatDate,
  formatDateTime,
  formatDayKey,
  startOfWeek,
} from '../academic/dates.js'
import { isImportantInstitutionalEvent, scheduleItems, subjectVisualName, TYPE_LABELS } from '../academic/data.js'
import { useRequest } from '../hooks.js'
import { MonthCalendarView } from './CalendarPage.jsx'
import NowSummary from '../academic/NowSummary.jsx'
import { useMinuteNow } from '../academic/useMinuteNow.js'
import { assignmentHref, CVI_LABEL } from '../external/content.js'
import { useCalendarContent } from '../external/useExternal.js'

function PageTitle() {
  useEffect(() => {
    document.title = 'Horario — eztram Campus'
  }, [])
  return null
}

function Upcoming({ calendar, request, kind, organization }) {
  const activities = calendar.activities.filter((activity) => kind === 'tasks'
    ? activity.kind === 'assignment'
    : activity.kind !== 'assignment')
  if (!activities.length && (request.status === 'loading' || calendar.loading)) return <p>Cargando...</p>
  if (!activities.length && request.status === 'error') return <p>No se pudo cargar.</p>
  if (!activities.length) return <p>{kind === 'tasks' ? 'No hay tareas próximas.' : 'No hay eventos próximos.'}</p>

  return (
    <div className={kind === 'tasks' ? 'upcoming-task-list' : 'institutional-event-list'}>
      {activities.map((activity) => (
        kind === 'tasks' ? (
          <Link className="upcoming-task" to={assignmentHref(activity.external ? activity.source : activity)} key={activity.key}>
            <p className="label">{activity.external ? `Tarea · ${CVI_LABEL}` : TYPE_LABELS[activity.type] ?? 'Tarea'}</p>
            <h3>{activity.title}</h3>
            <time dateTime={activity.at}>{formatDateTime(activity.at, { weekday: true, long: true })}</time>
            {activity.subject && <p>{subjectVisualName(activity.subject)}</p>}
          </Link>
        ) : (
          <article className={`institutional-event ${isImportantInstitutionalEvent(activity) ? 'important-event' : ''}`} key={activity.key}>
            <p className="label">Evento · {activity.external ? CVI_LABEL : organization}</p>
            <h3>{activity.title}</h3>
            <time dateTime={activity.at}>{formatDate(activity.at, { weekday: true, long: true })}</time>
            {activity.location && <p>{activity.location}</p>}
          </article>
        )
      ))}
    </div>
  )
}

function WeekSchedule({ selected, now }) {
  const academic = useAcademicApi()
  const monday = startOfWeek(selected)
  const days = Array.from({ length: 5 }, (_, index) => addDays(monday, index))
  const request = useRequest(
    (signal) => Promise.all(days.map((day) => academic.schedule(day, signal))),
    [monday],
  )

  if (request.status === 'loading') return <p>Cargando...</p>
  if (request.status === 'error') return <p>No se pudo cargar.</p>

  return (
    <div className="week-grid">
      {days.map((day, index) => (
        <section className="week-day" key={day}>
          <h3>{formatDayKey(day, { weekday: true })}</h3>
          <ScheduleList schedule={scheduleItems(request.data[index])} date={day} now={now} />
        </section>
      ))}
    </div>
  )
}

export default function SchedulePage() {
  const academic = useAcademicApi()
  const { active } = useCampus()
  const organization = SELF_HOSTED ? active?.organization.shortName || active?.organization.name || 'Curso' : 'ITESA'
  const now = useMinuteNow()
  const today = dateKey(now)
  const [selected, setSelected] = useState(today)
  const [parameters, setParameters] = useSearchParams()
  const requestedView = parameters.get('view')
  const view = ['day', 'week', 'month'].includes(requestedView) ? requestedView : 'day'
  const setView = (nextView) => {
    const next = new URLSearchParams(parameters)
    if (nextView === 'day') next.delete('view')
    else next.set('view', nextView)
    setParameters(next)
  }
  const range = useMemo(() => ({ from: today, to: addDays(today, 7) }), [today])
  const nowRequest = useRequest(academic.now, [])
  const calendarRequest = useRequest((signal) => academic.calendar(range, signal), [range.from, range.to])
  const calendar = useCalendarContent(calendarRequest.data, range)
  const scheduleRequest = useRequest((signal) => academic.schedule(selected, signal), [selected])

  return (
    <main className={`page academic-page schedule-page schedule-view-${view}`}>
      <PageTitle />
      <Link className="back-link" to="/inicio" aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
      <h1>Horario</h1>
      <NowSummary request={nowRequest} now={now} />

      <section className="academic-section">
        <div className="section-heading">
          <h2>Horario</h2>
          <div className="view-switch" aria-label="Vista del horario">
            <button className={view === 'day' ? 'selected' : ''} type="button" onClick={() => setView('day')}>Día</button>
            <button data-view="week" className={view === 'week' ? 'selected' : ''} type="button" onClick={() => setView('week')}>Semana</button>
            <button className={view === 'month' ? 'selected' : ''} type="button" onClick={() => setView('month')}>Mes</button>
          </div>
        </div>
        {view !== 'month' && <DaySelector selected={selected} onChange={setSelected} />}
        {view !== 'month' && selected !== today && <button className="simple-button today-button" type="button" onClick={() => setSelected(today)}>Hoy</button>}
        <div className={`daily-view ${view === 'day' ? 'active' : ''}`}>
          {scheduleRequest.status === 'loading' && <p>Cargando...</p>}
          {scheduleRequest.status === 'error' && <p>No se pudo cargar.</p>}
          {scheduleRequest.status === 'success' && (
            <ScheduleList schedule={scheduleItems(scheduleRequest.data)} date={selected} now={now} />
          )}
        </div>
        <div className={`weekly-view ${view === 'week' ? 'active' : ''}`}>
          {view === 'week' && <WeekSchedule selected={selected} now={now} />}
        </div>
        {view === 'month' && <MonthCalendarView />}
      </section>

      <section className="academic-section">
        <h2>Próximas tareas</h2>
        <Upcoming calendar={calendar} request={calendarRequest} kind="tasks" />
      </section>

      <section className="academic-section institutional-section">
        <h2>Eventos / {organization}</h2>
        <Upcoming calendar={calendar} request={calendarRequest} kind="events" organization={organization} />
      </section>
    </main>
  )
}
