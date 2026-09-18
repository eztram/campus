import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { clockMinutes } from './dates.js'
import {
  groupConsecutiveSchedule,
  isNonSubjectScheduleBlock,
  isSchedulePause,
  scheduleTemporalState,
  subjectSlug,
} from './data.js'

function clockLabel(value) {
  const match = String(value ?? '').match(/^(\d{1,2}):(\d{2})/)
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : value ?? ''
}

function ScheduleRow({ item, temporalState, next }) {
  const location = item.classroom ?? item.location
  const subjectId = item.subject_id ?? item.subject?.id
  const isPause = isSchedulePause(item)
  const isSubject = Boolean(subjectId) && !isNonSubjectScheduleBlock(item)
  const subjectKey = subjectSlug(item.subject ?? {
    display_name: item.visualTitle,
    detail: item.visualDetail,
  }) || subjectId
  const content = (
    <div className="schedule-content">
      <div className="schedule-title-line">
        <h3>{item.visualTitle}</h3>
        {item.status === 'cancelled' && <span className="label">Cancelada</span>}
        {temporalState === 'current' && <span className="label schedule-state-label">Ahora</span>}
        {next && <span className="label schedule-state-label">Próxima</span>}
      </div>
      {item.visualDetail && <p className="schedule-detail">{item.visualDetail}</p>}
      {location && <p>{location}</p>}
      <p className="schedule-range">{clockLabel(item.starts_at)}{item.ends_at ? ` – ${clockLabel(item.ends_at)}` : ''}</p>
      {isSubject && <ChevronRight className="schedule-chevron" aria-hidden="true" />}
    </div>
  )

  return (
    <article className={`schedule-row temporal-${temporalState} ${next ? 'temporal-next' : ''} ${isPause ? 'schedule-pause' : ''} ${item.status === 'cancelled' ? 'cancelled' : ''}`}>
      <time className="schedule-time" dateTime={item.starts_at}>
        <strong>{clockLabel(item.starts_at)}</strong>
      </time>
      {isSubject
        ? <Link className="schedule-subject-link" to={`/asignaciones?subject=${encodeURIComponent(subjectKey)}`}>{content}</Link>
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
