import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  dateKey,
  dateKeyFromInstant,
  formatDate,
  formatDateTime,
  isOverdue,
  startOfWeek,
  monthGrid,
  schoolTimeInstant,
} from './dates.js'
import {
  calendarActivities,
  currentAndNextSchedule,
  filteredAssignments,
  groupConsecutiveSchedule,
  isImportantInstitutionalEvent,
  normalizeScheduleItem,
  scheduleItems,
  scheduleTemporalState,
  subjectForFilter,
  subjectSlug,
  upcomingAssignments,
  visualStatus,
} from './data.js'

describe('Campus timezone dates', () => {
  it('uses America/Santo_Domingo when resolving calendar days', () => {
    const instant = new Date('2026-09-10T04:30:00.000Z')
    expect(dateKey(instant)).toBe('2026-09-10')
    expect(dateKeyFromInstant(instant)).toBe('2026-09-10')
  })

  it('constructs school wall times as real Santo Domingo instants', () => {
    expect(schoolTimeInstant('2026-09-18', '07:40').toISOString()).toBe('2026-09-18T11:40:00.000Z')
    expect(schoolTimeInstant('2026-09-18', '14:20').toISOString()).toBe('2026-09-18T18:20:00.000Z')
  })

  it('formats tasks with weekday and lets all-day events omit the artificial time', () => {
    const value = '2026-09-21T12:00:00.000Z'
    expect(formatDateTime(value, { weekday: true, long: true })).toContain('Lunes, 21 de septiembre')
    expect(formatDateTime(value, { weekday: true, long: true })).toContain('8:00 a. m.')
    expect(formatDate(value, { weekday: true, long: true })).toBe('Lunes, 21 de septiembre')
    expect(formatDate(value, { weekday: true, long: true })).not.toContain('a. m.')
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

  it('only includes genuinely future pending assignments in upcoming lists', () => {
    expect(upcomingAssignments([
      { id: 'sep-14', status: 'pending', due_at: '2026-09-14T17:30:00.000Z' },
      { id: 'sep-15', status: 'pending', due_at: '2026-09-15T12:45:00.000Z' },
      { id: 'later-today', status: 'pending', due_at: '2026-09-18T23:00:00.000Z' },
      { id: 'tomorrow', status: 'pending', due_at: '2026-09-19T12:00:00.000Z' },
      { id: 'completed', status: 'completed', due_at: '2026-09-20T12:00:00.000Z' },
      { id: 'missing-date', status: 'pending', due_at: null },
    ], new Date('2026-09-18T22:00:00.000Z')).map(({ id }) => id)).toEqual(['later-today', 'tomorrow'])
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

  it('reads wrapped effective schedules and groups only matching consecutive blocks', () => {
    const schedule = scheduleItems({ schedule: [
      { id: '1', starts_at: '14:20', ends_at: '15:10', subject: { display_name: 'Taller', detail: 'Montaje' } },
      { id: '2', starts_at: '15:10', ends_at: '16:00', subject: { display_name: 'Taller', detail: 'Montaje' } },
      { id: '3', starts_at: '16:10', ends_at: '17:00', subject: { display_name: 'Pastoral' } },
    ] })
    const groups = groupConsecutiveSchedule(schedule)
    expect(groups).toHaveLength(2)
    expect(groups[0]).toMatchObject({ starts_at: '14:20', ends_at: '16:00', visualTitle: 'Taller', visualDetail: 'Montaje' })
  })

  it('maps the production schedule time aliases to the canonical fields', () => {
    expect(normalizeScheduleItem({
      start_time: '07:40:00',
      end_time: '08:00:00',
      display_name: 'Acto Cívico',
    })).toMatchObject({
      starts_at: '07:40:00',
      ends_at: '08:00:00',
    })
    expect(normalizeScheduleItem({
      period: { start: '08:00', end: '08:45' },
      display_name: 'Matemática',
    })).toMatchObject({ starts_at: '08:00', ends_at: '08:45' })
  })

  it('never exposes known internal subject codes as the primary label', () => {
    expect(normalizeScheduleItem({ subject: { name: 'MDE_Electrodomésticos' } })).toMatchObject({
      visualTitle: 'Taller',
      visualDetail: 'Electrodomésticos',
    })
    expect(normalizeScheduleItem({ subject: { name: 'EF' } }).visualTitle).toBe('Educación Física')
    expect(normalizeScheduleItem({ subject: { name: 'P' } }).visualTitle).toBe('Pastoral')
  })

  it('creates short subject URLs and resolves them back to the API id', () => {
    const subjects = [
      { id: '76e67453-7f61-4ab6-826e-4ec206509575', name: 'Español' },
      { id: 'taller-id', display_name: 'Taller', detail: 'Potencia y Control' },
    ]
    expect(subjectSlug(subjects[0])).toBe('espanol')
    expect(subjectSlug(subjects[1])).toBe('taller-potencia-y-control')
    expect(subjectForFilter(subjects, 'espanol')).toBe(subjects[0])
    expect(subjectForFilter(subjects, subjects[0].id)).toBe(subjects[0])
  })

  it('marks past, current and future classes in Santo Domingo time', () => {
    const now = new Date('2026-09-18T14:15:00.000Z') // 10:15 in Santo Domingo
    expect(scheduleTemporalState({ starts_at: '08:00', ends_at: '08:45' }, '2026-09-18', now)).toBe('past')
    expect(scheduleTemporalState({ starts_at: '10:00', ends_at: '10:35' }, '2026-09-18', now)).toBe('current')
    expect(scheduleTemporalState({ starts_at: '10:35', ends_at: '11:15' }, '2026-09-18', now)).toBe('future')
    expect(scheduleTemporalState({ starts_at: '08:00', ends_at: '08:45' }, '2026-09-17', now)).toBe('past')
    expect(scheduleTemporalState({ starts_at: '08:00', ends_at: '08:45' }, '2026-09-19', now)).toBe('future')
  })

  it('does not label a block as future when its time is absent', () => {
    expect(scheduleTemporalState({ display_name: 'Acto Cívico' }, '2026-09-18', new Date())).toBe('unknown')
  })

  it.each([
    ['07:30', null, 'Acto Cívico'],
    ['07:50', 'Acto Cívico', 'Matemática'],
    ['08:20', 'Matemática', 'Receso'],
    ['09:40', 'Receso', 'Almuerzo'],
    ['12:30', 'Almuerzo', 'Taller'],
    ['14:30', 'Taller', null],
    ['16:10', null, null],
  ])('resolves the school day at %s in Santo Domingo', (clock, currentTitle, nextTitle) => {
    const schedule = [
      { starts_at: '07:40', ends_at: '08:00', display_name: 'Acto Cívico' },
      { starts_at: '08:00', ends_at: '08:45', display_name: 'Matemática' },
      { starts_at: '09:30', ends_at: '09:50', display_name: 'Receso' },
      { starts_at: '12:00', ends_at: '13:20', display_name: 'Almuerzo' },
      { starts_at: '14:20', ends_at: '15:10', display_name: 'Taller' },
    ]
    const [hour, minute] = clock.split(':').map(Number)
    const now = new Date(Date.UTC(2026, 8, 18, hour + 4, minute))
    const result = currentAndNextSchedule(schedule, '2026-09-18', now)
    expect(result.current?.visualTitle ?? null).toBe(currentTitle)
    expect(result.next?.visualTitle ?? null).toBe(nextTitle)
    if (clock === '16:10') expect(result.finished).toBe(true)
  })

  it('keeps important institutional events visually identifiable', () => {
    expect(isImportantInstitutionalEvent({ title: 'Eucaristía de inicio de curso' })).toBe(true)
    expect(isImportantInstitutionalEvent({ title: 'Reunión ordinaria' })).toBe(false)
  })
})
