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
import { activitiesForDate, TYPE_LABELS } from '../academic/data.js'
import { useRequest } from '../hooks.js'
import { CviLink } from '../external/CviContent.jsx'
import { assignmentHref, CVI_LABEL } from '../external/content.js'
import { useCalendarContent } from '../external/useExternal.js'

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

function activityLabel(activity) {
  if (activity.external) return `${activity.kind === 'assignment' ? 'Entrega' : 'Evento'} · ${CVI_LABEL}`
  return activity.kind === 'assignment'
    ? TYPE_LABELS[activity.type] ?? 'Entrega'
    : TYPE_LABELS[activity.type] ?? 'Evento'
}

function activityHref(activity) {
  return assignmentHref(activity.external ? activity.source : activity)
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
        <time dateTime={activity.at}>{(activity.kind === 'assignment' || activity.external)
          ? formatDateTime(activity.at, { weekday: true, long: true, year: true })
          : formatDate(activity.at, { weekday: true, long: true, year: true })}</time>
        {activity.endsAt && <p>Hasta {(activity.kind === 'assignment' || activity.external)
          ? formatDateTime(activity.endsAt, { weekday: true, long: true, year: true })
          : formatDate(activity.endsAt, { weekday: true, long: true, year: true })}</p>}
        {activity.subject?.name && <p>{activity.subject.name}</p>}
        {activity.location && <p>{activity.location}</p>}
        {activity.source?.description && <p>{activity.source.description}</p>}
        {activity.kind === 'assignment' && (
          <Link className="simple-button" to={activityHref(activity)}>Ver asignación</Link>
        )}
        {activity.external && activity.kind === 'event' && <CviLink url={activity.source.source_url} />}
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
              {dayActivities.map((activity) => (
                <button type="button" key={activity.key} onClick={() => onSelect(activity.key)}>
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
          {items.map((activity) => (
            <button type="button" key={activity.key} onClick={() => onSelect(activity.key)}>
              <span className="label">{activityLabel(activity)}</span>
              <strong>{activity.title}</strong>
              <time dateTime={activity.at}>{(activity.kind === 'assignment' || activity.external)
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
  const [selectedKey, setSelectedKey] = useState(null)
  const days = useMemo(() => monthGrid(month), [month])
  const range = { from: days[0], to: days.at(-1) }
  const request = useRequest((signal) => academic.calendar(range, signal), [range.from, range.to])
  const calendar = useCalendarContent(request.status === 'success' ? request.data : null, range)
  const selected = calendar.activities.find((activity) => activity.key === selectedKey)
  const changeMonth = (value) => {
    setSelectedKey(null)
    setMonth(value)
  }

  return (
    <div className="calendar-page">
      <div className="calendar-controls">
        <button className="simple-button" type="button" onClick={() => changeMonth(today.slice(0, 7))}>Hoy</button>
        <div className="calendar-month-navigation">
          <button type="button" onClick={() => changeMonth(addMonths(month, -1))} aria-label="Mes anterior"><ChevronLeft aria-hidden="true" /></button>
          <strong>{formatMonthTitle(month)}</strong>
          <button type="button" onClick={() => changeMonth(addMonths(month, 1))} aria-label="Mes siguiente"><ChevronRight aria-hidden="true" /></button>
        </div>
      </div>

      {(request.status === 'loading' || calendar.loading) && !calendar.activities.length && <p>Cargando...</p>}
      {request.status === 'error' && <p>No se pudo cargar.</p>}
      {calendar.error && <p>No se pudieron cargar las actividades del CVI.</p>}
      {(calendar.activities.length > 0 || (request.status === 'success' && !calendar.loading)) && (
        <>
          <DesktopCalendar days={days} month={month} activities={calendar.activities} today={today} onSelect={setSelectedKey} />
          <MobileCalendar days={days} month={month} activities={calendar.activities} onSelect={setSelectedKey} />
        </>
      )}
      {selected && <ActivityDetails activity={selected} onClose={() => setSelectedKey(null)} />}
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
