import { describe, expect, it } from 'vitest'
import { greetingForTime } from './HomePage.jsx'

describe('home greeting in Santo Domingo time', () => {
  it('uses morning, afternoon and evening greetings', () => {
    expect(greetingForTime(new Date('2026-09-18T13:00:00.000Z'))).toBe('Buenos días')
    expect(greetingForTime(new Date('2026-09-18T18:00:00.000Z'))).toBe('Buenas tardes')
    expect(greetingForTime(new Date('2026-09-19T01:00:00.000Z'))).toBe('Buenas noches')
  })
})
