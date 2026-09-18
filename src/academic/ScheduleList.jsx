import { clockMinutes, formatTime, minutesInTimeZone } from './dates.js'
import { groupConsecutiveSchedule, TYPE_LABELS } from './data.js'

function ScheduleRow({ item }) {
  const location = item.classroom ?? item.location

  return (
    <article className={`schedule-row ${item.status === 'cancelled' ? 'cancelled' : ''}`}>
      <p className="schedule-time">{item.starts_at ?? ''}</p>
      <div>
        {item.status === 'cancelled' && <p className="label">Cancelada</p>}
        <h3>{item.visualTitle}</h3>
        {item.visualDetail && <p className="schedule-detail">{item.visualDetail}</p>}
        {(item.starts_at || item.ends_at) && <p>{item.starts_at}{item.ends_at ? ` — ${item.ends_at}` : ''}</p>}
        {location && <p>{location}</p>}
      </div>
    </article>
  )
}

function ActivityRow({ activity }) {
  const label = activity.kind === 'assignment'
    ? TYPE_LABELS[activity.type] ?? 'Entrega'
    : TYPE_LABELS[activity.type] ?? 'Evento'

  return (
    <article className="schedule-row activity-row">
      <p className="schedule-time">{formatTime(activity.at)}</p>
      <div>
        <p className="label">{label}</p>
        <h3>{activity.title}</h3>
        {activity.subject?.name && <p>{activity.subject.name}</p>}
        {activity.location && <p>{activity.location}</p>}
      </div>
    </article>
  )
}

export default function ScheduleList({ schedule = [], activities = [] }) {
  const classes = groupConsecutiveSchedule(schedule)
  if (!classes.length && !activities.length) return <p>No hay clases para este día.</p>

  const rows = [
    ...classes.map((item, index) => ({
      key: `schedule-${item.id ?? `${item.starts_at}-${index}`}`,
      order: clockMinutes(item.starts_at) ?? Number.MAX_SAFE_INTEGER,
      content: <ScheduleRow item={item} />,
    })),
    ...activities.map((activity) => ({
      key: `${activity.kind}-${activity.id}`,
      order: minutesInTimeZone(activity.at) ?? Number.MAX_SAFE_INTEGER,
      content: <ActivityRow activity={activity} />,
    })),
  ].sort((left, right) => left.order - right.order)

  return (
    <div className="schedule-list">
      {rows.map((row) => <div className="schedule-row-wrapper" key={row.key}>{row.content}</div>)}
    </div>
  )
}
