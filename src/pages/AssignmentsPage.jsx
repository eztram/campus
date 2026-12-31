import { useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAcademicApi, useCourseCacheKey } from '../account/CampusContext.jsx'
import AssignmentCard from '../academic/AssignmentCard.jsx'
import { formatMonthGroup, monthGroup } from '../academic/dates.js'
import { arrayData, STATUS_LABELS, subjectForFilter, subjectSlug, subjectVisualName, TYPE_LABELS } from '../academic/data.js'
import { useCachedRequest } from '../hooks.js'
import { personalAssignments } from '../account/progress.js'
import { useAssignmentProgress } from '../account/useAssignmentProgress.js'
import { assignmentKey, assignmentsInView, isExternalAssignment, mergeAssignments } from '../external/content.js'
import { useExternal } from '../external/useExternal.js'

const VIEWS = new Set(['pending', 'overdue', 'completed', 'history'])

export function assignmentViewUrl(view, subjectFilter = '', selectedSubject = null) {
  const next = new URLSearchParams({ view })
  if (subjectFilter) next.set('subject', selectedSubject ? subjectSlug(selectedSubject) : subjectFilter)
  return `/asignaciones?${next.toString()}`
}

function readableSubjectFilter(value) {
  if (!value || /^[0-9a-f-]{36}$/i.test(value)) return 'Cargando materia…'
  const label = value.replace(/-/g, ' ')
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function AssignmentFilters({ parameters, onApply, subjects }) {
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
            {subjects.map((subject) => (
              <option key={subject.id} value={subjectSlug(subject)}>{subjectVisualName(subject)}</option>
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

function HistoryList({ assignments, renderCard }) {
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
        {items.map((assignment) => renderCard(assignment, true))}
      </div>
    </section>
  ))
}

export default function AssignmentsPage() {
  useEffect(() => {
    document.title = 'Asignaciones — eztram Campus'
  }, [])
  const [parameters, setParameters] = useSearchParams()
  const requestedView = parameters.get('view') ?? 'pending'
  const view = VIEWS.has(requestedView) ? requestedView : 'pending'
  const subjectFilter = parameters.get('subject') ?? ''
  const academic = useAcademicApi()
  const cacheScope = useCourseCacheKey()
  const subjectsRequest = useCachedRequest(`subjects:${cacheScope}`, academic.subjects, [academic, cacheScope])
  const subjects = subjectsRequest.status === 'success' ? arrayData(subjectsRequest.data) : []
  const selectedSubject = subjectForFilter(subjects, subjectFilter)
  const resolvedSubjectId = selectedSubject?.id ?? (/^[0-9a-f-]{36}$/i.test(subjectFilter) ? subjectFilter : '')
  const filterKey = ['status', 'type', 'from', 'to'].map((key) => `${key}=${parameters.get(key) ?? ''}`).join('&')
  const requestKey = `${filterKey}&subject=${resolvedSubjectId}&subjects=${subjectsRequest.status}`
  const filters = useMemo(() => Object.fromEntries(
    ['status', 'type', 'from', 'to'].map((key) => [key, parameters.get(key) ?? '']),
  ), [filterKey])
  const listKey = subjectFilter || Object.values(filters).some(Boolean)
    ? 'assignments:' + cacheScope + ':' + requestKey
    : 'home-assignments:' + cacheScope
  const request = useCachedRequest(listKey, (signal) => {
    if (subjectFilter && !resolvedSubjectId) return Promise.resolve([])
    return academic.assignments({ ...filters, subject: resolvedSubjectId }, signal)
  }, [requestKey, listKey])
  const publicAssignments = request.status === 'success' ? arrayData(request.data) : []
  const progressState = useAssignmentProgress(publicAssignments.map((assignment) => assignment.id))
  const externalRequest = useExternal('assignments', { enabled: view !== 'completed' })
  const now = new Date()
  const native = personalAssignments(publicAssignments, view, progressState.progress, now, true)
  const external = subjectFilter && !resolvedSubjectId ? [] : assignmentsInView(
    externalRequest.data ?? [], view, { ...filters, subjectId: resolvedSubjectId }, now,
  )
  const assignments = external.length ? mergeAssignments(native, external, { descending: view === 'history' }) : native
  const loading = request.status === 'loading' || externalRequest.status === 'loading'

  useEffect(() => {
    if (!selectedSubject || subjectFilter !== selectedSubject.id) return
    const slug = subjectSlug(selectedSubject)
    if (!slug || slug === subjectFilter) return
    const next = new URLSearchParams(parameters)
    next.set('subject', slug)
    setParameters(next, { replace: true })
  }, [parameters, selectedSubject, setParameters, subjectFilter])

  function applyFilters(values) {
    const next = new URLSearchParams({ view: 'history' })
    Object.entries(values).forEach(([key, value]) => { if (value) next.set(key, value) })
    setParameters(next)
  }

  function viewUrl(nextView) {
    return assignmentViewUrl(nextView, subjectFilter, selectedSubject)
  }

  const emptyMessage = view === 'pending'
    ? 'No hay asignaciones pendientes.'
    : view === 'overdue' ? 'No hay asignaciones vencidas.'
      : view === 'completed' ? 'No hay asignaciones realizadas.' : 'No hay asignaciones.'

  function card(assignment, showStatus = false) {
    const external = isExternalAssignment(assignment)
    return (
      <AssignmentCard
        key={assignmentKey(assignment)}
        assignment={assignment}
        showStatus={showStatus}
        showProgress={!external && (!showStatus || progressState.authenticated)}
        personalProgress={external ? null : progressState.progress.get(assignment.id)}
        progressDisabled={!external && progressState.loading}
        onToggleProgress={progressState.toggle}
      />
    )
  }

  return (
    <main className="page academic-page">
      <Link className="back-link" to="/inicio" aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
      <h1>Asignaciones</h1>
      <nav className="assignment-tabs" aria-label="Vistas de asignaciones">
        <Link className={view === 'pending' ? 'selected' : ''} to={viewUrl('pending')}>Pendientes</Link>
        <Link className={view === 'overdue' ? 'selected' : ''} to={viewUrl('overdue')}>Vencidas</Link>
        <Link className={view === 'completed' ? 'selected' : ''} to={viewUrl('completed')}>Realizadas</Link>
        <Link className={view === 'history' ? 'selected' : ''} to={viewUrl('history')}>Historial</Link>
      </nav>

      {subjectFilter && (
        <div className="active-subject-filter" role="status">
          <span><small>Materia</small><strong>{selectedSubject ? subjectVisualName(selectedSubject) : readableSubjectFilter(subjectFilter)}</strong></span>
          <Link to={`/asignaciones?view=${view}`}>Quitar filtro</Link>
        </div>
      )}
      {selectedSubject && <Link className="simple-button" to={`/materias/${encodeURIComponent(subjectSlug(selectedSubject))}`}>Ver materia</Link>}

      {view === 'history' && <AssignmentFilters parameters={parameters} onApply={applyFilters} subjects={subjects} />}
      {request.cached && request.error && <p className="offline-label" role="status">Última lista guardada en este dispositivo</p>}
      {progressState.message && (
        <div className="account-inline-message" role="status">
          <p>{progressState.message}</p>
        </div>
      )}
      {loading && !assignments.length && <p>Cargando...</p>}
      {request.status === 'error' && <p>No se pudo cargar.</p>}
      {externalRequest.status === 'error' && externalRequest.error?.code !== 'feature_disabled' && <p>No se pudieron cargar las tareas del CVI.</p>}
      {!loading && request.status === 'success' && !assignments.length && <p>{emptyMessage}</p>}
      {assignments.length > 0 && (
        view === 'history'
          ? <HistoryList assignments={assignments} renderCard={card} />
          : <div className="assignment-list">{assignments.map((assignment) => card(assignment))}</div>
      )}
    </main>
  )
}
