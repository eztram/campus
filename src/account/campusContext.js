import { capabilitiesFor, visibleAdminModules } from '../admin/permissions.js'

/** Normalizes one membership from `GET /api/account/context`. */
export function normalizeMembership(raw) {
  return {
    courseId: raw.course.id,
    organization: {
      id: raw.organization.id,
      name: raw.organization.name,
      shortName: raw.organization.short_name,
      timezone: raw.organization.timezone,
    },
    course: {
      id: raw.course.id,
      name: raw.course.name,
      code: raw.course.code,
      specialty: raw.course.specialty,
      section: raw.course.section,
      level: raw.course.level,
    },
    membership: {
      kind: raw.membership.kind,
      isStudent: raw.membership.is_student,
      studentId: raw.membership.student_id,
      listNumber: raw.membership.list_number,
      studentCode: raw.membership.student_code,
    },
    permissions: raw.permissions ?? [],
    adminPermissions: raw.admin_permissions ?? [],
    scopes: raw.scopes ?? [],
    features: raw.features ?? {},
    ai: raw.ai ?? {},
    settings: {
      timezone: raw.settings?.timezone,
      currency: raw.settings?.currency,
    },
  }
}

export function normalizeCampusContext(raw) {
  return {
    memberships: (raw?.memberships ?? []).map(normalizeMembership),
    defaultCourseId: raw?.default_course_id ?? null,
    defaultOrganizationId: raw?.default_organization_id ?? null,
  }
}

export const EMPTY_CONTEXT = Object.freeze({ memberships: [], defaultCourseId: null, defaultOrganizationId: null })

/** Picks the stored course, then the backend default, then the first membership. */
export function resolveActiveMembership(context, preferredCourseId) {
  const memberships = context?.memberships ?? []
  return memberships.find((item) => item.courseId === preferredCourseId)
    ?? memberships.find((item) => item.courseId === context?.defaultCourseId)
    ?? memberships[0]
    ?? null
}

export function administrableMemberships(context) {
  return (context?.memberships ?? []).filter((item) => visibleAdminModules(capabilitiesFor(item)).length > 0)
}

export function buildCampusValue(context, preferredCourseId, extra = {}) {
  const resolved = context ?? EMPTY_CONTEXT
  const active = resolveActiveMembership(resolved, preferredCourseId)
  return {
    status: 'ready',
    context: resolved,
    active,
    capabilities: capabilitiesFor(active),
    administrable: administrableMemberships(resolved),
    setActiveCourse: () => false,
    refresh: () => {},
    ...extra,
  }
}

export function accountKey(account) {
  return account?.user?.id ?? account?.user?.sub ?? account?.user?.email ?? 'current'
}
