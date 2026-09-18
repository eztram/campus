import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getAcademicNow, getAssignments } from '../api.js'
import { arrayData } from '../academic/data.js'
import { addDays, dateKey, dateKeyFromInstant } from '../academic/dates.js'
import NowSummary from '../academic/NowSummary.jsx'
import { useAccount } from '../account/AccountContext.jsx'
import { useAssignmentProgress } from '../account/useAssignmentProgress.js'
import InstallElo from '../components/InstallElo.jsx'
import NotificationTeaser from '../components/NotificationTeaser.jsx'
import { useRequest } from '../hooks.js'

function firstName(user) {
  const name = user?.name ?? user?.display_name ?? user?.displayName ?? ''
  return name.trim().split(/\s+/)[0] || 'estudiante'
}

export default function HomePage() {
  const account = useAccount()
  const nowRequest = useRequest(getAcademicNow, [])
  const assignmentsRequest = useRequest((signal) => getAssignments({}, signal), [])
  const assignments = assignmentsRequest.status === 'success' ? arrayData(assignmentsRequest.data) : []
  const progress = useAssignmentProgress(assignments.map((assignment) => assignment.id))
  const pending = assignments.filter((assignment) => assignment.status === 'pending' && !progress.progress.get(assignment.id)?.completed)
  const tomorrow = addDays(dateKey(), 1)
  const dueTomorrow = pending.filter((assignment) => dateKeyFromInstant(assignment.due_at) === tomorrow).length

  useEffect(() => { document.title = 'ELO' }, [])

  return (
    <main className="page home-page">
      <header className="home-header">
        <h1>ELO</h1>
        <p>Hola, {firstName(account.user)}</p>
      </header>

      <section className="home-section">
        <NowSummary request={nowRequest} />
      </section>

      <section className="home-section home-tasks-summary">
        <div>
          <p className="label">Tareas</p>
          {assignmentsRequest.status === 'loading' && <p>Cargando...</p>}
          {assignmentsRequest.status === 'error' && <p>No se pudo cargar.</p>}
          {assignmentsRequest.status === 'success' && (
            <>
              <strong>{pending.length} pendientes</strong>
              <span>{dueTomorrow} {dueTomorrow === 1 ? 'vence' : 'vencen'} mañana</span>
            </>
          )}
        </div>
        <Link className="simple-button" to="/asignaciones">Ver tareas</Link>
      </section>

      <section className="home-section home-more">
        <h2>Más</h2>
        <div className="box-list">
          <Link className="box-link" to="/galeria">Galería</Link>
          <Link className="box-link" to="/transparencia">Transparencia</Link>
          <Link className="box-link" to="/notificaciones">Notificaciones</Link>
        </div>
        <InstallElo compact />
        <NotificationTeaser />
      </section>
    </main>
  )
}
