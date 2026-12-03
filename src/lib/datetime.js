// Date/time helpers that always work in the user's local timezone.

export function pad(value) {
  return String(value).padStart(2, '0')
}

export function todayYmd(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// Convert a "YYYY-MM-DD" string into a local Date at 00:00 (avoids UTC shift).
export function ymdToDate(ymd) {
  const [y, m, d] = String(ymd).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

// Inclusive start / exclusive end ISO boundaries for a local calendar day.
export function dayRangeIso(ymd) {
  const start = ymdToDate(ymd)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { startIso: start.toISOString(), endIso: end.toISOString() }
}

export function addDays(date, days) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function formatDateLong(ymd, lang = 'id') {
  const date = typeof ymd === 'string' ? ymdToDate(ymd) : ymd
  return date.toLocaleDateString(lang === 'en' ? 'en-GB' : 'id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function formatDayLabel(ymd, lang = 'id') {
  const date = typeof ymd === 'string' ? ymdToDate(ymd) : ymd
  return date.toLocaleDateString(lang === 'en' ? 'en-GB' : 'id-ID', {
    day: '2-digit',
    month: 'short',
  })
}

export function formatTime(value, lang = 'id') {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  return date.toLocaleTimeString(lang === 'en' ? 'en-GB' : 'id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDateTime(value, lang = 'id') {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  return date.toLocaleString(lang === 'en' ? 'en-GB' : 'id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// Value for <input type="datetime-local"> from a Date.
export function toLocalInputValue(date) {
  const d = date instanceof Date ? date : new Date(date)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`
}

export function hhmm(value) {
  if (!value) return ''
  return String(value).slice(0, 5)
}
