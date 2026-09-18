import { describe, expect, it } from 'vitest'
import { millisecondsUntilNextMinute } from './useMinuteNow.js'

describe('live schedule clock', () => {
  it('updates on the next minute boundary', () => {
    expect(millisecondsUntilNextMinute(new Date('2026-09-18T12:30:15.250Z').getTime())).toBe(44_750)
    expect(millisecondsUntilNextMinute(new Date('2026-09-18T12:30:00.000Z').getTime())).toBe(60_000)
  })
})
