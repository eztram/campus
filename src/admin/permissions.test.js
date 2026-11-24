import { describe, expect, it } from 'vitest'
import { normalizeMembership } from '../account/campusContext.js'
import {
  canOpenAdminModule,
  capabilitiesFor,
  hasPermission,
  treasuryPermissions,
  visibleAdminModules,
} from './permissions.js'
import { TREASURER, rawMembership } from './testFixtures.js'

const caps = (options) => capabilitiesFor(normalizeMembership(rawMembership(options)))
const keys = (capabilities) => visibleAdminModules(capabilities).map((module) => module.key)

describe('permission matching', () => {
  it('matches exact keys and trailing wildcards only', () => {
    expect(hasPermission(['campus.sales.view'], 'campus.sales.view')).toBe(true)
    expect(hasPermission(['campus.collections.*'], 'campus.collections.payments.manage')).toBe(true)
    expect(hasPermission(['campus.collections.*'], 'campus.sales.view')).toBe(false)
    expect(hasPermission(undefined, 'campus.sales.view')).toBe(false)
  })

  it('treats missing features as enabled and explicit false as disabled', () => {
    const capabilities = caps({ features: { collections: false } })
    expect(capabilities.featureEnabled('transparency')).toBe(true)
    expect(capabilities.featureEnabled('collections')).toBe(false)
  })
})

describe('admin modules', () => {
  it('shows nothing to a plain member', () => {
    expect(keys(caps())).toEqual([])
  })

  it('depends on admin_permissions, never on the role name', () => {
    const membership = normalizeMembership({ ...rawMembership(), role_name: 'COURSE_ADMIN' })
    expect(visibleAdminModules(capabilitiesFor(membership))).toEqual([])
  })

  it('shows treasury to a treasurer and hides it when both money features are off', () => {
    expect(keys(caps({ adminPermissions: TREASURER }))).toEqual(['tesoreria'])
    expect(keys(caps({ adminPermissions: TREASURER, features: { collections: false, transparency: false } }))).toEqual([])
  })

  it('shows treasury through sales alone when collections are disabled', () => {
    const capabilities = caps({ adminPermissions: ['campus.sales.view'], features: { collections: false } })
    expect(canOpenAdminModule(capabilities, 'tesoreria')).toBe(true)
  })

  it('keeps production module order', () => {
    const all = caps({
      adminPermissions: [
        'campus.assignments.view', 'campus.collections.view', 'campus.schedule.view', 'campus.calendar.view',
        'campus.students.view', 'campus.subjects.view', 'campus.notifications.view', 'campus.settings.view',
        'campus.access.view',
      ],
    })
    expect(keys(all)).toEqual([
      'asignaciones', 'tesoreria', 'horario', 'calendario', 'estudiantes',
      'materias', 'notificaciones', 'ia', 'acceso', 'configuracion',
    ])
  })
})

describe('treasury permissions', () => {
  it('requires sales.view for sales.manage', () => {
    expect(treasuryPermissions(caps({ adminPermissions: ['campus.sales.manage'] })).manageSales).toBe(false)
    expect(treasuryPermissions(caps({ adminPermissions: ['campus.sales.view', 'campus.sales.manage'] })).manageSales).toBe(true)
  })

  it('gates collection actions behind the collections feature', () => {
    const permissions = treasuryPermissions(caps({ adminPermissions: TREASURER, features: { collections: false } }))
    expect(permissions.viewCollections).toBe(false)
    expect(permissions.managePayments).toBe(false)
    expect(permissions.manageTransparency).toBe(true)
  })
})
