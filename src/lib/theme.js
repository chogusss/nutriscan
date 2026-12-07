import { ref } from 'vue'

const STORAGE_KEY = 'nutriscan_theme'
const VALID_MODES = ['light', 'dark', 'auto']
const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null

function loadMode() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (VALID_MODES.includes(stored)) return stored
  } catch { /* Storage may be unavailable. */ }
  return 'light'
}

export const themeMode = ref(loadMode())

function resolve(mode) {
  return mode === 'auto' ? (media?.matches ? 'dark' : 'light') : mode
}

export const effectiveTheme = ref(resolve(themeMode.value))

function apply(mode) {
  effectiveTheme.value = resolve(mode)
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', effectiveTheme.value)
    document.documentElement.style.colorScheme = effectiveTheme.value
  }
}

export function setTheme(mode) {
  const value = VALID_MODES.includes(mode) ? mode : 'light'
  themeMode.value = value
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch { /* Keep theme available for the current session. */ }
  apply(value)
}

// Requires upgrade_v4_admin_security.sql for persistent dark mode.
export function dbThemeValue(mode) {
  return VALID_MODES.includes(mode) ? mode : 'light'
}

if (media?.addEventListener) {
  media.addEventListener('change', () => {
    if (themeMode.value === 'auto') apply('auto')
  })
}

apply(themeMode.value)
