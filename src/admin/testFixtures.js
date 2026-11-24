import { buildCampusValue, normalizeCampusContext } from '../account/campusContext.js'

export function rawMembership({
  courseId = 'course-a',
  name = '5to A',
  adminPermissions = [],
  permissions = ['campus.view'],
  features = {},
  ai = {},
} = {}) {
  return {
    organization: { id: 'org-1', name: 'ITESA', short_name: 'ITESA', timezone: 'America/Santo_Domingo' },
    course: { id: courseId, name, code: 'ELO-5A', specialty: 'Electrónica', section: 'A', level: '5' },
    membership: { kind: 'student', is_student: true, student_id: 'st-1', list_number: 7, student_code: 'M-7' },
    permissions,
    admin_permissions: adminPermissions,
    scopes: [],
    features,
    ai,
    settings: { timezone: 'America/Santo_Domingo', currency: 'DOP' },
  }
}

export function campusWith(memberships, preferredCourseId = null, extra = {}) {
  const context = normalizeCampusContext({
    memberships,
    default_course_id: memberships[0]?.course.id ?? null,
    default_organization_id: 'org-1',
  })
  return buildCampusValue(context, preferredCourseId, extra)
}

export const TREASURER = [
  'campus.collections.view',
  'campus.collections.manage',
  'campus.collections.payments.manage',
  'campus.transparency.view',
  'campus.transparency.manage',
  'campus.sales.view',
  'campus.sales.manage',
]

export function rawCollection(overrides = {}) {
  return {
    id: 'col-1',
    title: 'Aguinaldo',
    description: null,
    amount_per_member_cents: 2000,
    currency: 'DOP',
    due_at: '2026-12-01',
    status: 'open',
    visibility: 'summary',
    closed_at: null,
    summary: {
      participants_count: 3,
      paid_count: 1,
      partial_count: 1,
      pending_count: 1,
      exempt_count: 0,
      expected_total_cents: 6000,
      collected_total_cents: 3000,
      remaining_total_cents: 3000,
      progress_percentage: 50,
    },
    payments: [
      rawPayment({ student_id: 's1', list_number: 1, name: 'Ana Pérez', status: 'paid', paid_amount_cents: 2000, remaining_amount_cents: 0 }),
      rawPayment({ student_id: 's2', list_number: 2, name: 'José Núñez', status: 'partial', paid_amount_cents: 1000, remaining_amount_cents: 1000 }),
      rawPayment({ student_id: 's3', list_number: 12, name: 'Luis Gómez', status: 'pending' }),
    ],
    reminders: {
      enabled: true,
      interval_days: 3,
      eligible_count: 2,
      last_run_at: null,
      next_run_at: '2026-11-26',
      reminders_sent_total: 4,
    },
    ...overrides,
  }
}

export function rawPayment(overrides = {}) {
  return {
    id: `p-${overrides.student_id ?? 'x'}`,
    student_id: 's',
    list_number: 1,
    name: 'Estudiante',
    status: 'pending',
    expected_amount_cents: 2000,
    paid_amount_cents: 0,
    remaining_amount_cents: 2000,
    paid_at: null,
    last_reminder_at: null,
    reminder_count: 0,
    recorded_by: null,
    reverted_at: null,
    note: null,
    ...overrides,
  }
}
