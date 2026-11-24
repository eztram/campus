const ACTION_LABELS = { create: 'Crear', update: 'Actualizar', delete: 'Eliminar', cancel: 'Cancelar' }
const ENTITY_LABELS = {
  assignment: 'asignación',
  event: 'evento',
  subject: 'materia',
  schedule: 'horario',
  schedule_exception: 'excepción de horario',
  link: 'enlace',
}

export const AI_MESSAGES = Object.freeze({
  applyDenied: 'No tienes permiso para aplicar esta acción.',
  unavailable: 'El asistente no está disponible en este momento.',
  needsData: 'La propuesta necesita más datos antes de poder aplicarse.',
  maxFiles: 'Puedes adjuntar hasta 10 archivos por mensaje.',
  fileHint: 'PDF, Word, PowerPoint, Excel, texto o imagen. Máximo 25 MB por archivo, hasta 10 archivos.',
})

export const MAX_ATTACHMENTS = 10

/** "Crear asignación", "Cancelar evento"… */
export function changeLabel(change) {
  const match = /^(create|update|delete|cancel)_(\w+)$/.exec(String(change.action))
  return match ? [ACTION_LABELS[match[1]], ENTITY_LABELS[match[2]]].filter(Boolean).join(' ') : 'Cambio'
}

/** Admin AI replies may carry a ChangeSet proposal. Nothing is applied until confirmed. */
export function normalizeAdminReply(raw) {
  const changeSet = raw.change_set
  return {
    conversationId: raw.conversation_id ?? null,
    message: raw.message,
    deniedPermissions: raw.denied_permissions ?? [],
    retryable: raw.retryable === true,
    proposal: changeSet
      ? {
        id: changeSet.id,
        status: changeSet.status,
        changes: changeSet.changes.map((change, index) => ({
          id: `${changeSet.id}-${index}`,
          action: change.action,
          title: change.data?.title ?? null,
          subjectId: change.data?.subject_id ?? null,
          description: change.data?.description ?? null,
          dueAt: change.data?.due_at ?? null,
          type: change.data?.type ?? null,
        })),
      }
      : null,
  }
}

/** After applying, returns the id of the created assignment when there is one. */
export function createdAssignmentId(result) {
  return result?.results?.find((item) => item && typeof item.id === 'string' && 'subject_id' in item)?.id ?? null
}

export function normalizeAiSettings(raw) {
  const { effective } = raw
  return {
    platformAI: effective.features.ai === true,
    aiEnabled: effective.ai.enabled,
    aiMembersEnabled: effective.ai.members_enabled,
    aiAdminEnabled: effective.ai.admin_enabled,
    currency: effective.currency,
    features: effective.features,
  }
}

const SETTING_KEYS = Object.freeze({
  aiEnabled: 'ai_enabled',
  aiMembersEnabled: 'ai_members_enabled',
  aiAdminEnabled: 'ai_admin_enabled',
})

export const settingPatch = (key, value) => ({ [SETTING_KEYS[key]]: value })

export function aiStatusLabel(settings) {
  if (!settings.platformAI) return 'No disponible para esta organización'
  return settings.aiEnabled ? 'Activado' : 'Desactivado'
}

export const allowedLabel = (value) => (value ? 'Permitido' : 'No permitido')
