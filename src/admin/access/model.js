/** Human labels for backend role presets. Authorization never depends on these names. */
export const ROLE_LABELS = Object.freeze({
  ORGANIZATION_ADMIN: 'Administrador de la organización',
  COURSE_ADMIN: 'Administrador del curso',
  TEACHER_EDITOR: 'Profesor / Editor',
  TREASURER: 'Tesorero',
  READ_ONLY: 'Solo lectura',
})
const ROLE_ORDER = ['COURSE_ADMIN', 'TEACHER_EDITOR', 'TREASURER', 'READ_ONLY', 'ORGANIZATION_ADMIN']

export const GROUP_LABELS = Object.freeze({
  general: 'General',
  courses: 'Curso',
  assignments: 'Asignaciones',
  resources: 'Material',
  collections: 'Tesorería',
  sales: 'Ventas',
  transparency: 'Aportes y gastos',
  schedule: 'Horario',
  calendar: 'Calendario',
  students: 'Estudiantes',
  subjects: 'Materias',
  notifications: 'Notificaciones',
  ai: 'IA',
  access: 'Acceso',
  settings: 'Configuración',
  gallery: 'Galería',
  organizations: 'Organización',
})
const GROUP_ORDER = Object.keys(GROUP_LABELS)

export const PERMISSION_LABELS = Object.freeze({
  'campus.view': 'Entrar a Campus',
  'campus.courses.view': 'Ver el curso',
  'campus.courses.manage': 'Gestionar el curso',
  'campus.assignments.view': 'Ver',
  'campus.assignments.create': 'Crear',
  'campus.assignments.edit': 'Editar',
  'campus.assignments.delete': 'Eliminar',
  'campus.resources.upload': 'Subir material',
  'campus.resources.delete': 'Eliminar material',
  'campus.collections.view': 'Ver tesorería',
  'campus.collections.manage': 'Gestionar hojas',
  'campus.collections.payments.manage': 'Registrar pagos',
  'campus.sales.view': 'Ver ventas',
  'campus.sales.manage': 'Gestionar ventas',
  'campus.transparency.view': 'Ver aportes y gastos',
  'campus.transparency.manage': 'Registrar aportes y gastos',
  'campus.schedule.view': 'Ver horario',
  'campus.schedule.manage': 'Gestionar horario',
  'campus.calendar.view': 'Ver calendario',
  'campus.calendar.manage': 'Gestionar calendario',
  'campus.students.view': 'Ver estudiantes',
  'campus.students.manage': 'Gestionar estudiantes',
  'campus.subjects.view': 'Ver materias',
  'campus.subjects.manage': 'Gestionar materias',
  'campus.notifications.view': 'Ver notificaciones',
  'campus.notifications.send': 'Enviar notificaciones',
  'campus.ai.use': 'Usar el asistente',
  'campus.ai.admin': 'IA administrativa',
  'campus.access.view': 'Ver accesos',
  'campus.access.manage': 'Gestionar accesos',
  'campus.settings.view': 'Ver configuración',
  'campus.settings.manage': 'Cambiar configuración',
  'campus.gallery.manage': 'Gestionar galería',
})

export const GRANT_STATUS_LABELS = Object.freeze({ active: 'Activo', pending: 'Pendiente', revoked: 'Revocado' })

export const GRANT_FILTERS = Object.freeze([
  { value: 'all', label: 'Todos' },
  { value: 'active', label: 'Activos' },
  { value: 'pending', label: 'Pendientes' },
  { value: 'revoked', label: 'Revocados' },
])

export const roleLabel = (name) => ROLE_LABELS[name] ?? name
export const permissionLabel = (key, catalog = []) => PERMISSION_LABELS[key] ?? catalog.find((item) => item.key === key)?.description ?? key

export function normalizeRole(raw) {
  return {
    id: raw.id,
    name: raw.name,
    label: roleLabel(raw.name),
    description: raw.description ?? null,
    permissions: raw.campus_permissions,
    delegable: raw.delegable,
  }
}

export function sortRoles(roles) {
  const rank = (name) => {
    const index = ROLE_ORDER.indexOf(name)
    return index === -1 ? ROLE_ORDER.length : index
  }
  return [...roles].sort((a, b) => rank(a.name) - rank(b.name) || a.label.localeCompare(b.label, 'es'))
}

export function normalizePermission(raw) {
  return { key: raw.key, description: raw.description ?? null, group: raw.group, delegable: raw.delegable }
}

export function normalizeGrant(raw) {
  return {
    id: raw.id,
    email: raw.email,
    scopeType: raw.scope_type,
    organizationId: raw.organization_id,
    courseId: raw.course_id,
    roleId: raw.role_id,
    roleName: raw.role_name,
    permissions: raw.permissions ?? [],
    effectivePermissions: raw.effective_permissions ?? [],
    status: raw.status,
    createdAt: raw.created_at,
    revokedAt: raw.revoked_at,
  }
}

export function grantTypeLabel(grant) {
  if (grant.roleName && grant.permissions.length) return `${roleLabel(grant.roleName)} + permisos adicionales`
  if (grant.roleName) return roleLabel(grant.roleName)
  return 'Personalizado'
}

/** Grants for this course plus organization-wide grants of its organization. */
export function grantsForCourse(grants, membership) {
  return grants.filter((grant) => grant.courseId === membership.courseId
    || (grant.scopeType === 'organization' && grant.organizationId === membership.organization.id))
}

export function filterGrants(grants, { filter = 'all', query = '' } = {}) {
  const text = String(query).trim().toLowerCase()
  return grants.filter((grant) => (filter === 'all' || grant.status === filter) && (!text || grant.email.toLowerCase().includes(text)))
}

export function countGrants(grants) {
  return grants.reduce((counts, grant) => ({ ...counts, [grant.status]: (counts[grant.status] ?? 0) + 1 }), { active: 0, pending: 0, revoked: 0 })
}

export const isOwnGrant = (grant, email) => Boolean(email) && grant.email.toLowerCase() === String(email).toLowerCase()

/** Groups campus.* permission keys by catalog group, in a stable order. */
export function groupPermissions(keys, catalog = []) {
  const groups = new Map()
  for (const key of keys) {
    if (!key.startsWith('campus.')) continue
    const segment = key.split('.')[1]
    const group = catalog.find((item) => item.key === key)?.group ?? (segment === 'view' ? 'general' : segment)
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group).push(key)
  }
  const rank = (group) => {
    const index = GROUP_ORDER.indexOf(group)
    return index === -1 ? GROUP_ORDER.length : index
  }
  return [...groups]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([group, list]) => ({ group, label: GROUP_LABELS[group] ?? group, keys: list }))
}

export const normalizeEmail = (value) => String(value ?? '').trim().toLowerCase()
export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(value))

export function grantPayload({ email, membership, roleId = null, permissions = [] }) {
  const body = {
    email: normalizeEmail(email),
    scope_type: 'course',
    organization_id: membership.organization.id,
    course_id: membership.courseId,
  }
  if (roleId) body.role_id = roleId
  else body.permissions = [...new Set(permissions)].sort()
  return body
}

const sameSet = (a, b) => a.length === b.length && [...a].sort().every((value, index) => value === [...b].sort()[index])

export function grantChanges(grant, { roleId = null, permissions = [] }) {
  const changes = {}
  if ((roleId ?? null) !== (grant.roleId ?? null)) changes.role_id = roleId ?? null
  const next = roleId ? [] : [...new Set(permissions)].sort()
  if (!sameSet(next, grant.permissions)) changes.permissions = next
  return changes
}
