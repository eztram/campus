import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { getAcademicNow, getCalendar, getSchedule } from '../api.js'
import DaySelector from '../academic/DaySelector.jsx'
import ScheduleList from '../academic/ScheduleList.jsx'
import {
  addDays,
  dateKey,
  formatDateTime,
  formatDayKey,
  startOfWeek,
} from '../academic/dates.js'
import { activitiesForDate, calendarActivities, scheduleItems, TYPE_LABELS } from '../academic/data.js'
import { useRequest } from '../hooks.js'
import { MonthCalendarView } from './CalendarPage.jsx'
import NowSummary from '../academic/NowSummary.jsx'

function PageTitle() {
  useEffect(() => {
    document.title = 'Horario — ELO'
  }, [])
  return null
}

function Upcoming({ request }) {
  if (request.status === 'loading') return <p>Cargando...</p>
  if (request.status === 'error') return <p>No se pudo cargar.</p>
  const activities = calendarActivities(request.data)
  if (!activities.length) return <p>No hay actividades.</p>

  return (
    <div className="upcoming-list">
      {activities.map((activity) => (
        <article className="upcoming-item" key={`${activity.kind}-${activity.id}`}>
          <p className="label">{activity.kind === 'assignment' ? TYPE_LABELS[activity.type] ?? 'Entrega' : TYPE_LABELS[activity.type] ?? 'Evento'}</p>
          <h3>{activity.title}</h3>
          <time dateTime={activity.at}>{formatDateTime(activity.at)}</time>
          {activity.subject?.name && <p>{activity.subject.name}</p>}
        </article>
      ))}
    </div>
  )
}

function WeekSchedule({ selected, activities }) {
  const monday = startOfWeek(selected)
  const days = Array.from({ length: 5 }, (_, index) => addDays(monday, index))
  const request = useRequest(
    (signal) => Promise.all(days.map((day) => getSchedule(day, signal))),
    [monday],
  )

  if (request.status === 'loading') return <p>Cargando...</p>
  if (request.status === 'error') return <p>No se pudo cargar.</p>

  return (
    <div className="week-grid">
      {days.map((day, index) => (
        <section className="week-day" key={day}>
          <h3>{formatDayKey(day, { weekday: true })}</h3>
          <ScheduleList schedule={scheduleItems(request.data[index])} activities={activitiesForDate(activities, day)} />
        </section>
      ))}
    </div>
  )
}

export default function SchedulePage() {
  const today = dateKey()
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
  const scheduleRange = useMemo(() => {
    const from = startOfWeek(selected)
    return { from, to: addDays(from, 6) }
  }, [selected])
  const nowRequest = useRequest(getAcademicNow, [])
  const calendarRequest = useRequest((signal) => getCalendar(range, signal), [range.from, range.to])
  const scheduleCalendarRequest = useRequest(
    (signal) => getCalendar(scheduleRange, signal),
    [scheduleRange.from, scheduleRange.to],
  )
  const scheduleRequest = useRequest((signal) => getSchedule(selected, signal), [selected])
  const activities = scheduleCalendarRequest.status === 'success' ? calendarActivities(scheduleCalendarRequest.data) : []

  return (
    <main className={`page academic-page schedule-page schedule-view-${view}`}>
      <PageTitle />
      <Link className="back-link" to="/" aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
      <h1>Horario</h1>
      <NowSummary request={nowRequest} />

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
            <ScheduleList schedule={scheduleItems(scheduleRequest.data)} activities={activitiesForDate(activities, selected)} />
          )}
        </div>
        <div className={`weekly-view ${view === 'week' ? 'active' : ''}`}>
          {view === 'week' && <WeekSchedule selected={selected} activities={activities} />}
        </div>
        {view === 'month' && <MonthCalendarView />}
      </section>

      <section className="academic-section">
        <h2>Próximas</h2>
        <Upcoming request={calendarRequest} />
      </section>
    </main>
  )
}
