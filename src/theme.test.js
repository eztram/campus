import { describe, expect, it } from 'vitest'
import { applyTheme, readTheme, saveTheme, THEME_STORAGE_KEY } from './theme.js'

function fakeStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }
}

function fakeRoot() {
  return { dataset: {}, style: {} }
}

describe('ELO theme preference', () => {
  it('applies and persists dark mode across a new read', () => {
    const storage = fakeStorage()
    const root = fakeRoot()
    expect(saveTheme('dark', storage, root)).toBe('dark')
    expect(root.dataset.theme).toBe('dark')
    expect(root.style.colorScheme).toBe('dark')
    expect(readTheme(storage)).toBe('dark')
  })

  it('persists a change back to light and rejects unknown values', () => {
    const storage = fakeStorage({ [THEME_STORAGE_KEY]: 'dark' })
    const root = fakeRoot()
    expect(saveTheme('light', storage, root)).toBe('light')
    expect(readTheme(storage)).toBe('light')
    expect(applyTheme('system', root)).toBe('light')
  })
})
