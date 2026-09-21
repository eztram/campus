import { describe, expect, it } from 'vitest'
import { normalizeAccountResponse } from './AccountContext.jsx'

describe('account response normalization', () => {
  it('combines the real user and student payload returned by /api/account/me', () => {
    const student = {
      list_number: 1,
      student_code: '2025-0001',
      first_names: 'MATTHEWS',
      last_names: 'ALVAREZ ABREU',
    }

    expect(normalizeAccountResponse({
      user: { id: 'user-1', email: 'student@example.com' },
      student,
    })).toEqual({
      user: { id: 'user-1', email: 'student@example.com', student },
      student,
    })
  })

  it('keeps compatibility with the previous direct user response', () => {
    expect(normalizeAccountResponse({ id: 'user-1', name: 'Estudiante' })).toEqual({
      user: { id: 'user-1', name: 'Estudiante' },
      student: null,
    })
  })
})
