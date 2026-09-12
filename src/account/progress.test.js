import { describe, expect, it } from 'vitest'
import { formatSecondsBeforeDue, personalAssignments, progressByAssignment } from './progress.js'

describe('human completion timing', () => {
  it.each([
    [237600, '2 días y 18 horas antes'],
    [172800, '2 días antes'],
    [90000, '1 día y 1 hora antes'],
    [3600, '1 hora antes'],
    [1800, '30 min antes'],
    [-10800, '3 horas después'],
  ])('formats %s without exposing seconds', (seconds, expected) => {
    expect(formatSecondsBeforeDue(seconds)).toBe(expected)
  })
})

describe('personal assignment views', () => {
  const now = new Date('2026-09-12T12:00:00.000Z')
  const assignments = [
    { id: 'future', status: 'pending', due_at: '2026-09-15T12:00:00.000Z' },
    { id: 'future-done', status: 'pending', due_at: '2026-09-15T12:00:00.000Z' },
    { id: 'overdue', status: 'pending', due_at: '2026-09-10T12:00:00.000Z' },
    { id: 'overdue-done', status: 'pending', due_at: '2026-09-09T12:00:00.000Z' },
    { id: 'cancelled', status: 'cancelled', due_at: '2026-09-14T12:00:00.000Z' },
  ]
  const progress = progressByAssignment([
    { assignment_id: 'future-done', completed: true, completed_at: '2026-09-11T12:00:00.000Z' },
    { assignment_id: 'overdue-done', completed: true, completed_at: '2026-09-12T10:00:00.000Z' },
  ])

  it('keeps global status separate from personal completion', () => {
    expect(assignments.find(({ id }) => id === 'future-done').status).toBe('pending')
    expect(personalAssignments(assignments, 'pending', progress, now, true).map(({ id }) => id)).toEqual(['future'])
    expect(personalAssignments(assignments, 'overdue', progress, now, true).map(({ id }) => id)).toEqual(['overdue'])
    expect(personalAssignments(assignments, 'completed', progress, now, true).map(({ id }) => id)).toEqual(['overdue-done', 'future-done'])
  })

  it('does not apply private progress to a guest', () => {
    expect(personalAssignments(assignments, 'pending', progress, now, false).map(({ id }) => id)).toEqual(['future', 'future-done'])
    expect(personalAssignments(assignments, 'overdue', progress, now, false).map(({ id }) => id)).toEqual(['overdue-done', 'overdue'])
  })
})
