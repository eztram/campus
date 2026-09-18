import { describe, expect, it } from 'vitest'
import { formatListNumber, studentItems } from './students.js'

describe('private student directory presentation', () => {
  it('sorts by list number and keeps only names plus presentation fields', () => {
    const students = studentItems({ students: [
      { id: '2', list_number: 2, first_names: ' JUAN JOSE ', last_names: ' ANGELES RONDON ', email: 'private@example.com', enrollment: '2025-0002' },
      { id: '1', list_number: 1, first_names: 'MATTHEWS', last_names: 'ALVAREZ ABREU', email: 'other@example.com', phone: '809-000-0000' },
    ] })

    expect(students.map(({ listNumber }) => listNumber)).toEqual([1, 2])
    expect(students[0]).toMatchObject({ firstNames: 'MATTHEWS', lastNames: 'ALVAREZ ABREU' })
    expect(JSON.stringify(students)).not.toContain('private@example.com')
    expect(JSON.stringify(students)).not.toContain('2025-0002')
    expect(JSON.stringify(students)).not.toContain('809-000-0000')
  })

  it('formats course list numbers consistently', () => {
    expect(formatListNumber(1)).toBe('01')
    expect(formatListNumber(27)).toBe('27')
    expect(formatListNumber(0)).toBe('—')
  })
})
