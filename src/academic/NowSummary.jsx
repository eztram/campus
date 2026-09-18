import { arrayData } from './data.js'
import { clockMinutes, formatDateTime, minutesInTimeZone } from './dates.js'

export default function NowSummary({ request }) {
  if (request.status === 'loading') return <p>Cargando...</p>
  if (request.status === 'error') return <p>No se pudo cargar.</p>

  const data = request.data ?? {}
  const classes = arrayData(data.today_classes)
  const currentMinutes = minutesInTimeZone(data.generated_at ?? new Date())
  const current = data.current_class ?? classes.find((item) => {
    const start = clockMinutes(item.starts_at)
    const end = clockMinutes(item.ends_at)
    return start !== null && end !== null && currentMinutes !== null && currentMinutes >= start && currentMinutes < end
  })
  const next = data.next_class ?? classes.find((item) => {
    const start = clockMinutes(item.starts_at)
    return start !== null && currentMinutes !== null && start > currentMinutes
  }) ?? arrayData(data.upcoming_assignments)[0] ?? arrayData(data.upcoming)[0] ?? arrayData(data.nearby_events)[0]

  return (
    <div className="now-grid">
      <section className="plain-box">
        <p className="label">Ahora</p>
        {current ? (
          <>
            <h2>{current.subject?.name ?? current.title ?? 'Actividad'}</h2>
            {current.starts_at && current.ends_at && <p>{current.starts_at} — {current.ends_at}</p>}
            {!current.starts_at && current.ends_at && <p>Hasta {current.ends_at}</p>}
            {(current.classroom ?? current.location) && <p>{current.classroom ?? current.location}</p>}
          </>
        ) : <p>Sin actividad ahora</p>}
      </section>
      <section className="plain-box">
        <p className="label">Próximo</p>
        {next ? (
          <>
            <h2>{next.subject?.name ?? next.title ?? 'Actividad'}</h2>
            {(next.starts_at || next.due_at || next.at) && <p>{next.starts_at ?? formatDateTime(next.due_at ?? next.at)}</p>}
            {(next.classroom ?? next.location) && <p>{next.classroom ?? next.location}</p>}
          </>
        ) : <p>Sin actividades próximas.</p>}
      </section>
    </div>
  )
}
