import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useAcademicApi } from '../account/CampusContext.jsx'
import {
  addMonths,
  dateKey,
  formatDate,
  formatDateTime,
  formatDayKey,
  formatMonthTitle,
  monthGrid,
} from '../academic/dates.js'
import { activitiesForDate, calendarActivities, TYPE_LABELS } from '../academic/data.js'
import { useRequest } from '../hooks.js'

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

function activityLabel(activity) {
  return activity.kind === 'assignment'
    ? TYPE_LABELS[activity.type] ?? 'Entrega'
    : TYPE_LABELS[activity.type] ?? 'Evento'
}

function ActivityDetails({ activity, onClose }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [onClose])

  return (
    <div className="calendar-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="calendar-dialog" role="dialog" aria-modal="true" aria-labelledby="calendar-dialog-title">
        <button className="calendar-dialog-close" type="button" onClick={onClose} aria-label="Cerrar" autoFocus><X aria-hidden="true" /></button>
        <p className="label">{activityLabel(activity)}</p>
        <h2 id="calendar-dialog-title">{activity.title}</h2>
        <time dateTime={activity.at}>{activity.kind === 'assignment'
          ? formatDateTime(activity.at, { weekday: true, long: true, year: true })
          : formatDate(activity.at, { weekday: true, long: true, year: true })}</time>
        {activity.endsAt && <p>Hasta {activity.kind === 'assignment'
          ? formatDateTime(activity.endsAt, { weekday: true, long: true, year: true })
          : formatDate(activity.endsAt, { weekday: true, long: true, year: true })}</p>}
        {activity.subject?.name && <p>{activity.subject.name}</p>}
        {activity.location && <p>{activity.location}</p>}
        {activity.source?.description && <p>{activity.source.description}</p>}
        {activity.kind === 'assignment' && (
          <Link className="simple-button" to={`/asignaciones/${activity.id}`}>Ver asignación</Link>
        )}
      </section>
    </div>
  )
}

function DesktopCalendar({ days, month, activities, today, onSelect }) {
  return (
    <div className="month-calendar" role="grid" aria-label={formatMonthTitle(month)}>
      {WEEKDAYS.map((weekday) => <div className="calendar-weekday" role="columnheader" key={weekday}>{weekday}</div>)}
      {days.map((day) => {
        const dayActivities = activitiesForDate(activities, day)
        return (
          <section
            className={`calendar-day ${day.slice(0, 7) !== month ? 'outside-month' : ''} ${day === today ? 'calendar-today' : ''}`}
            role="gridcell"
            key={day}
          >
            <time dateTime={day}>{Number(day.slice(-2))}</time>
            <div className="calendar-events">
              {dayActivities.map((activity, index) => (
                <button type="button" key={`${activity.kind}-${activity.id}-${index}`} onClick={() => onSelect(activity)}>
                  <span>{activityLabel(activity)}</span>
                  {activity.title}
                </button>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function MobileCalendar({ days, month, activities, onSelect }) {
  const monthDays = days.filter((day) => day.startsWith(month))
  const activeDays = monthDays.map((day) => ({ day, items: activitiesForDate(activities, day) })).filter(({ items }) => items.length)
  if (!activeDays.length) return <p className="calendar-mobile">No hay actividades.</p>

  return (
    <div className="calendar-mobile">
      {activeDays.map(({ day, items }) => (
        <section className="calendar-mobile-day" key={day}>
          <h2>{formatDayKey(day, { weekday: true, month: 'long' })}</h2>
          {items.map((activity, index) => (
            <button type="button" key={`${activity.kind}-${activity.id}-${index}`} onClick={() => onSelect(activity)}>
              <span className="label">{activityLabel(activity)}</span>
              <strong>{activity.title}</strong>
              <time dateTime={activity.at}>{activity.kind === 'assignment'
                ? formatDateTime(activity.at, { weekday: true, long: true })
                : formatDate(activity.at, { weekday: true, long: true })}</time>
            </button>
          ))}
        </section>
      ))}
    </div>
  )
}

export function MonthCalendarView() {
  const academic = useAcademicApi()
  const today = dateKey()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [selected, setSelected] = useState(null)
  const days = useMemo(() => monthGrid(month), [month])
  const request = useRequest(
    (signal) => academic.calendar({ from: days[0], to: days.at(-1) }, signal),
    [days[0], days.at(-1)],
  )
  const activities = request.status === 'success' ? calendarActivities(request.data) : []

  return (
    <div className="calendar-page">
      <div className="calendar-controls">
        <button className="simple-button" type="button" onClick={() => setMonth(today.slice(0, 7))}>Hoy</button>
        <div className="calendar-month-navigation">
          <button type="button" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mes anterior"><ChevronLeft aria-hidden="true" /></button>
          <strong>{formatMonthTitle(month)}</strong>
          <button type="button" onClick={() => setMonth(addMonths(month, 1))} aria-label="Mes siguiente"><ChevronRight aria-hidden="true" /></button>
        </div>
      </div>

      {request.status === 'loading' && <p>Cargando...</p>}
      {request.status === 'error' && <p>No se pudo cargar.</p>}
      {request.status === 'success' && (
        <>
          <DesktopCalendar days={days} month={month} activities={activities} today={today} onSelect={setSelected} />
          <MobileCalendar days={days} month={month} activities={activities} onSelect={setSelected} />
        </>
      )}
      {selected && <ActivityDetails activity={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}

export default function CalendarPage() {
  useEffect(() => {
    document.title = 'Calendario — eztram Campus'
  }, [])

  return (
    <main className="page academic-page">
      <Link className="back-link" to="/inicio" aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
      <h1>Calendario</h1>
      <MonthCalendarView />
    </main>
  )
}
