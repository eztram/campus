import { useState } from 'react'
import { Send } from 'lucide-react'
import { useCampus } from '../../account/CampusContext.jsx'
import { useOnlineStatus } from '../../hooks.js'
import { DashLink } from '../AdminLayout.jsx'
import { canAttachFiles } from '../assignments/model.js'
import { ADMIN_MESSAGES, adminErrorMessage } from '../errors.js'
import { PERMISSIONS } from '../permissions.js'
import { AdminPage, ErrorNotice, Notice, Skeleton } from '../ui.jsx'
import { useAdminRequest } from '../useAdminRequest.js'
import { adminChat, applyChangeSet, discardChangeSet, getCourseSettings, updateCourseSettings } from './api.js'
import { AttachButton, AttachmentList, readyUploads, useAttachments } from './attachments.jsx'
import { AI_MESSAGES, aiStatusLabel, allowedLabel, changeLabel, normalizeAdminReply, settingPatch } from './model.js'

function Switch({ label, checked, disabled, onChange, description }) {
  return (
    <div className="admin-switch-row">
      <div>
        <span>{label}</span>
        {description && <small>{description}</small>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`admin-switch${checked ? ' on' : ''}`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span>{checked ? 'ON' : 'OFF'}</span>
      </button>
    </div>
  )
}

export function AiSettings({ settings, canManage, saving, error, onToggle }) {
  return (
    <section className="admin-section" aria-labelledby="ai-settings-title">
      <h2 id="ai-settings-title" className="label">Asistente de Campus</h2>
      {!canManage && (
        <dl className="admin-definition">
          <div><dt>Estado</dt><dd>{aiStatusLabel(settings)}</dd></div>
          <div><dt>Miembros</dt><dd>{allowedLabel(settings.aiMembersEnabled)}</dd></div>
          <div><dt>Administradores</dt><dd>{allowedLabel(settings.aiAdminEnabled)}</dd></div>
        </dl>
      )}
      {canManage && (
        <div className="admin-switches">
          {!settings.platformAI && <Notice>La IA no está disponible para esta organización.</Notice>}
          <Switch
            label="IA"
            checked={settings.aiEnabled}
            disabled={saving || !settings.platformAI}
            onChange={(value) => onToggle('aiEnabled', value)}
          />
          <Switch
            label="Permitir a miembros"
            description="Los estudiantes pueden preguntar sobre su curso."
            checked={settings.aiMembersEnabled}
            disabled={saving || !settings.aiEnabled || !settings.platformAI}
            onChange={(value) => onToggle('aiMembersEnabled', value)}
          />
          <Switch
            label="Permitir IA administrativa"
            description="Propone cambios que siempre debes aprobar."
            checked={settings.aiAdminEnabled}
            disabled={saving || !settings.aiEnabled || !settings.platformAI}
            onChange={(value) => onToggle('aiAdminEnabled', value)}
          />
        </div>
      )}
      {error && <p className="admin-form-error" role="alert">{error}</p>}
    </section>
  )
}

export function ProposalCard({ proposal, state, onApply, onDiscard }) {
  const finished = state === 'applied' || state === 'discarded'
  return (
    <div className={`proposal-card${state === 'applied' ? ' is-applied' : ''}`}>
      <p className="label">{state === 'applied' ? 'Aplicado' : state === 'discarded' ? 'Descartado' : 'Propuesta'}</p>
      <ul>
        {proposal.changes.map((change) => (
          <li key={change.id}><strong>{changeLabel(change)}</strong>{change.title && <span>{change.title}</span>}</li>
        ))}
      </ul>
      {!finished && (
        <div className="proposal-actions">
          <button type="button" className="admin-button admin-button-secondary" disabled={state === 'working'} onClick={onDiscard}>Descartar</button>
          <button type="button" className="admin-button" disabled={state === 'working' || !proposal.id} onClick={onApply}>Aplicar</button>
        </div>
      )}
    </div>
  )
}

/** Admin chat: proposals are only applied after explicit confirmation. */
export function AdminAssistant({ courseId, canAttach }) {
  const online = useOnlineStatus()
  const attachments = useAttachments(courseId)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [conversationId, setConversationId] = useState(null)
  const patchMessage = (index, values) => setMessages((list) => list.map((item, position) => (position === index ? { ...item, ...values } : item)))

  async function send(event) {
    event.preventDefault()
    const message = text.trim()
    if (!message || sending || attachments.uploading) return
    const ready = attachments.items.filter((item) => item.status === 'ready')
    setText('')
    setSending(true)
    setMessages((list) => [...list, { role: 'user', text: message, files: ready.map((item) => item.filename) }])
    attachments.clear()
    try {
      const reply = normalizeAdminReply(await adminChat(courseId, message, conversationId, readyUploads(ready)))
      if (reply.conversationId) setConversationId(reply.conversationId)
      const denied = reply.deniedPermissions.length > 0
      setMessages((list) => [...list, {
        role: 'assistant',
        text: denied ? ADMIN_MESSAGES.applyDenied : reply.retryable ? ADMIN_MESSAGES.assistantUnavailable : reply.message,
        proposal: denied ? null : reply.proposal,
        state: 'pending',
      }])
    } catch (caught) {
      setMessages((list) => [...list, { role: 'assistant', text: adminErrorMessage(caught, { assistant: true }), error: true }])
    } finally {
      setSending(false)
    }
  }

  async function decide(index, proposal, action) {
    patchMessage(index, { state: 'working', note: '' })
    try {
      await (action === 'apply' ? applyChangeSet : discardChangeSet)(courseId, proposal.id)
      patchMessage(index, { state: action === 'apply' ? 'applied' : 'discarded' })
    } catch (caught) {
      patchMessage(index, { state: 'pending', note: adminErrorMessage(caught) })
    }
  }

  return (
    <section className="admin-section" aria-labelledby="admin-ai-title">
      <h2 id="admin-ai-title" className="label">IA administrativa</h2>
      <p className="admin-muted">Describe lo que necesitas. Nada se aplica sin tu confirmación.</p>
      <div className="assistant-log" aria-live="polite">
        {messages.map((message, index) => (
          <div key={index} className={`assistant-message ${message.role}${message.error ? ' error' : ''}`}>
            {message.text && <p>{message.text}</p>}
            {message.files?.length > 0 && (
              <AttachmentList items={message.files.map((filename, position) => ({ key: `${index}-${position}`, filename, status: 'ready' }))} />
            )}
            {message.proposal && (
              <ProposalCard
                proposal={message.proposal}
                state={message.state}
                onApply={() => decide(index, message.proposal, 'apply')}
                onDiscard={() => decide(index, message.proposal, 'discard')}
              />
            )}
            {message.note && <p className="admin-form-error" role="alert">{message.note}</p>}
          </div>
        ))}
      </div>
      {canAttach && <AttachmentList items={attachments.items} onRemove={attachments.remove} disabled={sending} />}
      {attachments.error && <p className="admin-form-error" role="alert">{attachments.error}</p>}
      <form className={`assistant-input${canAttach ? ' has-attach' : ''}`} onSubmit={send}>
        {canAttach && <AttachButton attachments={attachments} disabled={sending || !online} />}
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Ej.: crea una tarea de Física para el viernes"
          aria-label="Mensaje para la IA administrativa"
        />
        <button type="submit" disabled={sending || !text.trim() || attachments.uploading} aria-label="Enviar">
          <Send aria-hidden="true" />
        </button>
      </form>
      {canAttach && (
        <p className="admin-field-hint">{attachments.uploading ? 'Espera a que terminen de subir los archivos.' : AI_MESSAGES.fileHint}</p>
      )}
    </section>
  )
}

export function AiPage() {
  const { active, capabilities, refresh } = useCampus()
  const canView = capabilities.canAdmin(PERMISSIONS.SETTINGS_VIEW)
  const canManage = capabilities.canAdmin(PERMISSIONS.SETTINGS_MANAGE)
  const settings = useAdminRequest((signal) => getCourseSettings(active.courseId, signal), [active.courseId], { enabled: canView })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function toggle(key, value) {
    setSaving(true)
    setError('')
    try {
      settings.setData(await updateCourseSettings(active.courseId, settingPatch(key, value)))
      refresh()
    } catch (caught) {
      setError(adminErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminPage title="IA">
      {canView && settings.status === 'loading' && <Skeleton lines={3} label="Cargando configuración" />}
      {canView && settings.status === 'error' && <ErrorNotice error={settings.error} onRetry={settings.reload} />}
      {canView && settings.status === 'success' && (
        <AiSettings settings={settings.data} canManage={canManage} saving={saving} error={error} onToggle={toggle} />
      )}
      {capabilities.canUseAdminAI() && <AdminAssistant courseId={active.courseId} canAttach={canAttachFiles(capabilities)} />}
    </AdminPage>
  )
}

export function SettingsPage() {
  const { active, capabilities } = useCampus()
  const settings = useAdminRequest((signal) => getCourseSettings(active.courseId, signal), [active.courseId], {
    enabled: capabilities.canAdmin(PERMISSIONS.SETTINGS_VIEW),
  })
  return (
    <AdminPage title="Configuración">
      <dl className="admin-definition">
        <div><dt>Curso</dt><dd>{active.course.name}</dd></div>
        <div><dt>Moneda</dt><dd>{settings.data?.currency ?? capabilities.currency}</dd></div>
        <div><dt>Zona horaria</dt><dd>{capabilities.timezone}</dd></div>
      </dl>
      {settings.status === 'error' && <ErrorNotice error={settings.error} onRetry={settings.reload} />}
      <DashLink>Otros ajustes del curso siguen en Dash por ahora.</DashLink>
    </AdminPage>
  )
}
