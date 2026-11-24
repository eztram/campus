import { describe, expect, it } from 'vitest'
import { TREASURER, campusWith, rawMembership } from '../admin/testFixtures.js'
import { accountKey, normalizeCampusContext, resolveActiveMembership } from './campusContext.js'

describe('campus context', () => {
  it('normalizes memberships with permissions, features and course settings', () => {
    const context = normalizeCampusContext({
      memberships: [rawMembership({ adminPermissions: TREASURER, features: { ai: false } })],
      default_course_id: 'course-a',
      default_organization_id: 'org-1',
    })
    const [membership] = context.memberships
    expect(membership.courseId).toBe('course-a')
    expect(membership.organization.shortName).toBe('ITESA')
    expect(membership.membership.listNumber).toBe(7)
    expect(membership.adminPermissions).toEqual(TREASURER)
    expect(membership.settings).toEqual({ timezone: 'America/Santo_Domingo', currency: 'DOP' })
    expect(context.defaultCourseId).toBe('course-a')
  })

  it('resolves the stored course, then the default, then the first membership', () => {
    const context = normalizeCampusContext({
      memberships: [rawMembership({ courseId: 'a' }), rawMembership({ courseId: 'b' })],
      default_course_id: 'b',
    })
    expect(resolveActiveMembership(context, 'a').courseId).toBe('a')
    expect(resolveActiveMembership(context, 'gone').courseId).toBe('b')
    expect(resolveActiveMembership({ ...context, defaultCourseId: null }, null).courseId).toBe('a')
    expect(resolveActiveMembership(normalizeCampusContext({}), 'a')).toBeNull()
  })

  it('lists only courses with at least one admin module as administrable', () => {
    const campus = campusWith([
      rawMembership({ courseId: 'a', adminPermissions: TREASURER }),
      rawMembership({ courseId: 'b' }),
    ])
    expect(campus.administrable.map((item) => item.courseId)).toEqual(['a'])
  })

  it('isolates capabilities per active course', () => {
    const memberships = [
      rawMembership({ courseId: 'a', adminPermissions: TREASURER }),
      rawMembership({ courseId: 'b' }),
    ]
    expect(campusWith(memberships, 'a').capabilities.canAdmin('campus.collections.view')).toBe(true)
    expect(campusWith(memberships, 'b').capabilities.canAdmin('campus.collections.view')).toBe(false)
  })

  it('namespaces caches by user identity', () => {
    expect(accountKey({ user: { id: 'u1', email: 'x@y.z' } })).toBe('u1')
    expect(accountKey({ user: { email: 'x@y.z' } })).toBe('x@y.z')
    expect(accountKey({})).toBe('current')
  })
})
