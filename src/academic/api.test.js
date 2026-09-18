import { afterEach, describe, expect, it, vi } from 'vitest'
import {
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
})
