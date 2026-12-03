import { reactive } from 'vue'

export const toasts = reactive([])

let nextId = 1

export function showToast(message, type = 'info', duration = 3400) {
  const id = nextId++
  toasts.push({ id, message: String(message || ''), type })
  window.setTimeout(() => dismissToast(id), duration)
  return id
}

export function showError(message) {
  return showToast(message, 'error')
}

export function showSuccess(message) {
  return showToast(message, 'success')
}

export function dismissToast(id) {
  const index = toasts.findIndex((t) => t.id === id)
  if (index !== -1) toasts.splice(index, 1)
}
