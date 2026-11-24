export const ADMIN_MESSAGES = Object.freeze({
  offline: 'Necesitas conexión para administrar Campus.',
  session: 'Tu sesión caducó. Vuelve a iniciar sesión.',
  denied: 'No tienes acceso a esta sección.',
  featureDisabled: 'Esta función no está habilitada para este curso.',
  rateLimited: 'Has hecho muchas consultas seguidas. Inténtalo de nuevo en un momento.',
  assistantUnavailable: 'El asistente no está disponible en este momento.',
  applyDenied: 'No tienes permiso para aplicar esta acción.',
  ownAccess: 'No puedes modificar tu propio acceso.',
  escalation: 'No puedes conceder permisos que tú no tienes.',
  notDelegable: 'Este permiso no se puede delegar desde este nivel.',
  accessScope: 'No tienes permiso para administrar este acceso.',
  grantRevoked: 'Este acceso ya fue revocado.',
  invalidEmail: 'Escribe un correo electrónico válido.',
  collectionNotFound: 'Esta hoja ya no está disponible.',
  paymentNotFound: 'No se encontró este pago.',
  managedSource: 'Este ingreso pertenece a una hoja de cobro y se actualiza automáticamente.',
  collectionClosed: 'Esta hoja está cerrada. No se pueden registrar cambios.',
  fundsInUse: 'Ya hay gastos registrados con este dinero, así que no se puede revertir.',
  paymentExempt: 'Esta persona está exenta. Márcala como pendiente antes de registrar el pago.',
  paymentIsPaid: 'Este pago ya está registrado. Márcalo como pendiente primero.',
  paymentHasFunds: 'Este pago ya tiene dinero registrado. Márcalo como pendiente antes de dejarlo exento.',
  amountNotAbovePaid: 'El monto esperado no puede ser menor que lo ya recibido.',
  partialRange: 'El total recibido debe ser mayor que cero y menor que el monto esperado.',
  reminderInterval: 'La frecuencia debe ser un número entero de 1 a 30 días.',
  offlineSettings: 'Necesitas conexión para cambiar esta configuración.',
  noActiveMembers: 'Este curso no tiene estudiantes activos para la hoja.',
  conflict: 'Otra persona cambió estos datos. Actualiza e inténtalo de nuevo.',
  invalid: 'Revisa los datos e inténtalo de nuevo.',
  generic: 'No se pudo completar. Inténtalo de nuevo.',
})

export const SALE_MESSAGES = Object.freeze({
  fundsInUse: 'No se puede anular esta venta porque parte de esos fondos ya está asociada a gastos.',
  managedBySale: 'Este ingreso pertenece a una venta y se actualiza automáticamente.',
})

const CODE_MESSAGES = {
  feature_disabled: ADMIN_MESSAGES.featureDisabled,
  ai_not_enabled: ADMIN_MESSAGES.featureDisabled,
  scope_denied: ADMIN_MESSAGES.denied,
  access_denied: ADMIN_MESSAGES.denied,
  source_managed_by_collection: ADMIN_MESSAGES.managedSource,
  collection_not_open: ADMIN_MESSAGES.collectionClosed,
  collection_not_found: ADMIN_MESSAGES.collectionNotFound,
  payment_not_found: ADMIN_MESSAGES.paymentNotFound,
  collection_funds_in_use: ADMIN_MESSAGES.fundsInUse,
  sale_funds_in_use: SALE_MESSAGES.fundsInUse,
  source_managed_by_sale: SALE_MESSAGES.managedBySale,
  managed_by_sale: SALE_MESSAGES.managedBySale,
  payment_exempt: ADMIN_MESSAGES.paymentExempt,
  payment_is_paid: ADMIN_MESSAGES.paymentIsPaid,
  payment_has_funds: ADMIN_MESSAGES.paymentHasFunds,
  amount_not_above_paid: ADMIN_MESSAGES.amountNotAbovePaid,
  no_active_members: ADMIN_MESSAGES.noActiveMembers,
  attachment_scope_denied: 'Ese archivo pertenece a otro curso. Adjúntalo de nuevo.',
  rate_limit_exceeded: ADMIN_MESSAGES.rateLimited,
  organization_rate_limit_exceeded: ADMIN_MESSAGES.rateLimited,
  daily_limit_exceeded: ADMIN_MESSAGES.rateLimited,
}

function detailMessages(error) {
  const details = error?.details?.details
  return Array.isArray(details) ? details : []
}

/**
 * Maps any API error to human copy. Technical codes are never shown.
 * With `assistant`, network and server failures read as "assistant unavailable".
 */
export function adminErrorMessage(error, { assistant = false } = {}) {
  if (!error) return ADMIN_MESSAGES.generic
  if (error.offline) return ADMIN_MESSAGES.offline
  const code = String(error.code ?? '')
  if (CODE_MESSAGES[code]) return CODE_MESSAGES[code]
  if (code === 'validation_failed') {
    const messages = detailMessages(error).map((item) => item.message)
    if (messages.includes('managed_by_collection')) return ADMIN_MESSAGES.managedSource
    if (messages.includes('managed_by_sale')) return SALE_MESSAGES.managedBySale
    if (messages.includes('must_be_between_zero_and_expected')) return ADMIN_MESSAGES.partialRange
    if (messages.includes('must_be_integer_between_1_and_30')) return ADMIN_MESSAGES.reminderInterval
  }
  switch (error.status) {
    case 401: return ADMIN_MESSAGES.session
    case 403: return ADMIN_MESSAGES.denied
    case 409: return ADMIN_MESSAGES.conflict
    case 400:
    case 422: return ADMIN_MESSAGES.invalid
    case 429: return ADMIN_MESSAGES.rateLimited
    default:
      return assistant && (!error.status || error.status >= 500) ? ADMIN_MESSAGES.assistantUnavailable : ADMIN_MESSAGES.generic
  }
}

export function settingsErrorMessage(error) {
  return error?.offline ? ADMIN_MESSAGES.offlineSettings : adminErrorMessage(error)
}

const ACCESS_CODES = {
  cannot_modify_own_access: 'ownAccess',
  privilege_escalation_denied: 'escalation',
  permission_not_delegable: 'notDelegable',
  permission_not_delegable_at_course_scope: 'notDelegable',
  scope_denied: 'accessScope',
  grant_revoked: 'grantRevoked',
  invalid_email: 'invalidEmail',
}

/** The backend enforces anti-escalation; this only explains its refusals. */
export function accessErrorMessage(error) {
  if (error?.offline) return ADMIN_MESSAGES.offlineSettings
  const key = ACCESS_CODES[String(error?.code ?? '')]
  return key ? ADMIN_MESSAGES[key] : adminErrorMessage(error)
}

export const RECEIPT_MESSAGES = Object.freeze({
  denied: 'No tienes permiso para adjuntar comprobantes.',
  otherCourse: 'Ese comprobante pertenece a otro curso. Adjunta uno nuevo.',
  alreadyAttached: 'Ese comprobante ya está asociado a otro gasto. Adjunta uno nuevo.',
  type: 'Solo se aceptan PDF, JPG, PNG o WebP.',
  failed: 'No se pudo subir el comprobante. Inténtalo de nuevo.',
})

const RECEIPT_TYPE_CODES = ['unsupported_receipt_type', 'mime_extension_mismatch', 'unsupported_file_extension', 'file_signature_mismatch']

export function receiptErrorMessage(error, { fallback = RECEIPT_MESSAGES.failed } = {}) {
  if (error?.offline) return ADMIN_MESSAGES.offline
  const code = String(error?.code ?? '')
  const details = detailMessages(error)
  if (error?.status === 403) return code === 'feature_disabled' ? ADMIN_MESSAGES.featureDisabled : RECEIPT_MESSAGES.denied
  if (details.some((item) => item.message === 'scope_mismatch')) return RECEIPT_MESSAGES.otherCourse
  if (RECEIPT_TYPE_CODES.includes(code) || details.some((item) => item.message === 'unsupported_receipt_type')) return RECEIPT_MESSAGES.type
  if (code === 'receipt_already_attached' || code === 'receipt_reserved_by_change_set') return RECEIPT_MESSAGES.alreadyAttached
  if (code === 'upload_failed' || code === 'invalid_purpose') return RECEIPT_MESSAGES.failed
  return fallback
}
