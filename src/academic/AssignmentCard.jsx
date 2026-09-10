import { Link } from 'react-router-dom'
import { formatDateTime, isOverdue, relativeDue } from './dates.js'
import { TYPE_LABELS, URGENCY_LABELS, visualStatus } from './data.js'

export default function AssignmentCard({ assignment, showStatus = false }) {
  const overdue = isOverdue(assignment)
  const urgency = URGENCY_LABELS[assignment.urgency_level] ?? assignment.urgency_level

  return (
    <Link className="assignment-card" to={`/asignaciones/${assignment.id}`}>
      <p className="label">{assignment.subject?.name ?? TYPE_LABELS[assignment.type] ?? 'Asignación'}</p>
      <h2>{assignment.title}</h2>
      {assignment.due_at && (
        <>
          <time dateTime={assignment.due_at}>{formatDateTime(assignment.due_at)}</time>
          <p>{relativeDue(assignment.due_at)}</p>
        </>
      )}
      {assignment.estimated_minutes != null && <p>{assignment.estimated_minutes} min</p>}
      <div className="assignment-labels">
        {showStatus && <span className="text-tag">{visualStatus(assignment)}</span>}
        {!overdue && urgency && <span className="text-tag">{urgency}</span>}
      </div>
    </Link>
  )
}
