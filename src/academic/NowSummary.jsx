import { currentAndNextSchedule, normalizeScheduleItem, scheduleItems } from './data.js'
import { dateKey, formatDateTime } from './dates.js'

export default function NowSummary({ request, now = new Date() }) {
  if (request.status === 'loading') return <p>Cargando...</p>
  if (request.status === 'error') return <p>No se pudo cargar.</p>

  const data = request.data ?? {}
  const classes = scheduleItems(data.today_classes)
  const detected = currentAndNextSchedule(classes, dateKey(now), now)
  const currentSource = classes.length ? detected.current : data.current_class
  const nextSource = classes.length ? detected.next : data.next_class
  const current = currentSource ? normalizeScheduleItem(currentSource) : null
  const next = nextSource ? normalizeScheduleItem(nextSource) : null

  return (
    <div className="now-grid">
      <section className="plain-box">
        <p className="label">Ahora</p>
        {current ? (
          <>
            <h2>{current.visualTitle}</h2>
            {current.visualDetail && <p>{current.visualDetail}</p>}
            {current.starts_at && current.ends_at && <p>{current.starts_at} — {current.ends_at}</p>}
            {!current.starts_at && current.ends_at && <p>Hasta {current.ends_at}</p>}
            {(current.classroom ?? current.location) && <p>{current.classroom ?? current.location}</p>}
          </>
        ) : <p>{detected.finished ? 'Jornada terminada.' : 'Sin clase ahora.'}</p>}
      </section>
      <section className="plain-box">
        <p className="label">Próximo</p>
        {next ? (
          <>
            <h2>{next.visualTitle}</h2>
            {next.visualDetail && <p>{next.visualDetail}</p>}
            {(next.starts_at || next.due_at || next.at) && <p>{next.starts_at ?? formatDateTime(next.due_at ?? next.at)}</p>}
            {(next.classroom ?? next.location) && <p>{next.classroom ?? next.location}</p>}
          </>
        ) : <p>Sin próximas clases.</p>}
      </section>
    </div>
  )
}
