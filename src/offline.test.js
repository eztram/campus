import { describe, expect, it } from 'vitest'
import { formatStoredUpdate } from './offline.js'

describe('offline update label', () => {
  it('describes a saved update from today in campus time', () => {
    expect(formatStoredUpdate(
      '2026-09-24T16:34:00.000Z',
      new Date('2026-09-24T18:00:00.000Z'),
    )).toBe('Actualizado hoy a las 12:34 p. m.')
  })

  it('includes the date for an older update', () => {
    expect(formatStoredUpdate(
      '2026-09-23T16:34:00.000Z',
      new Date('2026-09-24T18:00:00.000Z'),
    )).toContain('23 sept')
  })
})
