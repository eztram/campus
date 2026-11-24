import { adminErrorMessage } from '../errors.js'

export const RECONNECT_MESSAGE = 'Vuelve a conectar el CVI.'

const MESSAGES = {
  integration_invalid_credentials: 'Revisa tu usuario y contraseña del CVI.',
  integration_invalid_site: 'No se pudo acceder al sitio del CVI.',
  integration_site_not_allowed: 'Este sitio no está disponible para la conexión.',
  integration_token_invalid: RECONNECT_MESSAGE,
  integration_needs_reconnect: RECONNECT_MESSAGE,
  integration_sync_failed: 'No se pudo sincronizar el CVI. Inténtalo de nuevo.',
  integration_mapping_invalid: 'Elige una materia válida de este curso.',
  integration_mapping_exists: 'El curso del CVI ya está vinculado. Actualiza la configuración.',
  integration_already_syncing: 'Ya hay una sincronización en curso.',
  integration_rate_limited: 'Espera un minuto antes de volver a intentarlo.',
  integration_not_found: 'La conexión ya no está disponible.',
  integration_disconnected: 'Conecta el CVI antes de continuar.',
  integration_encryption_unavailable: 'La conexión con CVI no está disponible en este momento.',
  mapping_not_found: 'El vínculo ya no está disponible. Actualiza la configuración.',
  invalid_username: 'Escribe un usuario válido del CVI.',
  invalid_password: 'Escribe una contraseña válida del CVI.',
}

export function integrationError(error) {
  return MESSAGES[error?.code] ?? adminErrorMessage(error)
}

export function mappingRows(courses, mappings) {
  const rows = new Map(courses.map((course) => [course.external_course_id, {
    id: course.external_course_id, name: course.full_name, mapping: null,
  }]))
  for (const mapping of mappings) {
    const id = mapping.external_course_id
    rows.set(id, { id, name: rows.get(id)?.name ?? mapping.external_course_name, mapping })
  }
  return [...rows.values()]
}

export function mappingChange(row, subjectId) {
  const { mapping } = row
  if (mapping) {
    if (!subjectId) return mapping.enabled ? { enabled: false } : null
    if (mapping.enabled && mapping.subject_id === subjectId) return null
    return { subject_id: subjectId, enabled: true }
  }
  return subjectId ? { external_course_id: row.id, subject_id: subjectId, enabled: true } : null
}

export async function submitCredentials(form, connect) {
  const { username, password } = form.elements
  try {
    return await connect(username.value.trim(), password.value)
  } finally {
    password.value = ''
  }
}

export function syncMessage(run) {
  if (!run) return null
  if (run.status === 'success') return 'Sincronización completada.'
  if (run.status === 'partial') return 'La sincronización terminó. Algunos cursos del CVI quedaron pendientes.'
  if (run.status === 'failed') return integrationError({ code: run.error_code || 'integration_sync_failed' })
  return null
}

export async function pollIntegration(load, signal, { interval = 2500, timeout = 90000 } = {}) {
  const controller = new AbortController()
  const abort = () => controller.abort(signal.reason)
  signal.addEventListener('abort', abort, { once: true })
  if (signal.aborted) abort()
  let timer
  let intervalId
  try {
    return await new Promise((resolve, reject) => {
      const stopped = () => reject(controller.signal.reason)
      if (controller.signal.aborted) return stopped()
      controller.signal.addEventListener('abort', stopped, { once: true })
      timer = setTimeout(() => controller.abort(new DOMException('Sync polling timed out', 'TimeoutError')), timeout)
      const check = async () => {
        try {
          const integration = await load(controller.signal)
          if (controller.signal.aborted) return
          if (integration.status !== 'syncing') resolve(integration)
          else intervalId = setTimeout(check, interval)
        } catch (error) {
          reject(error)
        }
      }
      intervalId = setTimeout(check, interval)
    })
  } finally {
    clearTimeout(timer)
    clearTimeout(intervalId)
    signal.removeEventListener('abort', abort)
  }
}
