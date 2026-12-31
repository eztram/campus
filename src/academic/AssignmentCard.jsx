import { Link } from 'react-router-dom'
import { formatDateTime, isOverdue, relativeDue } from './dates.js'
import { subjectVisualName, TYPE_LABELS, URGENCY_LABELS, visualStatus } from './data.js'
import { resourcesOf } from './resources.js'
import { formatSecondsBeforeDue } from '../account/progress.js'
import { assignmentHref, CVI_LABEL, isExternalAssignment } from '../external/content.js'

export default function AssignmentCard({
  assignment,
  showStatus = false,
  personalProgress = null,
  showProgress = false,
  progressDisabled = false,
  onToggleProgress,
}) {
  const overdue = isOverdue(assignment)
  const urgency = URGENCY_LABELS[assignment.urgency_level] ?? assignment.urgency_level
  const resourceCount = resourcesOf(assignment).length || assignment.resource_count || assignment.resources_count || 0
  const completed = personalProgress?.completed === true
  const external = isExternalAssignment(assignment)
  const canMark = !external && showProgress && (assignment.status === 'pending' || completed)

  return (
    <article className="assignment-card">
      <div className="assignment-card-layout">
        {canMark && (
          <input
            className="progress-checkbox"
            type="checkbox"
            checked={completed}
            disabled={progressDisabled}
            aria-label={completed ? `Desmarcar ${assignment.title}` : `Marcar ${assignment.title} como realizada`}
            onChange={() => onToggleProgress?.(assignment.id)}
          />
        )}
        <Link className="assignment-card-link" to={assignmentHref(assignment)}>
          <p className="label">{assignment.subject ? subjectVisualName(assignment.subject) : TYPE_LABELS[assignment.type] ?? 'Asignación'}</p>
          <h2>{assignment.title}</h2>
          {assignment.description && <p className="assignment-excerpt">{assignment.description}</p>}
          {assignment.due_at && (
            <>
              <time dateTime={assignment.due_at}>{formatDateTime(assignment.due_at, { weekday: true, long: true })}</time>
              <p>{relativeDue(assignment.due_at)}</p>
            </>
          )}
          {assignment.estimated_minutes != null && <p>{assignment.estimated_minutes} min</p>}
          {resourceCount > 0 && <p>{resourceCount} {resourceCount === 1 ? 'material' : 'materiales'}</p>}
          {!external && completed && (
            <p className="personal-completion">
              <strong>✓ Realizada</strong>
              {Number.isFinite(personalProgress.seconds_before_due) && <span>{formatSecondsBeforeDue(personalProgress.seconds_before_due)} de la entrega</span>}
            </p>
          )}
          <div className="assignment-labels">
            {personalProgress?.optimistic && <span className="text-tag">Pendiente de sincronizar</span>}
            {external && <span className="text-tag">{CVI_LABEL}</span>}
            {!external && showStatus && <span className="text-tag">{visualStatus(assignment)}</span>}
            {!overdue && urgency && <span className="text-tag">{urgency}</span>}
          </div>
        </Link>
      </div>
    </article>
  )
}
