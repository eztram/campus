import { Link } from 'react-router-dom'
import { clockMinutes } from './dates.js'
import { groupConsecutiveSchedule, scheduleTemporalState } from './data.js'

function clockLabel(value) {
  const match = String(value ?? '').match(/^(\d{1,2}):(\d{2})/)
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : value ?? ''
}

function ScheduleRow({ item, temporalState, next }) {
  const location = item.classroom ?? item.location
  const subjectId = item.subject_id ?? item.subject?.id
  const content = (
    <div className="schedule-content">
      {item.status === 'cancelled' && <p className="label">Cancelada</p>}
      {temporalState === 'current' && <p className="label schedule-state-label">Ahora</p>}
      {next && <p className="label schedule-state-label">Próxima</p>}
      <h3>{item.visualTitle}</h3>
      {item.visualDetail && <p className="schedule-detail">{item.visualDetail}</p>}
      {location && <p>{location}</p>}
    </div>
  )

  return (
    <article className={`schedule-row temporal-${temporalState} ${next ? 'temporal-next' : ''} ${item.status === 'cancelled' ? 'cancelled' : ''}`}>
      <time className="schedule-time">
        <strong>{clockLabel(item.starts_at)}</strong>
        {item.ends_at && <span>– {clockLabel(item.ends_at)}</span>}
      </time>
      {subjectId
        ? <Link className="schedule-subject-link" to={`/asignaciones?subject=${encodeURIComponent(subjectId)}`}>{content}</Link>
        : content}
    </article>
  )
}

export default function ScheduleList({ schedule = [], date, now = new Date(), compact = false }) {
  const classes = groupConsecutiveSchedule(schedule)
  if (!classes.length) return <p>No hay clases para este día.</p>
  const states = classes.map((item) => scheduleTemporalState(item, date, now))
  const nextIndex = states.findIndex((state) => state === 'future')

  return (
    <div className={compact ? 'schedule-list schedule-list-compact' : 'schedule-list'}>
      {classes.map((item, index) => (
        <div className="schedule-row-wrapper" key={`schedule-${item.id ?? `${clockMinutes(item.starts_at)}-${index}`}`}>
          <ScheduleRow item={item} temporalState={states[index]} next={index === nextIndex} />
        </div>
      ))}
    </div>
  )
}
