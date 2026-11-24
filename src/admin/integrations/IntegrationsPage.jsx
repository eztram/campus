import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useCampus } from '../../account/CampusContext.jsx'
import { useAccount } from '../../account/AccountContext.jsx'
import { clearExternalCourse } from '../../external/cache.js'
import { listSubjectOptions } from '../assignments/api.js'
import { formatDateTime } from '../dates.js'
import { PERMISSIONS } from '../permissions.js'
import { AdminPage, ErrorNotice, Field, Notice, Sheet, Skeleton } from '../ui.jsx'
import { useAdminRequest } from '../useAdminRequest.js'
import { integrationsApi } from './api.js'
import { integrationError, mappingChange, mappingRows, pollIntegration, RECONNECT_MESSAGE, submitCredentials, syncMessage } from './model.js'

const STATUS = {
  connected: 'Conectado',
  syncing: 'Sincronizando',
  error: 'Error de sincronización',
  needs_reconnect: 'Necesita reconexión',
  disconnected: 'No conectado',
}

function ConnectForm({ title, pending, message, onClose, onSubmit }) {
  const id = useId()
  return (
    <Sheet title={title} onClose={onClose}>
      <form className="admin-form" autoComplete="off" onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        onSubmit((connect) => submitCredentials(form, connect))
      }}>
        <Field label="Usuario" htmlFor={`${id}-username`} required>
          <input id={`${id}-username`} name="username" autoCapitalize="none" autoComplete="off" spellCheck={false} required disabled={pending} />
        </Field>
        <Field label="Contraseña" htmlFor={`${id}-password`} required>
          <input id={`${id}-password`} name="password" type="password" autoComplete="new-password" required disabled={pending} />
        </Field>
        <p className="admin-muted">Tu contraseña se utiliza únicamente para iniciar la conexión con CVI. Campus no la almacena.</p>
        {message && <Notice tone="error" role="alert">{message}</Notice>}
        <button className="admin-button" type="submit" disabled={pending}>{pending ? 'Conectando…' : title}</button>
      </form>
    </Sheet>
  )
}

export function MappingForm({ courseId, courses, mappings, pending, onSave, onClose }) {
  const subjects = useAdminRequest((signal) => listSubjectOptions(courseId, signal), [courseId])
  const [choices, setChoices] = useState({})
  const rows = mappingRows(courses, mappings)
  const changes = rows.flatMap((row) => {
    const choice = choices[row.id] ?? (row.mapping?.enabled ? row.mapping.subject_id : '')
    const body = mappingChange(row, choice)
    return body ? [{ mappingId: row.mapping?.id, body }] : []
  })

  return (
    <section className="admin-section" aria-labelledby="cvi-mapping-title">
      <h2 id="cvi-mapping-title">Cursos del CVI</h2>
      {subjects.status === 'loading' && <Skeleton label="Cargando materias" />}
      {subjects.status === 'error' && <ErrorNotice error={subjects.error} onRetry={subjects.reload} />}
      {subjects.status === 'success' && (
        <form className="admin-form" onSubmit={(event) => { event.preventDefault(); onSave(changes) }}>
          {!rows.length && <p>No hay cursos del CVI disponibles.</p>}
          {rows.map((row, index) => {
            const value = choices[row.id] ?? (row.mapping?.enabled ? row.mapping.subject_id : '')
            return (
              <Field key={row.id} label={row.name} htmlFor={`cvi-course-${index}`}>
                <select id={`cvi-course-${index}`} value={value} disabled={pending} onChange={(event) => {
                  const value = event.target.value
                  setChoices((current) => ({ ...current, [row.id]: value }))
                }}>
                  <option value="">No importar</option>
                  {value && !subjects.data.some((subject) => subject.id === value) && (
                    <option value={value} disabled>{row.mapping?.subject_name ?? 'Materia no disponible'}</option>
                  )}
                  {subjects.data.map((subject) => <option key={subject.id} value={subject.id}>{subject.label}</option>)}
                </select>
              </Field>
            )
          })}
          <div className="cvi-actions">
            <button className="admin-button" disabled={pending || !changes.length}>Guardar</button>
            <button className="admin-button admin-button-secondary" type="button" disabled={pending} onClick={onClose}>Cerrar configuración</button>
          </div>
        </form>
      )}
      {subjects.status !== 'success' && <button className="admin-text-button" type="button" onClick={onClose}>Cerrar configuración</button>}
    </section>
  )
}

export function GoogleClassroomCard() {
  return <section className="cvi-card"><h2>Google Classroom</h2><p className="admin-muted">Próximamente</p></section>
}

function MoodleCard({ courseId, userId, manage, timeZone }) {
  const api = useMemo(() => integrationsApi(courseId), [courseId])
  const request = useAdminRequest(async (signal) => (await api.list(signal)).find((entry) =>
    entry.provider === 'moodle' && entry.base_url?.replace(/\/$/, '') === 'https://cvi.itesa.edu.do') ?? null, [api])
  const integration = request.data
  const status = integration?.status ?? 'disconnected'
  const mappings = integration?.mappings ?? []
  const mappingCount = mappings.filter((mapping) => mapping.enabled).length
  const [dialog, setDialog] = useState(null)
  const [courses, setCourses] = useState(null)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState(null)
  const [pollMessage, setPollMessage] = useState(null)
  const [pollAttempt, setPollAttempt] = useState(0)
  const operation = useRef(null)
  useEffect(() => () => operation.current?.abort(), [])

  const closeDialog = useCallback(() => {
    if (!operation.current) {
      setDialog(null)
      setMessage(null)
    }
  }, [])

  useEffect(() => {
    if (status !== 'syncing') return
    const controller = new AbortController()
    setPollMessage(null)
    pollIntegration((signal) => api.detail(integration.id, signal), controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) request.setData((current) => current?.status === 'syncing' ? result : current)
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setPollMessage(error.name === 'TimeoutError'
          ? 'El CVI sigue sincronizando. Actualiza el estado en unos minutos.'
          : integrationError(error))
      })
    return () => controller.abort()
  }, [api, integration?.id, pollAttempt, request.setData, status])

  async function run(action) {
    if (!manage || operation.current) return
    const controller = new AbortController()
    operation.current = controller
    setMessage(null)
    setPending(true)
    try {
      await action(controller.signal)
    } catch (error) {
      if (controller.signal.aborted) return
      if (['integration_needs_reconnect', 'integration_token_invalid', 'integration_already_syncing', 'integration_disconnected'].includes(error.code)) {
        setCourses(null)
        await request.reload({ quiet: true })
      } else if (['integration_mapping_exists', 'mapping_not_found'].includes(error.code)) {
        await request.reload({ quiet: true })
      }
      if (!controller.signal.aborted) setMessage({ text: integrationError(error), error: true })
    } finally {
      operation.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  function connect(submit) {
    run(async (signal) => {
      const result = await submit((username, password) => api.connect(username, password, signal))
      if (signal.aborted) return
      request.setData({ ...result.integration, site_name: result.site_info?.site_name || result.integration.site_name })
      setDialog(null)
      if (result.external_courses_error) {
        setMessage({ text: 'CVI conectado. Abre Configurar para volver a buscar los cursos.', error: false })
      } else {
        setCourses(result.external_courses)
      }
    })
  }

  function configure() {
    run(async (signal) => {
      const [latest, discovered] = await Promise.all([
        api.detail(integration.id, signal), api.discover(integration.id, signal),
      ])
      if (signal.aborted) return
      request.setData(latest)
      if (['connected', 'error'].includes(latest.status)) setCourses(discovered)
    })
  }

  function saveMappings(changes) {
    run(async (signal) => {
      for (const { mappingId, body } of changes) {
        const saved = mappingId
          ? await api.updateMapping(integration.id, mappingId, body, signal)
          : await api.createMapping(integration.id, body, signal)
        if (signal.aborted) return
        if (userId) await clearExternalCourse([userId, courseId])
        if (signal.aborted) return
        request.setData((current) => ({
          ...current, mappings: [...current.mappings.filter((item) => item.id !== saved.id), saved],
        }))
      }
      setCourses(null)
      setMessage({ text: 'Vínculos guardados.', error: false })
    })
  }

  function sync() {
    run(async (signal) => {
      const result = await api.sync(integration.id, signal)
      if (signal.aborted) return
      request.setData(result.integration)
      if (result.status !== 'running') setMessage({ text: syncMessage(result), error: result.status === 'failed' })
    })
  }

  function disconnect() {
    run(async (signal) => {
      const result = await api.disconnect(integration.id, signal)
      if (userId) await clearExternalCourse([userId, courseId])
      if (signal.aborted) return
      request.setData(result)
      setDialog(null)
      setCourses(null)
    })
  }

  const syncSummary = status !== 'disconnected' && status !== 'syncing' ? syncMessage(integration?.last_run) : null
  return (
    <>
      <section className="cvi-card" aria-labelledby="cvi-title">
        <h2 id="cvi-title">CVI · ITESA</h2>
        <p className="admin-muted">Moodle</p>
        {request.status === 'loading' && <Skeleton label="Cargando conexión con CVI" />}
        {request.status === 'error' && <ErrorNotice error={request.error} message={integrationError(request.error)} onRetry={request.reload} />}
        {request.status === 'success' && (
          <>
            <p role="status"><strong>{STATUS[status]}</strong></p>
            {status === 'disconnected'
              ? <p>Conecta el Campus Virtual de ITESA para importar tareas, materiales y eventos académicos compartidos.</p>
              : (
                <dl className="admin-definition">
                  <div><dt>Sitio conectado</dt><dd>{integration.site_name || integration.base_url}</dd></div>
                  <div><dt>Última sincronización</dt><dd>{integration.last_sync_at ? <time dateTime={integration.last_sync_at}>{formatDateTime(integration.last_sync_at, timeZone)}</time> : 'Aún no se ha sincronizado'}</dd></div>
                  <div><dt>Cursos vinculados</dt><dd>{mappingCount || 'No hay cursos del CVI vinculados a materias.'}</dd></div>
                </dl>
              )}
            {status === 'needs_reconnect' && message?.text !== RECONNECT_MESSAGE && <Notice>{RECONNECT_MESSAGE}</Notice>}
            {status === 'error' && integration.last_error_code && !syncSummary && !message && <Notice tone="error">{integrationError({ code: integration.last_error_code })}</Notice>}
            {!dialog && message && <Notice tone={message.error ? 'error' : 'neutral'} role={message.error ? 'alert' : 'status'}>{message.text}</Notice>}
            {!message && status !== 'needs_reconnect' && syncSummary && <Notice>{syncSummary}</Notice>}
            {status === 'syncing' && pollMessage && <Notice>{pollMessage}</Notice>}
            <div className="cvi-actions">
              {manage && ['disconnected', 'needs_reconnect'].includes(status) && (
                <button className="admin-button" type="button" disabled={pending} onClick={() => { setMessage(null); setDialog('connect') }}>
                  {status === 'needs_reconnect' ? 'Volver a conectar' : 'Conectar CVI'}
                </button>
              )}
              {manage && ['connected', 'error'].includes(status) && !courses && (
                <>
                  <button className="admin-button" type="button" disabled={pending || !mappingCount} onClick={sync}>Sincronizar ahora</button>
                  <button className="admin-button admin-button-secondary" type="button" disabled={pending} onClick={configure}>Configurar</button>
                </>
              )}
              {manage && status !== 'disconnected' && !courses && (
                <button className="admin-button admin-button-secondary" type="button" disabled={pending} onClick={() => { setMessage(null); setDialog('disconnect') }}>Desconectar</button>
              )}
              {status === 'syncing' && pollMessage && <button className="admin-text-button" type="button" onClick={() => setPollAttempt((attempt) => attempt + 1)}>Actualizar estado</button>}
            </div>
          </>
        )}
        {manage && courses && <MappingForm courseId={courseId} courses={courses} mappings={mappings} pending={pending} onSave={saveMappings} onClose={() => { setCourses(null); setMessage(null) }} />}
      </section>
      {manage && dialog === 'connect' && <ConnectForm title={status === 'needs_reconnect' ? 'Volver a conectar' : 'Conectar CVI'} pending={pending} message={message?.text} onClose={closeDialog} onSubmit={connect} />}
      {manage && dialog === 'disconnect' && (
        <Sheet title="Desconectar CVI" onClose={closeDialog}>
          <p>Campus dejará de sincronizar con CVI. Se conservarán los vínculos y el contenido importado dejará de aparecer para los miembros del curso.</p>
          {message && <Notice tone="error" role="alert">{message.text}</Notice>}
          <div className="cvi-actions">
            <button className="admin-button" type="button" disabled={pending} onClick={disconnect}>Confirmar desconexión</button>
            <button className="admin-button admin-button-secondary" type="button" disabled={pending} onClick={closeDialog}>Cancelar</button>
          </div>
        </Sheet>
      )}
    </>
  )
}

export function IntegrationCards({ enabled, manage, courseId, userId, timeZone }) {
  if (!enabled) return <Notice>Las integraciones externas no están habilitadas para este curso.</Notice>
  return (
    <div className="cvi-cards">
      <MoodleCard key={JSON.stringify([userId, courseId])} courseId={courseId} userId={userId} manage={manage} timeZone={timeZone} />
      <GoogleClassroomCard />
    </div>
  )
}

export default function IntegrationsPage() {
  const { capabilities } = useCampus()
  const { user } = useAccount()
  return (
    <AdminPage title="Integraciones">
      <IntegrationCards enabled={capabilities.featureEnabled('external_integrations')} courseId={capabilities.courseId}
        userId={user?.id ?? user?.sub ?? user?.email}
        manage={capabilities.canAdmin(PERMISSIONS.INTEGRATIONS_MANAGE)} timeZone={capabilities.timezone} />
    </AdminPage>
  )
}
