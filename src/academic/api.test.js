import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  academicApi,
  getAcademicNow,
  getAssignment,
  getAssignments,
  getCalendar,
  getSchedule,
  getSubjects,
} from '../api.js'

afterEach(() => vi.unstubAllGlobals())

describe('authenticated academic API', () => {
  it('uses the same-origin academic BFF without permanent cache', async () => {
    const fetch = vi.fn().mockImplementation(() => Promise.resolve(
      new Response(JSON.stringify({ ok: true, data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ))
    vi.stubGlobal('fetch', fetch)

    await getAcademicNow()
    await getCalendar({ from: '2026-09-10', to: '2026-09-17' })
    await getSchedule('2026-09-10')
    await getAssignments({ subject: 'math', type: 'exam', status: 'pending', from: '', to: '' })
    await getAssignment('assignment/id')
    await getSubjects()

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/academic/now',
      '/api/academic/calendar?from=2026-09-10&to=2026-09-17',
      '/api/academic/schedule?date=2026-09-10',
      '/api/academic/assignments?subject=math&type=exam&status=pending',
      '/api/academic/assignments/assignment%2Fid',
      '/api/academic/subjects',
    ])
    fetch.mock.calls.forEach(([, options]) => {
      expect(options.cache).toBe('no-store')
      expect(options.credentials).toBe('include')
      expect(options.method).toBeUndefined()
    })
  })

  it('scopes academic reads to the active course', async () => {
    const fetch = vi.fn().mockImplementation(() => Promise.resolve(
      new Response(JSON.stringify({ ok: true, data: [] }), { status: 200 }),
    ))
    vi.stubGlobal('fetch', fetch)
    const academic = academicApi('course a')
    await academic.now()
    await academic.schedule('2026-11-23')
    await academic.assignment('x/1')
    await academic.subjects()
    await academic.students()
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/academic/courses/course%20a/now',
      '/api/academic/courses/course%20a/schedule?date=2026-11-23',
      '/api/academic/courses/course%20a/assignments/x%2F1',
      '/api/academic/courses/course%20a/subjects',
      '/api/academic/courses/course%20a/students',
    ])
  })

  it('preserves an academic 401 without expiring a confirmed account session', async () => {
    const dispatchEvent = vi.fn()
    vi.stubGlobal('window', { dispatchEvent })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: 'not_authenticated' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    ))

    await expect(getAssignments()).rejects.toMatchObject({
      status: 401,
      code: 'not_authenticated',
    })
    expect(dispatchEvent).not.toHaveBeenCalled()
  })
})
