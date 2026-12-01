export const PERMISSIONS = Object.freeze({
  ASSIGNMENTS_VIEW: 'campus.assignments.view',
  ASSIGNMENTS_CREATE: 'campus.assignments.create',
  ASSIGNMENTS_EDIT: 'campus.assignments.edit',
  ASSIGNMENTS_DELETE: 'campus.assignments.delete',
  RESOURCES_UPLOAD: 'campus.resources.upload',
  RESOURCES_DELETE: 'campus.resources.delete',
  COLLECTIONS_VIEW: 'campus.collections.view',
  COLLECTIONS_MANAGE: 'campus.collections.manage',
  PAYMENTS_MANAGE: 'campus.collections.payments.manage',
  SALES_VIEW: 'campus.sales.view',
  SALES_MANAGE: 'campus.sales.manage',
  TRANSPARENCY_VIEW: 'campus.transparency.view',
  TRANSPARENCY_MANAGE: 'campus.transparency.manage',
  SCHEDULE_VIEW: 'campus.schedule.view',
  SCHEDULE_MANAGE: 'campus.schedule.manage',
  CALENDAR_VIEW: 'campus.calendar.view',
  CALENDAR_MANAGE: 'campus.calendar.manage',
  STUDENTS_VIEW: 'campus.students.view',
  STUDENTS_MANAGE: 'campus.students.manage',
  SUBJECTS_VIEW: 'campus.subjects.view',
  SUBJECTS_MANAGE: 'campus.subjects.manage',
  NOTIFICATIONS_VIEW: 'campus.notifications.view',
  NOTIFICATIONS_SEND: 'campus.notifications.send',
  AI_USE: 'campus.ai.use',
  AI_ADMIN: 'campus.ai.admin',
  ACCESS_VIEW: 'campus.access.view',
  ACCESS_MANAGE: 'campus.access.manage',
  INTEGRATIONS_VIEW: 'campus.integrations.view',
  INTEGRATIONS_MANAGE: 'campus.integrations.manage',
  SETTINGS_VIEW: 'campus.settings.view',
  SETTINGS_MANAGE: 'campus.settings.manage',
})

export const DEFAULT_TIMEZONE = 'America/Santo_Domingo'

/** Supports exact keys and trailing wildcards such as `campus.collections.*`. */
export function hasPermission(granted, permission) {
  if (!Array.isArray(granted) || !permission) return false
  return granted.some((entry) => entry === permission
    || (entry.endsWith('.*') && permission.startsWith(entry.slice(0, -1))))
}

/** Everything the UI is allowed to decide comes from here, never from role names. */
export function capabilitiesFor(membership) {
  const permissions = membership?.permissions ?? []
  const adminPermissions = membership?.adminPermissions ?? []
  const features = membership?.features ?? {}
  const ai = membership?.ai ?? {}
  const can = (permission) => hasPermission(permissions, permission)
  const canAdmin = (permission) => hasPermission(adminPermissions, permission)
  const canAdminAny = (...list) => list.some(canAdmin)
  const featureEnabled = (key) => ['external_integrations', 'public_sheets'].includes(key) ? features[key] === true : features[key] !== false

  return {
    membership: membership ?? null,
    courseId: membership?.courseId ?? null,
    can,
    canAdmin,
    canAdminAny,
    featureEnabled,
    canUseMemberAI: () => ai.member === true && featureEnabled('ai'),
    canUseAdminAI: () => ai.admin === true && featureEnabled('ai') && canAdmin(PERMISSIONS.AI_ADMIN),
    currency: membership?.settings?.currency ?? null,
    timezone: membership?.settings?.timezone ?? DEFAULT_TIMEZONE,
  }
}

export const ADMIN_MODULES = Object.freeze([
  {
    key: 'asignaciones',
    label: 'Asignaciones',
    visible: (c) => c.canAdminAny(
      PERMISSIONS.ASSIGNMENTS_VIEW,
      PERMISSIONS.ASSIGNMENTS_CREATE,
      PERMISSIONS.ASSIGNMENTS_EDIT,
      PERMISSIONS.ASSIGNMENTS_DELETE,
    ),
  },
  {
    key: 'tesoreria',
    label: 'Tesorería',
    visible: (c) => (c.featureEnabled('collections') && c.canAdmin(PERMISSIONS.COLLECTIONS_VIEW))
      || (c.featureEnabled('transparency') && c.canAdminAny(PERMISSIONS.TRANSPARENCY_VIEW, PERMISSIONS.SALES_VIEW)),
  },
  { key: 'horario', label: 'Horario', visible: (c) => c.canAdminAny(PERMISSIONS.SCHEDULE_VIEW, PERMISSIONS.SCHEDULE_MANAGE) },
  { key: 'calendario', label: 'Calendario', visible: (c) => c.canAdminAny(PERMISSIONS.CALENDAR_VIEW, PERMISSIONS.CALENDAR_MANAGE) },
  { key: 'estudiantes', label: 'Estudiantes', visible: (c) => c.canAdminAny(PERMISSIONS.STUDENTS_VIEW, PERMISSIONS.STUDENTS_MANAGE) },
  { key: 'materias', label: 'Materias', visible: (c) => c.canAdminAny(PERMISSIONS.SUBJECTS_VIEW, PERMISSIONS.SUBJECTS_MANAGE) },
  {
    key: 'notificaciones',
    label: 'Notificaciones',
    visible: (c) => c.featureEnabled('notifications')
      && c.canAdminAny(PERMISSIONS.NOTIFICATIONS_VIEW, PERMISSIONS.NOTIFICATIONS_SEND),
  },
  { key: 'ia', label: 'IA', visible: (c) => c.canAdmin(PERMISSIONS.SETTINGS_VIEW) || c.canUseAdminAI() },
  { key: 'acceso', label: 'Acceso', visible: (c) => c.canAdminAny(PERMISSIONS.ACCESS_VIEW, PERMISSIONS.ACCESS_MANAGE) },
  { key: 'integraciones', label: 'Integraciones', visible: (c) => c.canAdmin(PERMISSIONS.INTEGRATIONS_VIEW) },
  {
    key: 'configuracion',
    label: 'Configuración',
    visible: (c) => c.canAdminAny(PERMISSIONS.SETTINGS_VIEW, PERMISSIONS.SETTINGS_MANAGE),
  },
])

export function visibleAdminModules(capabilities) {
  if (!capabilities) return []
  return ADMIN_MODULES.filter((module) => module.visible(capabilities))
}

export function canOpenAdminModule(capabilities, key) {
  return visibleAdminModules(capabilities).some((module) => module.key === key)
}

export function treasuryPermissions(capabilities) {
  const collections = capabilities.featureEnabled('collections')
  const transparency = capabilities.featureEnabled('transparency')
  return {
    // The aggregated admin treasury endpoint requires the collections feature, even for
    // transparency viewers, so totals are only requested when it will be accepted.
    viewTotals: collections && capabilities.canAdminAny(PERMISSIONS.COLLECTIONS_VIEW, PERMISSIONS.TRANSPARENCY_VIEW),
    viewCollections: collections && capabilities.canAdmin(PERMISSIONS.COLLECTIONS_VIEW),
    manageCollections: collections && capabilities.canAdmin(PERMISSIONS.COLLECTIONS_MANAGE),
    managePayments: collections && capabilities.canAdmin(PERMISSIONS.PAYMENTS_MANAGE),
    viewTransparency: transparency && capabilities.canAdmin(PERMISSIONS.TRANSPARENCY_VIEW),
    manageTransparency: transparency && capabilities.canAdmin(PERMISSIONS.TRANSPARENCY_MANAGE),
    viewSales: transparency && capabilities.canAdmin(PERMISSIONS.SALES_VIEW),
    manageSales: transparency && capabilities.canAdmin(PERMISSIONS.SALES_VIEW) && capabilities.canAdmin(PERMISSIONS.SALES_MANAGE),
  }
}
