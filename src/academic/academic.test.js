import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  dateKey,
  dateKeyFromInstant,
  isOverdue,
  startOfWeek,
  monthGrid,
} from './dates.js'
import {
  calendarActivities,
  filteredAssignments,
  visualStatus,
} from './data.js'

describe('ELO timezone dates', () => {
  it('uses America/Santo_Domingo when resolving calendar days', () => {
    const instant = new Date('2026-09-10T04:30:00.000Z')
    expect(dateKey(instant)).toBe('2026-09-10')
    expect(dateKeyFromInstant(instant)).toBe('2026-09-10')
  })

  it('performs calendar arithmetic without timezone drift', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(startOfWeek('2026-09-10')).toBe('2026-09-07')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(monthGrid('2026-09')).toHaveLength(35)
    expect(monthGrid('2026-09')[0]).toBe('2026-08-30')
    expect(monthGrid('2026-08')).toHaveLength(42)
  })

  it('only marks pending assignments past their instant as overdue', () => {
    const now = new Date('2026-09-10T12:00:00.000Z')
    expect(isOverdue({ status: 'pending', due_at: '2026-09-10T11:59:59.000Z' }, now)).toBe(true)
    expect(isOverdue({ status: 'completed', due_at: '2026-09-10T11:59:59.000Z' }, now)).toBe(false)
    expect(isOverdue({ status: 'cancelled', due_at: '2026-09-10T11:59:59.000Z' }, now)).toBe(false)
  })
})

describe('academic data', () => {
  const now = new Date('2026-09-10T12:00:00.000Z')
  const assignments = [
    { id: 'future', status: 'pending', due_at: '2026-09-11T12:00:00.000Z' },
    { id: 'overdue', status: 'pending', due_at: '2026-09-09T12:00:00.000Z' },
    { id: 'completed', status: 'completed', due_at: '2026-09-08T12:00:00.000Z' },
    { id: 'cancelled', status: 'cancelled', due_at: '2026-09-07T12:00:00.000Z' },
  ]

  it('separates pending, overdue and historical assignments', () => {
    expect(filteredAssignments(assignments, 'pending', now).map(({ id }) => id)).toEqual(['future'])
    expect(filteredAssignments(assignments, 'overdue', now).map(({ id }) => id)).toEqual(['overdue'])
    expect(filteredAssignments(assignments, 'history', now).map(({ id }) => id)).toEqual(['overdue', 'completed', 'cancelled'])
    expect(visualStatus(assignments[1], now)).toBe('Vencida')
  })

  it('normalizes the real public calendar assignment wrapper', () => {
    const source = { id: 'a1', title: 'Examen', type: 'exam' }
    expect(calendarActivities([{
      kind: 'assignment',
      at: '2026-09-11T12:00:00.000Z',
      assignment: source,
    }])).toEqual([{
      kind: 'assignment',
      at: '2026-09-11T12:00:00.000Z',
      id: 'a1',
      title: 'Examen',
      type: 'exam',
      subject: null,
      location: null,
      endsAt: null,
      source,
    }])
  })
})
