import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleAcademicRequest, isAllowedAcademicPath } from './_lib/academic.js'

afterEach(() => vi.unstubAllGlobals())

function context({ method = 'GET', path = 'assignments', cookie = '' } = {}) {
  return {
    request: new Request(`https://campus.eztram.co/api/academic/${path}?status=pending`, {
      method,
      headers: cookie ? { Cookie: cookie } : {},
    }),
    params: { path },
    env: {},
  }
}

describe('academic BFF', () => {
  it('allows only the academic read endpoints used by Campus', () => {
    expect(isAllowedAcademicPath('now')).toBe(true)
    expect(isAllowedAcademicPath('assignments/id-1')).toBe(true)
    expect(isAllowedAcademicPath('courses/course-1/schedule')).toBe(true)
    expect(isAllowedAcademicPath('courses/course-1/calendar')).toBe(true)
    expect(isAllowedAcademicPath('courses/course-1/students')).toBe(false)
    expect(isAllowedAcademicPath('courses/course-1/subjects')).toBe(false)
    expect(isAllowedAcademicPath('courses/course-1/assignments/id-1')).toBe(false)
    expect(isAllowedAcademicPath('assignments/id-1/resources')).toBe(false)
    expect(isAllowedAcademicPath('account/me')).toBe(false)
    expect(isAllowedAcademicPath('../admin')).toBe(false)
  })

  it('rejects path traversal and unsafe segments', () => {
    for (const path of [
      'courses/../schedule',
      'courses/./schedule',
      'courses/../assignments',
      'courses/..%2fadmin/schedule',
      'courses/a\\b/schedule',
      'courses/a\u0000b/schedule',
      'assignments/..',
      'assignments/.',
      'assignments/a/b',
      '../admin',
    ]) {
      expect(isAllowedAcademicPath(path), path).toBe(false)
    }
  })

  it('requires the first-party account cookie', async () => {
    const response = await handleAcademicRequest(context())
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toMatchObject({ error: 'not_authenticated' })
  })

  it('forwards the session only as an upstream bearer token', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"ok":true,"data":[]}', {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetch)

    const response = await handleAcademicRequest(context({
      cookie: '__Host-elo_account=session-token; other=value',
    }))

    expect(response.status).toBe(200)
    expect(fetch).toHaveBeenCalledWith(
      new URL('https://api.eztram.co/campus/v1/public/assignments?status=pending'),
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer session-token' }),
      }),
    )
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  })

  it('rejects writes instead of acting as an open API proxy', async () => {
    const response = await handleAcademicRequest(context({ method: 'POST', cookie: '__Host-elo_account=token' }))
    expect(response.status).toBe(405)
  })
})
