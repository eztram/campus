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

describe('public academic API', () => {
  it('uses the configured public GET endpoints without permanent cache', async () => {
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
      'https://api.eztram.co/elo/v1/public/now',
      'https://api.eztram.co/elo/v1/public/calendar?from=2026-09-10&to=2026-09-17',
      'https://api.eztram.co/elo/v1/public/schedule?date=2026-09-10',
      'https://api.eztram.co/elo/v1/public/assignments?subject=math&type=exam&status=pending',
      'https://api.eztram.co/elo/v1/public/assignments/assignment%2Fid',
      'https://api.eztram.co/elo/v1/public/subjects',
    ])
    fetch.mock.calls.forEach(([, options]) => {
      expect(options.cache).toBe('no-store')
      expect(options.method).toBeUndefined()
    })
  })
})
