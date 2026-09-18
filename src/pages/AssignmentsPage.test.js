import { describe, expect, it } from 'vitest'
import { assignmentViewUrl } from './AssignmentsPage.jsx'

describe('assignment subject navigation', () => {
  const spanish = { id: '76e67453-7f61-4ab6-826e-4ec206509575', name: 'Español' }

  it('keeps the readable subject when changing views', () => {
    expect(assignmentViewUrl('overdue', 'espanol', spanish)).toBe('/asignaciones?view=overdue&subject=espanol')
    expect(assignmentViewUrl('history', 'espanol', spanish)).toBe('/asignaciones?view=history&subject=espanol')
  })

  it('preserves an unresolved filter instead of silently dropping it', () => {
    expect(assignmentViewUrl('completed', 'espanol')).toBe('/asignaciones?view=completed&subject=espanol')
  })
})
