import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AccountApiError,
  completeAssignment,
  getAccountContext,
  getAccountSummary,
  getAssignmentProgress,
  getCompletedAssignments,
  getCurrentAccount,
  getStudents,
  loginHref,
  logoutAccount,
  uncompleteAssignment,
} from './api.js'

afterEach(() => vi.unstubAllGlobals())

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('same-origin account API', () => {
  it('centralizes credentials and no-store for every private request', async () => {
    const fetch = vi.fn().mockImplementation(() => Promise.resolve(jsonResponse({ ok: true, data: [] })))
    vi.stubGlobal('fetch', fetch)

    await getCurrentAccount()
    await getAccountContext()
    await getAssignmentProgress(['one', 'two'])
    await completeAssignment('assignment/id')
    await uncompleteAssignment('assignment/id')
    await getCompletedAssignments(2, 25)
    await getAccountSummary()
    await getStudents()
    await logoutAccount()

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/account/me',
      '/api/account/context',
      '/api/account/assignments/progress?ids=one%2Ctwo',
      '/api/account/assignments/assignment%2Fid/complete',
      '/api/account/assignments/assignment%2Fid/complete',
      '/api/account/assignments/completed?page=2&limit=25',
      '/api/account/summary',
      '/api/account/students',
      '/auth/logout',
    ])
    fetch.mock.calls.forEach(([, options]) => {
      expect(options.credentials).toBe('include')
      expect(options.cache).toBe('no-store')
    })
    expect(fetch.mock.calls.map(([, options]) => options.method)).toEqual([undefined, undefined, undefined, 'POST', 'DELETE', undefined, undefined, undefined, 'POST'])
    expect(fetch.mock.calls[3][1].headers['Content-Type']).toBe('application/json')
    expect(fetch.mock.calls[3][1].body).toBe('{}')
  })

  it('preserves 401 and backend error codes for session expiry', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(
      jsonResponse({ ok: false, error: 'not_authenticated' }, 401),
    )))
    await expect(getCurrentAccount()).rejects.toMatchObject({
      name: 'AccountApiError',
      status: 401,
      code: 'not_authenticated',
    })
    await expect(getCurrentAccount()).rejects.toBeInstanceOf(AccountApiError)
  })

  it('returns to the current Campus path without putting personal data in the URL', () => {
    const href = loginHref({ pathname: '/asignaciones/abc', search: '?view=completed' })
    expect(href).toBe('/auth/login?returnTo=%2Fasignaciones%2Fabc%3Fview%3Dcompleted')
    expect(loginHref({ pathname: '/', search: '' }, '/inicio')).toBe('/auth/login?returnTo=%2Finicio')
  })
})
