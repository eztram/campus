import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import {
  ASSIGNMENT_MESSAGES,
  assignmentChanges,
  assignmentErrorMessage,
  assignmentPayload,
  assignmentPermissions,
  filterAssignments,
  formatDue,
  groupAssignments,
  isSafeLink,
  isYoutubeLink,
  normalizeAdminAssignment,
  toDueAt,
  toLocalInputs,
  uploadProblem,
  validateAssignment,
} from './assignments/model.js'
import { AssignmentGroups, ResourceRow, SavedNotice } from './assignments/AssignmentPages.jsx'
import {
  countGrants,
  filterGrants,
  grantChanges,
  grantPayload,
  grantTypeLabel,
  grantsForCourse,
  groupPermissions,
  isOwnGrant,
  isValidEmail,
  normalizeGrant,
  normalizeRole,
  sortRoles,
} from './access/model.js'
import { GrantDetail, GrantList, PermissionGroups } from './access/AccessPages.jsx'
import { changeLabel, createdAssignmentId, normalizeAdminReply, normalizeAiSettings, settingPatch } from './ai/model.js'
import { AiSettings, ProposalCard } from './ai/SettingsPages.jsx'
import { ADMIN_MESSAGES, accessErrorMessage, adminErrorMessage } from './errors.js'
import { capabilitiesFor } from './permissions.js'
import { normalizeMembership } from '../account/campusContext.js'
import { rawMembership } from './testFixtures.js'

const TZ = 'America/Santo_Domingo'
const render = (element) => renderToStaticMarkup(<MemoryRouter>{element}</MemoryRouter>)

function rawAssignment(overrides = {}) {
  return {
    id: 'a1',
    title: 'Informe de laboratorio',
    description: 'Medir resistencias',
    subject_id: 'sub-1',
    subject_name: 'ELO_5',
    subject_display_name: 'Taller',
    type: 'homework',
    due_at: '2026-11-25T15:00:00Z',
    status: 'pending',
    resources: [],
    updated_at: '2026-11-20T10:00:00Z',
    ...overrides,
  }
}

describe('assignment model', () => {
  const now = new Date('2026-11-23T16:00:00Z')
  const list = [
    normalizeAdminAssignment(rawAssignment()),
    normalizeAdminAssignment(rawAssignment({ id: 'a2', title: 'Examen final', type: 'exam', due_at: '2026-11-20T15:00:00Z' })),
    normalizeAdminAssignment(rawAssignment({ id: 'a3', title: 'Lectura libre', due_at: null, subject_id: 'sub-2', subject_display_name: 'Sociales' })),
  ]

  it('filters by search, status window and subject', () => {
    expect(filterAssignments(list, { query: 'taller informe' }, now).map((a) => a.id)).toEqual(['a1'])
    expect(filterAssignments(list, { filter: 'overdue' }, now).map((a) => a.id)).toEqual(['a2'])
    expect(filterAssignments(list, { filter: 'nodate' }, now).map((a) => a.id)).toEqual(['a3'])
    expect(filterAssignments(list, { subjectId: 'sub-2' }, now).map((a) => a.id)).toEqual(['a3'])
  })

  it('groups upcoming, undated and past', () => {
    expect(groupAssignments(list, now).map((group) => [group.key, group.items.map((a) => a.id)])).toEqual([
      ['upcoming', ['a1']],
      ['nodate', ['a3']],
      ['past', ['a2']],
    ])
  })

  it('round-trips due dates in the course timezone', () => {
    expect(toLocalInputs('2026-11-25T15:00:00Z', TZ)).toEqual({ date: '2026-11-25', time: '11:00' })
    expect(toDueAt('2026-11-25', '11:00')).toBe('2026-11-25T11:00')
    expect(toDueAt('2026-11-25', '')).toBe('2026-11-25T08:00')
    expect(toDueAt('', '11:00')).toBeNull()
  })

  it('validates, builds payloads and diffs edits', () => {
    expect(validateAssignment({ subjectId: '', title: ' ', date: '', time: '', type: 'x' })).toEqual({
      subjectId: 'Elige una materia.',
      title: 'Escribe un título.',
      date: 'Elige la fecha de entrega.',
      type: 'Elige un tipo.',
    })
    const form = { subjectId: 's', title: ' Tarea ', description: '', date: '2026-11-25', time: '10:00', type: 'homework' }
    expect(assignmentPayload(form)).toEqual({ subject_id: 's', title: 'Tarea', type: 'homework', due_at: '2026-11-25T10:00', status: 'pending' })
    expect(assignmentChanges(form, { ...form })).toEqual({})
    expect(assignmentChanges(form, { ...form, time: '12:00', description: 'x' })).toEqual({ description: 'x', due_at: '2026-11-25T12:00' })
  })

  it('formats due dates relative to today', () => {
    expect(formatDue('2026-11-23T20:00:00Z', TZ, now)).toMatch(/^Hoy · /)
    expect(formatDue('2026-11-24T20:00:00Z', TZ, now)).toMatch(/^Mañana · /)
    expect(formatDue('2026-11-26T20:00:00Z', TZ, now)).toMatch(/^Jueves · /)
    expect(formatDue(null, TZ, now)).toBe('Sin fecha')
  })

  it('validates uploads and links', () => {
    expect(uploadProblem({ name: 'a.exe', size: 1 })).toBe('type')
    expect(uploadProblem({ name: 'a.PDF', size: 26 * 1024 * 1024 })).toBe('size')
    expect(uploadProblem({ name: 'a.docx', size: 10 })).toBeNull()
    expect(isSafeLink('https://example.com')).toBe(true)
    expect(isSafeLink('javascript:alert(1)')).toBe(false)
    expect(isSafeLink('https://user:pw@example.com')).toBe(false)
    expect(isYoutubeLink('https://www.youtube.com/watch?v=x')).toBe(true)
    expect(isYoutubeLink('https://vimeo.com/1')).toBe(false)
  })

  it('maps upload and permission errors', () => {
    expect(assignmentErrorMessage({ status: 413 })).toBe(ASSIGNMENT_MESSAGES.tooLarge)
    expect(assignmentErrorMessage({ status: 400, code: 'file_signature_mismatch' })).toBe(ASSIGNMENT_MESSAGES.fileType)
    expect(assignmentErrorMessage({ status: 403, code: 'subject_scope_denied' })).toBe(ADMIN_MESSAGES.denied)
  })

  it('derives permissions from admin_permissions and features', () => {
    const caps = capabilitiesFor(normalizeMembership(rawMembership({
      adminPermissions: ['campus.assignments.view', 'campus.assignments.edit', 'campus.resources.upload', 'campus.notifications.send'],
      features: { notifications: false },
    })))
    expect(assignmentPermissions(caps)).toMatchObject({ create: false, edit: true, delete: false, upload: true, notify: false })
  })
})

describe('assignment screens', () => {
  it('renders groups with menu only when allowed', () => {
    const list = [normalizeAdminAssignment(rawAssignment({ resources: [{ id: 'r', type: 'link', url: 'https://x.do' }] }))]
    const now = new Date('2026-11-23T16:00:00Z')
    const html = render(<AssignmentGroups assignments={list} timeZone={TZ} now={now} canMenu onMenu={() => {}} />)
    expect(html).toContain('Próximas')
    expect(html).toContain('href="/administrar/asignaciones/a1"')
    expect(html).toContain('Opciones de Informe de laboratorio')
    expect(html).toContain('assignment-row-resources')
    const readOnly = render(<AssignmentGroups assignments={list} timeZone={TZ} now={now} canMenu={false} onMenu={() => {}} />)
    expect(readOnly).not.toContain('Opciones de')
    expect(render(<AssignmentGroups assignments={[]} timeZone={TZ} now={now} />)).toContain('No hay asignaciones que coincidan.')
  })

  it('only links to safe resource locations', () => {
    const safe = renderToStaticMarkup(<ResourceRow resource={{ id: 'r', type: 'link', url: 'https://ok.do', title: 'Guía' }} canDelete onDelete={() => {}} />)
    expect(safe).toContain('href="https://ok.do/"')
    expect(safe).toContain('Eliminar Guía')
    const unsafe = renderToStaticMarkup(<ResourceRow resource={{ id: 'r', type: 'link', url: 'javascript:alert(1)' }} />)
    expect(unsafe).not.toContain('href=')
  })

  it('offers to notify the course after saving', () => {
    const assignment = normalizeAdminAssignment(rawAssignment())
    const saved = renderToStaticMarkup(<SavedNotice state="guardada" assignment={assignment} canNotify notifyState={{ status: 'idle' }} />)
    expect(saved).toContain('Notificar al curso')
    const created = renderToStaticMarkup(<SavedNotice state="creada" assignment={assignment} canNotify notifyState={{ status: 'idle' }} />)
    expect(created).toContain('la recibirán automáticamente')
  })
})

const membership = { courseId: 'course-a', organization: { id: 'org-1' } }

describe('access model', () => {
  const grants = [
    normalizeGrant({ id: 'g1', email: 'Ana@x.do', scope_type: 'course', course_id: 'course-a', organization_id: 'org-1', role_id: 'r1', role_name: 'TREASURER', permissions: [], effective_permissions: ['campus.collections.view'], status: 'active' }),
    normalizeGrant({ id: 'g2', email: 'luis@x.do', scope_type: 'organization', organization_id: 'org-1', role_name: null, permissions: ['campus.sales.view'], status: 'pending' }),
    normalizeGrant({ id: 'g3', email: 'otro@x.do', scope_type: 'course', course_id: 'course-b', organization_id: 'org-1', status: 'active' }),
  ]

  it('keeps grants of this course and of the organization only', () => {
    expect(grantsForCourse(grants, membership).map((grant) => grant.id)).toEqual(['g1', 'g2'])
  })

  it('filters, counts and labels grants', () => {
    expect(filterGrants(grants, { filter: 'pending' }).map((grant) => grant.id)).toEqual(['g2'])
    expect(filterGrants(grants, { query: 'ANA' }).map((grant) => grant.id)).toEqual(['g1'])
    expect(countGrants(grants)).toEqual({ active: 2, pending: 1, revoked: 0 })
    expect(grantTypeLabel(grants[0])).toBe('Tesorero')
    expect(grantTypeLabel(grants[1])).toBe('Personalizado')
    expect(isOwnGrant(grants[0], 'ana@x.do')).toBe(true)
  })

  it('orders presets with human labels', () => {
    const roles = sortRoles([
      normalizeRole({ id: '1', name: 'READ_ONLY', campus_permissions: [] }),
      normalizeRole({ id: '2', name: 'COURSE_ADMIN', campus_permissions: [] }),
      normalizeRole({ id: '3', name: 'CUSTOM_X', campus_permissions: [] }),
    ])
    expect(roles.map((role) => role.label)).toEqual(['Administrador del curso', 'Solo lectura', 'CUSTOM_X'])
  })

  it('builds course-scoped payloads and minimal edits', () => {
    expect(grantPayload({ email: ' Ana@X.do ', membership, roleId: 'r1' }))
      .toEqual({ email: 'ana@x.do', scope_type: 'course', organization_id: 'org-1', course_id: 'course-a', role_id: 'r1' })
    expect(grantPayload({ email: 'a@b.co', membership, permissions: ['b', 'a', 'a'] }).permissions).toEqual(['a', 'b'])
    expect(grantChanges(grants[0], { roleId: 'r1' })).toEqual({})
    expect(grantChanges(grants[0], { roleId: null, permissions: ['campus.sales.view'] }))
      .toEqual({ role_id: null, permissions: ['campus.sales.view'] })
    expect(isValidEmail('x@y.do')).toBe(true)
    expect(isValidEmail('x@y')).toBe(false)
  })

  it('groups permissions by module', () => {
    const groups = groupPermissions(['campus.view', 'campus.sales.view', 'campus.collections.view', 'other.x'])
    expect(groups.map((group) => group.label)).toEqual(['General', 'Tesorería', 'Ventas'])
  })

  it('explains anti-escalation refusals', () => {
    expect(accessErrorMessage({ status: 403, code: 'privilege_escalation_denied' })).toBe(ADMIN_MESSAGES.escalation)
    expect(accessErrorMessage({ status: 403, code: 'cannot_modify_own_access' })).toBe(ADMIN_MESSAGES.ownAccess)
    expect(accessErrorMessage({ offline: true })).toBe(ADMIN_MESSAGES.offlineSettings)
  })
})

describe('access screens', () => {
  const grant = normalizeGrant({ id: 'g1', email: 'ana@x.do', scope_type: 'course', course_id: 'course-a', role_name: 'TREASURER', permissions: [], effective_permissions: ['campus.collections.view'], status: 'active' })

  it('lists grants with counts and hides Dar acceso without manage', () => {
    const props = { grants: [grant], courseName: '5to A', filter: 'all', query: '', onFilter: () => {}, onQuery: () => {}, online: true, onNew: () => {} }
    const html = render(<GrantList {...props} canManage />)
    expect(html).toContain('5to A · 1 activo · 0 pendientes')
    expect(html).toContain('Dar acceso')
    expect(html).toContain('href="/administrar/acceso/g1"')
    expect(render(<GrantList {...props} canManage={false} />)).not.toContain('Dar acceso')
  })

  it('makes your own access read-only', () => {
    const props = { grant, catalog: [], courseName: '5to A', canManage: true, online: true, onEdit: () => {}, onRevoke: () => {} }
    expect(render(<GrantDetail {...props} own={false} />)).toContain('Revocar acceso')
    const own = render(<GrantDetail {...props} own />)
    expect(own).toContain('Este es tu propio acceso.')
    expect(own).not.toContain('Revocar acceso')
    expect(renderToStaticMarkup(<PermissionGroups keys={['campus.collections.view']} catalog={[]} />)).toContain('Ver tesorería')
  })
})

describe('ai', () => {
  it('normalizes proposals and labels changes', () => {
    const reply = normalizeAdminReply({
      conversation_id: 'c1',
      message: 'Listo',
      change_set: { id: 'cs1', status: 'pending', changes: [{ action: 'create_assignment', data: { title: 'Leer', subject_id: 's1', type: 'reading' } }] },
    })
    expect(reply.proposal.changes[0]).toMatchObject({ id: 'cs1-0', title: 'Leer', subjectId: 's1' })
    expect(changeLabel({ action: 'create_assignment' })).toBe('Crear asignación')
    expect(changeLabel({ action: 'weird' })).toBe('Cambio')
    expect(createdAssignmentId({ results: [{ id: 'x', subject_id: 's' }] })).toBe('x')
    expect(normalizeAdminReply({ message: 'hola' }).proposal).toBeNull()
  })

  it('maps settings and shows assistant failures humanly', () => {
    const settings = normalizeAiSettings({ effective: { features: { ai: true }, ai: { enabled: true, members_enabled: false, admin_enabled: true }, currency: 'DOP' } })
    expect(settings).toMatchObject({ platformAI: true, aiEnabled: true, aiMembersEnabled: false })
    expect(settingPatch('aiMembersEnabled', true)).toEqual({ ai_members_enabled: true })
    expect(adminErrorMessage({ status: 502 }, { assistant: true })).toBe(ADMIN_MESSAGES.assistantUnavailable)
    expect(adminErrorMessage({ status: 502 })).toBe(ADMIN_MESSAGES.generic)
  })

  it('renders read-only settings and disabled switches when the platform has no AI', () => {
    const base = { platformAI: true, aiEnabled: true, aiMembersEnabled: false, aiAdminEnabled: true }
    expect(renderToStaticMarkup(<AiSettings settings={base} canManage={false} />)).toContain('No permitido')
    const off = renderToStaticMarkup(<AiSettings settings={{ ...base, platformAI: false }} canManage />)
    expect(off).toContain('La IA no está disponible para esta organización.')
    expect(off).toContain('disabled')
  })

  it('only offers apply/discard on pending proposals', () => {
    const proposal = { id: 'cs1', changes: [{ id: '1', action: 'create_assignment', title: 'Leer' }] }
    expect(renderToStaticMarkup(<ProposalCard proposal={proposal} state="pending" />)).toContain('Aplicar')
    const applied = renderToStaticMarkup(<ProposalCard proposal={proposal} state="applied" />)
    expect(applied).toContain('Aplicado')
    expect(applied).not.toContain('Aplicar<')
  })
})
