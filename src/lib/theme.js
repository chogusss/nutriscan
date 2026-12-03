// Theme handling. The concrete mode (light/dark/auto) lives in localStorage and is
// applied to <html data-theme>. The database only stores light/auto (schema constraint).

import { ref } from 'vue'

const STORAGE_KEY = 'nutriscan_theme'
const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null

export const themeMode = ref(loadMode())

function loadMode() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'light' || stored === 'dark' || stored === 'auto') return stored
  } catch {
    /* ignore */
  }
  return 'light'
}

function resolve(mode) {
  if (mode === 'auto') return media && media.matches ? 'dark' : 'light'
  return mode
}

function apply(mode) {
  const effective = resolve(mode)
  document.documentElement.setAttribute('data-theme', effective)
}

export function setTheme(mode) {
  const value = ['light', 'dark', 'auto'].includes(mode) ? mode : 'light'
  themeMode.value = value
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    /* ignore */
  }
  apply(value)
}

// Value persisted to the database (only 'light' or 'auto' are allowed).
export function dbThemeValue(mode) {
  return mode === 'auto' ? 'auto' : 'light'
}

if (media && media.addEventListener) {
  media.addEventListener('change', () => {
    if (themeMode.value === 'auto') apply('auto')
  })
}

apply(themeMode.value)
