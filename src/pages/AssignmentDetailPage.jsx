import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getAssignment } from '../api.js'
import { formatDate, formatTime, isOverdue } from '../academic/dates.js'
import { STATUS_LABELS, TYPE_LABELS, URGENCY_LABELS } from '../academic/data.js'
import { useRequest } from '../hooks.js'
import AssignmentResources from '../academic/AssignmentResources.jsx'

function Field({ label, children }) {
  if (children === null || children === undefined || children === '') return null
  return <section className="detail-field"><h2>{label}</h2><p>{children}</p></section>
}

export default function AssignmentDetailPage() {
  const { id } = useParams()
  const request = useRequest((signal) => getAssignment(id, signal), [id])
  const assignment = request.data
  useEffect(() => {
    document.title = assignment?.title ? `${assignment.title} — ELO` : 'Asignación — ELO'
  }, [assignment?.title])

  return (
    <main className="page academic-page detail-page">
      <Link className="back-link" to="/asignaciones" aria-label="Volver">←</Link>
      {request.status === 'loading' && <p>Cargando...</p>}
      {request.status === 'error' && <p>{request.error?.status === 404 ? 'No encontrado.' : 'No se pudo cargar.'}</p>}
      {request.status === 'success' && assignment && (
        <>
          {assignment.subject?.name && <p className="detail-subject label">{assignment.subject.name}</p>}
          <h1>{assignment.title}</h1>
          {assignment.description && <p className="detail-description">{assignment.description}</p>}
          <div className="detail-fields">
            {assignment.due_at && (
              <Field label={isOverdue(assignment) ? 'Venció' : 'Entrega'}>
                <time dateTime={assignment.due_at}>{formatDate(assignment.due_at, { long: true, year: true })}<br />{formatTime(assignment.due_at)}</time>
              </Field>
            )}
            <Field label="Tipo">{TYPE_LABELS[assignment.type] ?? assignment.type}</Field>
            {assignment.estimated_minutes != null && <Field label="Tiempo estimado">{assignment.estimated_minutes} minutos</Field>}
            {assignment.importance != null && <Field label="Importancia">{assignment.importance} / 5</Field>}
            <Field label="Estado">{isOverdue(assignment) ? 'Vencida' : STATUS_LABELS[assignment.status] ?? assignment.status}</Field>
            <Field label="Urgencia">{URGENCY_LABELS[assignment.urgency_level] ?? assignment.urgency_level}</Field>
          </div>
          <AssignmentResources assignment={assignment} />
        </>
      )}
    </main>
  )
}
