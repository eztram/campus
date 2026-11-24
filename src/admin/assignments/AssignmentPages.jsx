import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Bell, Ellipsis, ExternalLink, FileText, Link2, MessageSquareText, Paperclip, Pencil, Plus, Search, SquarePlay, Trash, X } from 'lucide-react'
import AssignmentResources from '../../academic/AssignmentResources.jsx'
import { assignmentResourceUrl, formatFileSize, isImageResource, resourceFormat, safeExternalUrl } from '../../academic/resources.js'
import { useCampus, useCourseCacheKey } from '../../account/CampusContext.jsx'
import { useCachedRequest, useOnlineStatus, useRequest } from '../../hooks.js'
import { invalidateCourseCaches } from '../../offline.js'
import { CreateWithAssistantSheet } from '../ai/AssistantProposal.jsx'
import { ADMIN_MESSAGES, adminErrorMessage } from '../errors.js'
import { AdminPage, ErrorNotice, Field, Notice, Sheet, Skeleton } from '../ui.jsx'
import { confirmDiscard, useUnsavedGuard } from '../unsaved.js'
import {
  addAssignmentResource,
  createAssignment,
  deleteAssignment,
  listAdminAssignments,
  listSubjectOptions,
  notifyCourse,
  removeAssignmentResource,
  updateAssignment,
  uploadAssignmentFile,
} from './api.js'
import {
  ASSIGNMENT_FILTERS,
  ASSIGNMENT_MESSAGES,
  ASSIGNMENT_TYPES,
  STATUS_LABEL,
  TYPE_LABEL,
  UPLOAD_EXTENSIONS,
  assignmentChanges,
  assignmentErrorMessage,
  assignmentForm,
  assignmentPayload,
  assignmentPermissions,
  canAttachFiles,
  emptyAssignmentForm,
  filterAssignments,
  formChanged,
  formatDue,
  groupAssignments,
  isSafeLink,
  isYoutubeLink,
  linkResourcePayload,
  notificationPayload,
  uploadProblem,
  validateAssignment,
} from './model.js'

const LIST = { back: '/administrar/asignaciones', backLabel: 'Asignaciones' }
const RESOURCE_ICONS = { file: FileText, link: Link2, youtube: SquarePlay }

/** Admin list is cached per user and course so it stays readable offline. */
function useAdminAssignments(courseId, version = 0) {
  const cacheKey = useCourseCacheKey()
  return useCachedRequest(`admin-assignments:${cacheKey}`, (signal) => listAdminAssignments(courseId, signal), [cacheKey, version])
}

function useSubjects(courseId) {
  return useRequest((signal) => listSubjectOptions(courseId, signal), [courseId])
}

function useInvalidateAssignments() {
  const cacheKey = useCourseCacheKey()
  return () => invalidateCourseCaches(cacheKey)
}

export function AssignmentRow({ assignment, timeZone, now, canMenu, onMenu }) {
  const meta = [TYPE_LABEL[assignment.type], assignment.status === 'pending' ? null : STATUS_LABEL[assignment.status]]
    .filter(Boolean)
    .join(' · ')
  return (
    <li className={`assignment-row${assignment.status === 'cancelled' ? ' is-cancelled' : ''}`}>
      <Link className="assignment-row-main" to={`/administrar/asignaciones/${assignment.id}`}>
        <span className="label">{assignment.subject.displayName}</span>
        <strong>{assignment.title}</strong>
        <span className="assignment-row-due">{formatDue(assignment.dueAt, timeZone, now)}</span>
        <span className="assignment-row-meta">
          {meta}
          {assignment.resourceCount > 0 && (
            <span className="assignment-row-resources"><Paperclip aria-hidden="true" />{assignment.resourceCount}</span>
          )}
        </span>
      </Link>
      {canMenu && (
        <button type="button" className="assignment-row-menu" aria-label={`Opciones de ${assignment.title}`} onClick={() => onMenu(assignment)}>
          <Ellipsis aria-hidden="true" />
        </button>
      )}
    </li>
  )
}

export function AssignmentGroups({ assignments, timeZone, now, canMenu, onMenu }) {
  const groups = groupAssignments(assignments, now)
  if (!groups.length) return <p className="admin-muted">No hay asignaciones que coincidan.</p>
  return groups.map((group) => (
    <section key={group.key} className="assignment-group" aria-labelledby={`group-${group.key}`}>
      <h2 id={`group-${group.key}`} className="label">{group.label}</h2>
      <ul className="assignment-list">
        {group.items.map((assignment) => (
          <AssignmentRow key={assignment.id} assignment={assignment} timeZone={timeZone} now={now} canMenu={canMenu} onMenu={onMenu} />
        ))}
      </ul>
    </section>
  ))
}

function DeleteSheet({ assignment, busy, error, onCancel, onConfirm }) {
  return (
    <Sheet title="Eliminar asignación" onClose={onCancel}>
      <p className="sheet-person">{assignment.title}</p>
      <p className="admin-muted">Esta acción eliminará la asignación para el curso.</p>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="sheet-actions sheet-actions-row">
        <button type="button" className="admin-button admin-button-secondary" disabled={busy} onClick={onCancel}>Cancelar</button>
        <button type="button" className="admin-button" disabled={busy} onClick={onConfirm}>{busy ? 'Eliminando…' : 'Eliminar'}</button>
      </div>
    </Sheet>
  )
}

export function AssignmentsListPage() {
  const { active, capabilities } = useCampus()
  const courseId = active.courseId
  const permissions = assignmentPermissions(capabilities)
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const invalidate = useInvalidateAssignments()
  const [version, setVersion] = useState(0)
  const request = useAdminAssignments(courseId, version)
  const subjects = useSubjects(courseId)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [subjectId, setSubjectId] = useState('')
  const [menu, setMenu] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [notice, setNotice] = useState('')
  const [assistantOpen, setAssistantOpen] = useState(false)
  const now = useMemo(() => new Date(), [request.data])
  const visible = useMemo(
    () => (request.status === 'success' ? filterAssignments(request.data, { query, filter, subjectId }, now) : []),
    [request.status, request.data, query, filter, subjectId, now],
  )

  function openNew() {
    if (!online) {
      setNotice(ASSIGNMENT_MESSAGES.offlineCreate)
      return
    }
    navigate('/administrar/asignaciones/nueva')
  }

  async function confirmDelete() {
    setBusy(true)
    setDeleteError('')
    try {
      await deleteAssignment(courseId, deleting.id)
      invalidate()
      setNotice('Asignación eliminada.')
      setDeleting(null)
      setVersion((value) => value + 1)
    } catch (caught) {
      setDeleteError(assignmentErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminPage
      title="Asignaciones"
      className="assignments-admin"
      actions={permissions.create && (
        <button type="button" className="admin-icon-button" aria-label="Nueva asignación" onClick={openNew}>
          <Plus aria-hidden="true" />
        </button>
      )}
    >
      {notice && <Notice>{notice}</Notice>}
      {!online && request.status === 'success' && <p className="offline-label" role="status">Sin conexión · datos guardados</p>}
      {permissions.ai && permissions.create && (
        <button type="button" className="admin-text-button assignment-ai-trigger" disabled={!online} onClick={() => setAssistantOpen(true)}>
          <MessageSquareText aria-hidden="true" />Crear con Asistente
        </button>
      )}
      <div className="assignment-toolbar">
        <div className="payment-search">
          <Search aria-hidden="true" />
          <input type="search" placeholder="Buscar..." aria-label="Buscar asignaciones" value={query} onChange={(event) => setQuery(event.target.value)} />
          {query && (
            <button type="button" className="payment-search-clear" onClick={() => setQuery('')} aria-label="Borrar búsqueda">
              <X aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="payment-filters" role="group" aria-label="Filtrar">
          {ASSIGNMENT_FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={filter === option.value ? 'active' : ''}
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        {subjects.status === 'success' && subjects.data.length > 1 && (
          <select className="assignment-subject-filter" aria-label="Materia" value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
            <option value="">Todas las materias</option>
            {subjects.data.map((subject) => <option key={subject.id} value={subject.id}>{subject.label}</option>)}
          </select>
        )}
      </div>
      {request.status === 'loading' && <Skeleton lines={5} label="Cargando asignaciones" />}
      {request.status === 'error' && <ErrorNotice error={request.error} onRetry={() => setVersion((value) => value + 1)} />}
      {request.status === 'success' && (
        <AssignmentGroups
          assignments={visible}
          timeZone={capabilities.timezone}
          now={now}
          canMenu={(permissions.edit || permissions.delete) && online}
          onMenu={setMenu}
        />
      )}
      {menu && (
        <Sheet title="Opciones" onClose={() => setMenu(null)}>
          <p className="sheet-person">{menu.title}</p>
          <div className="sheet-actions">
            <Link className="admin-button admin-button-secondary" to={`/administrar/asignaciones/${menu.id}`}>Abrir</Link>
            {permissions.edit && (
              <Link className="admin-button admin-button-secondary" to={`/administrar/asignaciones/${menu.id}/editar`}>Editar</Link>
            )}
            {permissions.delete && (
              <button type="button" className="admin-button admin-button-secondary" onClick={() => { setDeleting(menu); setMenu(null) }}>
                Eliminar
              </button>
            )}
          </div>
        </Sheet>
      )}
      {deleting && (
        <DeleteSheet
          assignment={deleting}
          busy={busy}
          error={deleteError}
          onCancel={() => { setDeleting(null); setDeleteError('') }}
          onConfirm={confirmDelete}
        />
      )}
      {assistantOpen && (
        <CreateWithAssistantSheet
          courseId={courseId}
          subjects={subjects.status === 'success' ? subjects.data : []}
          timeZone={capabilities.timezone}
          canAttach={canAttachFiles(capabilities)}
          onClose={() => setAssistantOpen(false)}
          onApplied={(createdId) => {
            invalidate()
            setAssistantOpen(false)
            if (createdId) {
              navigate(`/administrar/asignaciones/${createdId}?estado=creada`)
            } else {
              setNotice('Propuesta aplicada.')
              setVersion((value) => value + 1)
            }
          }}
        />
      )}
    </AdminPage>
  )
}

export function AssignmentForm({ initial, subjects, submitLabel, savingLabel, onSubmit, onCancel, note }) {
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const dirty = formChanged(initial, form)
  useUnsavedGuard(dirty && !saving)
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  async function submit(event) {
    event.preventDefault()
    const nextErrors = validateAssignment(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setSaving(true)
    setError('')
    const message = await onSubmit(form)
    if (message) {
      setError(message)
      setSaving(false)
    }
  }

  return (
    <form className="admin-form assignment-form" onSubmit={submit} noValidate>
      <Field label="Materia" required htmlFor="assignment-subject">
        <select id="assignment-subject" value={form.subjectId} onChange={update('subjectId')} aria-invalid={Boolean(errors.subjectId)}>
          <option value="">Elegir materia</option>
          {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.label}</option>)}
        </select>
        {errors.subjectId && <p className="admin-form-error">{errors.subjectId}</p>}
      </Field>
      <Field label="Título" required htmlFor="assignment-title">
        <input id="assignment-title" value={form.title} onChange={update('title')} autoComplete="off" aria-invalid={Boolean(errors.title)} />
        {errors.title && <p className="admin-form-error">{errors.title}</p>}
      </Field>
      <Field label="Descripción" hint="Opcional" htmlFor="assignment-description">
        <textarea id="assignment-description" rows={4} value={form.description} onChange={update('description')} />
      </Field>
      <div className="assignment-form-when">
        <Field label="Entrega" required htmlFor="assignment-date">
          <input id="assignment-date" type="date" value={form.date} onChange={update('date')} aria-invalid={Boolean(errors.date)} />
        </Field>
        <Field label="Hora" htmlFor="assignment-time">
          <input id="assignment-time" type="time" value={form.time} onChange={update('time')} />
        </Field>
      </div>
      {errors.date && <p className="admin-form-error">{errors.date}</p>}
      <Field label="Tipo" htmlFor="assignment-type">
        <select id="assignment-type" value={form.type} onChange={update('type')}>
          {ASSIGNMENT_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
        </select>
      </Field>
      {note && <p className="admin-muted">{note}</p>}
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="assignment-form-actions">
        <button type="submit" className="admin-button" disabled={saving}>{saving ? savingLabel : submitLabel}</button>
        <button
          type="button"
          className="admin-button admin-button-secondary"
          disabled={saving}
          onClick={() => {
            if (!dirty || confirmDiscard()) onCancel()
          }}
        >
          Cancelar
        </button>
      </div>
    </form>
  )
}

export function NewAssignmentPage() {
  const { active, capabilities } = useCampus()
  const courseId = active.courseId
  const permissions = assignmentPermissions(capabilities)
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const invalidate = useInvalidateAssignments()
  const subjects = useSubjects(courseId)
  const initial = useMemo(emptyAssignmentForm, [])

  if (!permissions.create) {
    return <AdminPage title="Nueva asignación" {...LIST}><Notice role="alert">{ADMIN_MESSAGES.denied}</Notice></AdminPage>
  }
  if (!online) {
    return <AdminPage title="Nueva asignación" {...LIST}><Notice>{ASSIGNMENT_MESSAGES.offlineCreate}</Notice></AdminPage>
  }

  return (
    <AdminPage title="Nueva asignación" {...LIST}>
      {subjects.status === 'loading' && <Skeleton lines={4} label="Cargando materias" />}
      {subjects.status === 'error' && <ErrorNotice error={subjects.error} />}
      {subjects.status === 'success' && (
        <AssignmentForm
          initial={initial}
          subjects={subjects.data}
          submitLabel="Crear asignación"
          savingLabel="Creando…"
          note={permissions.upload ? 'Podrás añadir archivos, enlaces y videos justo después de crearla.' : null}
          onCancel={() => navigate('/administrar/asignaciones')}
          onSubmit={async (form) => {
            try {
              const created = await createAssignment(courseId, assignmentPayload(form))
              invalidate()
              navigate(`/administrar/asignaciones/${created.id}?estado=creada`, { replace: true })
              return null
            } catch (caught) {
              return assignmentErrorMessage(caught)
            }
          }}
        />
      )}
    </AdminPage>
  )
}

export function EditAssignmentPage() {
  const { assignmentId } = useParams()
  const { active, capabilities } = useCampus()
  const courseId = active.courseId
  const permissions = assignmentPermissions(capabilities)
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const invalidate = useInvalidateAssignments()
  const subjects = useSubjects(courseId)
  const request = useAdminAssignments(courseId)
  const assignment = request.status === 'success' ? request.data.find((item) => item.id === assignmentId) : null
  const initial = useMemo(() => (assignment ? assignmentForm(assignment, capabilities.timezone) : null), [assignment, capabilities.timezone])
  const detailPath = `/administrar/asignaciones/${assignmentId}`
  const back = { back: detailPath, backLabel: 'Asignación' }

  if (!permissions.edit) return <AdminPage title="Editar asignación" {...back}><Notice role="alert">{ADMIN_MESSAGES.denied}</Notice></AdminPage>
  if (!online) return <AdminPage title="Editar asignación" {...back}><Notice>{ADMIN_MESSAGES.offline}</Notice></AdminPage>

  return (
    <AdminPage title="Editar asignación" {...back}>
      {(request.status === 'loading' || subjects.status === 'loading') && <Skeleton lines={4} label="Cargando asignación" />}
      {request.status === 'error' && <ErrorNotice error={request.error} />}
      {request.status === 'success' && !assignment && <Notice role="alert">{ASSIGNMENT_MESSAGES.notFound}</Notice>}
      {initial && subjects.status === 'success' && (
        <AssignmentForm
          key={assignment.id}
          initial={initial}
          subjects={subjects.data}
          submitLabel="Guardar cambios"
          savingLabel="Guardando…"
          onCancel={() => navigate(detailPath)}
          onSubmit={async (form) => {
            const changes = assignmentChanges(initial, form)
            if (!Object.keys(changes).length) {
              navigate(detailPath)
              return null
            }
            try {
              await updateAssignment(courseId, assignment.id, changes)
              invalidate()
              navigate(`${detailPath}?estado=guardada`, { replace: true })
              return null
            } catch (caught) {
              return assignmentErrorMessage(caught)
            }
          }}
        />
      )}
    </AdminPage>
  )
}

function resourceHref(resource) {
  return resource.type === 'file' ? assignmentResourceUrl(resource) : safeExternalUrl(resource.url)
}

export function ResourceRow({ resource, canDelete, busy, onDelete }) {
  const Icon = RESOURCE_ICONS[resource.type] ?? FileText
  const href = resourceHref(resource)
  const detail = resource.type === 'file'
    ? [resourceFormat(resource), formatFileSize(resource.size_bytes)].filter(Boolean).join(' · ')
    : resource.type === 'youtube' ? 'YouTube' : 'Enlace'
  const name = resource.title || resource.filename || (resource.type === 'youtube' ? 'Video' : 'Enlace')
  return (
    <li className="resource-row">
      <Icon aria-hidden="true" />
      <div>
        <strong>{name}</strong>
        <span>{detail}</span>
      </div>
      {href && (
        <a className="admin-icon-button" href={href} target="_blank" rel="noopener noreferrer" aria-label="Abrir">
          <ExternalLink aria-hidden="true" />
        </a>
      )}
      {canDelete && (
        <button
          type="button"
          className="admin-icon-button"
          disabled={busy}
          aria-label={`Eliminar ${resource.title || resource.filename || 'recurso'}`}
          onClick={() => onDelete(resource)}
        >
          {busy ? <span className="pay-spinner" aria-hidden="true" /> : <Trash aria-hidden="true" />}
        </button>
      )}
    </li>
  )
}

export function AddResource({ courseId, assignmentId, online, onAdded, api = { uploadAssignmentFile, addAssignmentResource } }) {
  const [kind, setKind] = useState('file')
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(action) {
    if (!online) {
      setError(ASSIGNMENT_MESSAGES.offlineAddResource)
      return
    }
    setBusy(true)
    setError('')
    try {
      onAdded(await action())
      setUrl('')
      setTitle('')
    } catch (caught) {
      setError(assignmentErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  function pickFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const problem = uploadProblem(file)
    if (problem) {
      setError(problem === 'size' ? ASSIGNMENT_MESSAGES.tooLarge : ASSIGNMENT_MESSAGES.fileType)
      return
    }
    run(async () => {
      const { uploadId } = await api.uploadAssignmentFile(courseId, file)
      return api.addAssignmentResource(courseId, assignmentId, { type: 'file', upload_id: uploadId })
    })
  }

  function submitLink(event) {
    event.preventDefault()
    const valid = kind === 'youtube' ? isYoutubeLink(url) : isSafeLink(url)
    if (!valid) {
      setError(kind === 'youtube' ? ASSIGNMENT_MESSAGES.badYoutube : ASSIGNMENT_MESSAGES.badUrl)
      return
    }
    run(() => api.addAssignmentResource(courseId, assignmentId, linkResourcePayload(kind, url, title)))
  }

  return (
    <div className="add-resource">
      <div className="payment-filters add-resource-tabs" role="group" aria-label="Tipo de material">
        {[['file', 'Archivo'], ['link', 'Enlace'], ['youtube', 'YouTube']].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={kind === value ? 'active' : ''}
            aria-pressed={kind === value}
            onClick={() => { setKind(value); setError('') }}
          >
            {label}
          </button>
        ))}
      </div>
      {kind === 'file'
        ? (
          <label className={`file-picker${busy ? ' is-busy' : ''}`}>
            {busy ? <span className="pay-spinner" aria-hidden="true" /> : <Paperclip aria-hidden="true" />}
            <span>{busy ? 'Subiendo…' : 'Añadir archivo'}</span>
            <input type="file" accept={UPLOAD_EXTENSIONS.join(',')} disabled={busy} onChange={pickFile} />
          </label>
        )
        : (
          <form className="admin-form add-resource-form" onSubmit={submitLink}>
            <input
              type="url"
              inputMode="url"
              placeholder={kind === 'youtube' ? 'https://youtu.be/…' : 'https://…'}
              aria-label={kind === 'youtube' ? 'Enlace de YouTube' : 'Enlace'}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
            <input placeholder="Título (opcional)" aria-label="Título del material" value={title} onChange={(event) => setTitle(event.target.value)} />
            <button type="submit" className="admin-button admin-button-secondary" disabled={busy || !url.trim()}>
              {busy ? 'Añadiendo…' : 'Añadir'}
            </button>
          </form>
        )}
      {kind === 'file' && <p className="admin-field-hint">PDF, Word, PowerPoint, Excel, texto o imagen. Máximo 25 MB.</p>}
      {error && <p className="admin-form-error" role="alert">{error}</p>}
    </div>
  )
}

function ResourcesSection({ courseId, assignment, permissions, online, onChange }) {
  const [removing, setRemoving] = useState(null)
  const [error, setError] = useState('')
  const resources = assignment.resources

  async function remove(resource) {
    if (!online) {
      setError(ASSIGNMENT_MESSAGES.offlineRemoveResource)
      return
    }
    if (!window.confirm(`¿Eliminar «${resource.title || resource.filename || 'este material'}»?`)) return
    setRemoving(resource.id)
    setError('')
    try {
      await removeAssignmentResource(courseId, assignment.id, resource.id)
      onChange(resources.filter((item) => item.id !== resource.id))
    } catch (caught) {
      setError(assignmentErrorMessage(caught))
    } finally {
      setRemoving(null)
    }
  }

  return (
    <section className="admin-section" aria-labelledby="resources-title">
      <h2 id="resources-title" className="label">Recursos</h2>
      {!resources.length && <p className="admin-muted">Sin material adjunto.</p>}
      {resources.length > 0 && (
        <ul className="resource-rows">
          {resources.map((resource) => (
            <ResourceRow
              key={resource.id}
              resource={resource}
              canDelete={permissions.deleteResource && online}
              busy={removing === resource.id}
              onDelete={remove}
            />
          ))}
        </ul>
      )}
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      {permissions.upload && (
        <AddResource courseId={courseId} assignmentId={assignment.id} online={online} onAdded={(resource) => onChange([...resources, resource])} />
      )}
    </section>
  )
}

export function SavedNotice({ state, assignment, canNotify, notifyState, onNotify }) {
  if (state === 'creada') {
    return (
      <Notice>
        Asignación creada.
        {assignment.status === 'pending' ? ' Los estudiantes con avisos de nuevas tareas activados la recibirán automáticamente.' : ''}
      </Notice>
    )
  }
  if (state !== 'guardada') return null
  return (
    <div className="admin-notice assignment-saved" role="status">
      <p>Cambios guardados.</p>
      {canNotify && notifyState.status !== 'sent' && (
        <button type="button" className="admin-text-button" disabled={notifyState.status === 'sending'} onClick={onNotify}>
          <Bell aria-hidden="true" />{notifyState.status === 'sending' ? 'Enviando…' : 'Notificar al curso'}
        </button>
      )}
      {notifyState.status === 'sent' && <p>Notificación enviada.</p>}
      {notifyState.error && <p className="admin-form-error">{notifyState.error}</p>}
    </div>
  )
}

function AssignmentSummary({ assignment, timeZone }) {
  return (
    <div className="assignment-summary">
      <p className="label">{assignment.subject.displayName}</p>
      <p className="assignment-summary-due">{formatDue(assignment.dueAt, timeZone)}</p>
      <p className="admin-muted">{[TYPE_LABEL[assignment.type], STATUS_LABEL[assignment.status]].filter(Boolean).join(' · ')}</p>
      {assignment.description && <p className="assignment-summary-description">{assignment.description}</p>}
    </div>
  )
}

/** Only previewable media goes to the student-style preview below the admin sections. */
const previewable = (resources) => resources.filter((resource) => resource.type === 'youtube' || (resource.type === 'file' && isImageResource(resource)))

export function AssignmentDetailAdminPage() {
  const { assignmentId } = useParams()
  const [search] = useSearchParams()
  const { active, capabilities } = useCampus()
  const courseId = active.courseId
  const permissions = assignmentPermissions(capabilities)
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const invalidate = useInvalidateAssignments()
  const [version, setVersion] = useState(0)
  const request = useAdminAssignments(courseId, version)
  const found = request.status === 'success' ? request.data.find((item) => item.id === assignmentId) : null
  const [assignment, setAssignment] = useState(found)
  const [menuOpen, setMenuOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [notifyState, setNotifyState] = useState({ status: 'idle', error: '' })

  useEffect(() => { setAssignment(found) }, [found])

  async function confirmDelete() {
    setBusy(true)
    setDeleteError('')
    try {
      await deleteAssignment(courseId, assignment.id)
      invalidate()
      navigate('/administrar/asignaciones', { replace: true })
    } catch (caught) {
      setDeleteError(assignmentErrorMessage(caught))
      setBusy(false)
    }
  }

  async function notify() {
    setNotifyState({ status: 'sending', error: '' })
    try {
      await notifyCourse(courseId, notificationPayload(assignment, 'updated'))
      setNotifyState({ status: 'sent', error: '' })
    } catch (caught) {
      setNotifyState({ status: 'idle', error: adminErrorMessage(caught) })
    }
  }

  return (
    <AdminPage
      title={assignment?.title ?? 'Asignación'}
      eyebrow="Asignación"
      {...LIST}
      className="assignment-detail"
      actions={assignment && permissions.delete && online && (
        <button type="button" className="admin-icon-button" aria-label="Más opciones" onClick={() => setMenuOpen(true)}>
          <Ellipsis aria-hidden="true" />
        </button>
      )}
    >
      {request.status === 'loading' && <Skeleton lines={5} label="Cargando asignación" />}
      {request.status === 'error' && <ErrorNotice error={request.error} onRetry={() => setVersion((value) => value + 1)} />}
      {request.status === 'success' && !assignment && <Notice role="alert">{ASSIGNMENT_MESSAGES.notFound}</Notice>}
      {assignment && (
        <>
          {request.cached && !online && <p className="offline-label" role="status">Sin conexión · datos guardados</p>}
          <SavedNotice
            state={search.get('estado')}
            assignment={assignment}
            canNotify={permissions.notify && online}
            notifyState={notifyState}
            onNotify={notify}
          />
          <AssignmentSummary assignment={assignment} timeZone={capabilities.timezone} />
          {permissions.edit && online && (
            <Link className="admin-button admin-button-secondary assignment-edit" to={`/administrar/asignaciones/${assignment.id}/editar`}>
              <Pencil aria-hidden="true" />Editar
            </Link>
          )}
          <ResourcesSection
            courseId={courseId}
            assignment={assignment}
            permissions={permissions}
            online={online}
            onChange={(resources) => {
              setAssignment((current) => ({ ...current, resources, resourceCount: resources.length }))
              invalidate()
            }}
          />
          <AssignmentResources assignment={{ ...assignment, resources: previewable(assignment.resources) }} />
        </>
      )}
      {menuOpen && (
        <Sheet title="Opciones" onClose={() => setMenuOpen(false)}>
          <div className="sheet-actions">
            <button type="button" className="admin-button admin-button-secondary" onClick={() => { setMenuOpen(false); setDeleting(true) }}>
              Eliminar
            </button>
          </div>
        </Sheet>
      )}
      {deleting && assignment && (
        <DeleteSheet
          assignment={assignment}
          busy={busy}
          error={deleteError}
          onCancel={() => { setDeleting(false); setDeleteError('') }}
          onConfirm={confirmDelete}
        />
      )}
    </AdminPage>
  )
}
