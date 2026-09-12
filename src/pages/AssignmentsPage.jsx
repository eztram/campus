import { useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getAssignments, getSubjects } from '../api.js'
import AssignmentCard from '../academic/AssignmentCard.jsx'
import { formatMonthGroup, monthGroup } from '../academic/dates.js'
import { arrayData, STATUS_LABELS, TYPE_LABELS } from '../academic/data.js'
import { useRequest } from '../hooks.js'
import { useAccount } from '../account/AccountContext.jsx'
import LoginButton from '../account/LoginButton.jsx'
import LoginPrompt from '../account/LoginPrompt.jsx'
import { personalAssignments } from '../account/progress.js'
import { useAssignmentProgress } from '../account/useAssignmentProgress.js'

const PUBLIC_VIEWS = new Set(['pending', 'overdue', 'history'])
const ACCOUNT_VIEWS = new Set([...PUBLIC_VIEWS, 'completed'])

function AssignmentFilters({ parameters, onApply }) {
  const subjects = useRequest(getSubjects, [])

  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onApply(Object.fromEntries(form.entries()))
  }

  return (
    <details className="filters">
      <summary>Filtrar</summary>
      <form key={parameters.toString()} onSubmit={submit}>
        <label>Materia
          <select name="subject" defaultValue={parameters.get('subject') ?? ''}>
            <option value="">Todas</option>
            {subjects.status === 'success' && arrayData(subjects.data).map((subject) => (
              <option key={subject.id} value={subject.id}>{subject.name}</option>
            ))}
          </select>
        </label>
        <label>Tipo
          <select name="type" defaultValue={parameters.get('type') ?? ''}>
            <option value="">Todos</option>
            {Object.entries(TYPE_LABELS).filter(([type]) => ['homework', 'exam', 'presentation', 'project', 'reading', 'other'].includes(type)).map(([type, label]) => (
              <option key={type} value={type}>{label}</option>
            ))}
          </select>
        </label>
        <label>Estado
          <select name="status" defaultValue={parameters.get('status') ?? ''}>
            <option value="">Todos</option>
            {Object.entries(STATUS_LABELS).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
          </select>
        </label>
        <label>Desde<input type="date" name="from" defaultValue={parameters.get('from') ?? ''} /></label>
        <label>Hasta<input type="date" name="to" defaultValue={parameters.get('to') ?? ''} /></label>
        <div className="filter-actions">
          <button className="simple-button" type="submit">Aplicar</button>
          <Link className="simple-button" to="/asignaciones?view=history">Limpiar</Link>
        </div>
      </form>
    </details>
  )
}

function HistoryList({ assignments, progressState }) {
  const groups = assignments.reduce((result, assignment) => {
    const month = monthGroup(assignment.due_at)
    const current = result.get(month) ?? []
    current.push(assignment)
    result.set(month, current)
    return result
  }, new Map())

  return [...groups].map(([month, items]) => (
    <section className="history-group" key={month}>
      <h2>{formatMonthGroup(month)}</h2>
      <div className="assignment-list">
        {items.map((assignment) => (
          <AssignmentCard
            key={assignment.id}
            assignment={assignment}
            showStatus
            showProgress={progressState.authenticated}
            personalProgress={progressState.progress.get(assignment.id)}
            progressDisabled={progressState.loading || progressState.saving.has(assignment.id)}
            onToggleProgress={progressState.toggle}
          />
        ))}
      </div>
    </section>
  ))
}

export default function AssignmentsPage() {
  useEffect(() => {
    document.title = 'Asignaciones — ELO'
  }, [])
  const [parameters, setParameters] = useSearchParams()
  const account = useAccount()
  const authenticated = account.status === 'authenticated'
  const requestedView = parameters.get('view') ?? 'pending'
  const views = authenticated ? ACCOUNT_VIEWS : PUBLIC_VIEWS
  const view = views.has(requestedView) ? requestedView : 'pending'
  const filterKey = ['subject', 'status', 'type', 'from', 'to'].map((key) => `${key}=${parameters.get(key) ?? ''}`).join('&')
  const filters = useMemo(() => Object.fromEntries(
    ['subject', 'status', 'type', 'from', 'to'].map((key) => [key, parameters.get(key) ?? '']),
  ), [filterKey])
  const request = useRequest((signal) => getAssignments(filters, signal), [filterKey])
  const publicAssignments = request.status === 'success' ? arrayData(request.data) : []
  const progressState = useAssignmentProgress(publicAssignments.map((assignment) => assignment.id))
  const assignments = personalAssignments(publicAssignments, view, progressState.progress, new Date(), authenticated)

  function applyFilters(values) {
    const next = new URLSearchParams({ view: 'history' })
    Object.entries(values).forEach(([key, value]) => { if (value) next.set(key, value) })
    setParameters(next)
  }

  const emptyMessage = view === 'pending'
    ? 'No hay asignaciones pendientes.'
    : view === 'overdue' ? 'No hay asignaciones vencidas.'
      : view === 'completed' ? 'No hay asignaciones realizadas.' : 'No hay asignaciones.'

  function card(assignment, showStatus = false) {
    return (
      <AssignmentCard
        key={assignment.id}
        assignment={assignment}
        showStatus={showStatus}
        showProgress={authenticated}
        personalProgress={progressState.progress.get(assignment.id)}
        progressDisabled={progressState.loading || progressState.saving.has(assignment.id)}
        onToggleProgress={progressState.toggle}
      />
    )
  }

  return (
    <main className="page academic-page">
      <Link className="back-link" to="/" aria-label="Volver">←</Link>
      <h1>Asignaciones</h1>
      {account.status === 'guest' && <LoginPrompt />}
      <nav className="assignment-tabs" aria-label="Vistas de asignaciones">
        <Link className={view === 'pending' ? 'selected' : ''} to="/asignaciones?view=pending">Pendientes</Link>
        <Link className={view === 'overdue' ? 'selected' : ''} to="/asignaciones?view=overdue">Vencidas</Link>
        {authenticated && <Link className={view === 'completed' ? 'selected' : ''} to="/asignaciones?view=completed">Realizadas</Link>}
        <Link className={view === 'history' ? 'selected' : ''} to="/asignaciones?view=history">Historial</Link>
      </nav>

      {view === 'history' && <AssignmentFilters parameters={parameters} onApply={applyFilters} />}
      {progressState.message && (
        <div className="account-inline-message" role="status">
          <p>{progressState.message}</p>
          {account.status === 'guest' && <LoginButton>Iniciar sesión</LoginButton>}
        </div>
      )}
      {request.status === 'loading' && <p>Cargando...</p>}
      {request.status === 'error' && <p>No se pudo cargar.</p>}
      {request.status === 'success' && !assignments.length && <p>{emptyMessage}</p>}
      {request.status === 'success' && assignments.length > 0 && (
        view === 'history'
          ? <HistoryList assignments={assignments} progressState={progressState} />
          : <div className="assignment-list">{assignments.map((assignment) => card(assignment))}</div>
      )}
    </main>
  )
}
