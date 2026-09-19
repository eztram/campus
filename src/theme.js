export const THEME_STORAGE_KEY = 'campus_theme'
const LEGACY_THEME_STORAGE_KEY = 'elo_theme'
export const DEFAULT_THEME = 'light'

export function normalizeTheme(value) {
  return value === 'dark' ? 'dark' : DEFAULT_THEME
}

export function readTheme(storage = globalThis.localStorage) {
  try {
    const current = storage?.getItem(THEME_STORAGE_KEY)
    return normalizeTheme(current ?? storage?.getItem(LEGACY_THEME_STORAGE_KEY))
  } catch {
    return DEFAULT_THEME
  }
}

export function applyTheme(theme, root = globalThis.document?.documentElement) {
  const normalized = normalizeTheme(theme)
  if (root) {
    root.dataset.theme = normalized
    root.style.colorScheme = normalized
  }
  return normalized
}

export function saveTheme(theme, storage = globalThis.localStorage, root = globalThis.document?.documentElement) {
  const normalized = applyTheme(theme, root)
  try {
    storage?.setItem(THEME_STORAGE_KEY, normalized)
    storage?.removeItem?.(LEGACY_THEME_STORAGE_KEY)
  } catch {
    // The theme still applies for this session when storage is unavailable.
  }
  return normalized
}
