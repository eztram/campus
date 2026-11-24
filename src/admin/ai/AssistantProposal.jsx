import { useState } from 'react'
import { ADMIN_MESSAGES, adminErrorMessage } from '../errors.js'
import { Sheet } from '../ui.jsx'
import { TYPE_LABEL, formatDue } from '../assignments/model.js'
import { adminChat, applyChangeSet, discardChangeSet } from './api.js'
import { AttachButton, AttachmentList, readyUploads, useAttachments } from './attachments.jsx'
import { AI_MESSAGES, changeLabel, createdAssignmentId, normalizeAdminReply } from './model.js'

function ProposalChange({ change, subjects, timeZone }) {
  const rows = [
    ['Materia', subjects.find((subject) => subject.id === change.subjectId)?.label],
    ['Título', change.title],
    ['Entrega', change.dueAt ? formatDue(change.dueAt, timeZone) : null],
    ['Tipo', TYPE_LABEL[change.type]],
    ['Descripción', change.description],
  ].filter(([, value]) => value)
  return (
    <div className="proposal-change">
      <p className="proposal-change-kind">{changeLabel(change)}</p>
      <dl>
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </div>
  )
}

/** "Crear con Asistente": generate a proposal, review it, then apply or discard. */
export function CreateWithAssistantSheet({
  courseId,
  subjects,
  timeZone,
  onClose,
  onApplied,
  canAttach = false,
  chat = adminChat,
  apply = applyChangeSet,
  discard = discardChangeSet,
  upload,
}) {
  const attachments = useAttachments(courseId, upload)
  const [prompt, setPrompt] = useState('')
  const [reply, setReply] = useState(null)
  const [state, setState] = useState('idle')
  const [error, setError] = useState('')
  const proposal = reply?.proposal

  async function generate(event) {
    event.preventDefault()
    if (!prompt.trim() || state === 'generating' || attachments.uploading) return
    setState('generating')
    setError('')
    setReply(null)
    try {
      const next = normalizeAdminReply(await chat(courseId, prompt.trim(), undefined, readyUploads(attachments.items)))
      if (next.deniedPermissions.length) {
        setError(ADMIN_MESSAGES.applyDenied)
        setState('idle')
        return
      }
      if (next.retryable) {
        setError(ADMIN_MESSAGES.assistantUnavailable)
        setState('idle')
        return
      }
      setReply(next)
      setState('ready')
    } catch (caught) {
      setError(adminErrorMessage(caught, { assistant: true }))
      setState('idle')
    }
  }

  async function decide(action) {
    setState('working')
    setError('')
    try {
      if (action === 'apply') {
        onApplied(createdAssignmentId(await apply(courseId, proposal.id)))
      } else {
        await discard(courseId, proposal.id)
        setReply(null)
        setState('idle')
      }
    } catch (caught) {
      setError(adminErrorMessage(caught))
      setState('ready')
    }
  }

  const busy = state === 'generating' || state === 'working'

  return (
    <Sheet title="Crear con Asistente" onClose={onClose}>
      <form className="admin-form" onSubmit={generate}>
        <label className="visually-hidden" htmlFor="ai-prompt">Qué asignación necesitas</label>
        <textarea
          id="ai-prompt"
          rows={3}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Pon una tarea de Sociales para la próxima clase: leer páginas 30 a 35."
        />
        {canAttach && (
          <div className="ai-sheet-attachments">
            <div className="ai-sheet-attach-row">
              <AttachButton attachments={attachments} disabled={busy} />
              <span className="admin-field-hint">{attachments.uploading ? 'Subiendo archivos…' : AI_MESSAGES.fileHint}</span>
            </div>
            <AttachmentList items={attachments.items} onRemove={attachments.remove} disabled={state === 'generating'} />
            {attachments.error && <p className="admin-form-error" role="alert">{attachments.error}</p>}
          </div>
        )}
        <button type="submit" className="admin-button" disabled={!prompt.trim() || busy || attachments.uploading}>
          {state === 'generating' ? 'Generando…' : 'Generar propuesta'}
        </button>
      </form>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      {reply && !proposal && <p className="admin-muted" role="status">{reply.message}</p>}
      {proposal && (
        <div className="proposal-card">
          <p className="label">Propuesta</p>
          {reply.message && <p className="admin-muted">{reply.message}</p>}
          {proposal.changes.map((change) => <ProposalChange key={change.id} change={change} subjects={subjects} timeZone={timeZone} />)}
          <div className="proposal-actions">
            <button type="button" className="admin-button admin-button-secondary" disabled={state === 'working'} onClick={() => decide('discard')}>
              Descartar
            </button>
            <button
              type="button"
              className="admin-button"
              disabled={state === 'working' || proposal.status !== 'pending'}
              onClick={() => decide('apply')}
            >
              Aplicar
            </button>
          </div>
          {proposal.status !== 'pending' && <p className="admin-muted">{AI_MESSAGES.needsData}</p>}
        </div>
      )}
    </Sheet>
  )
}
