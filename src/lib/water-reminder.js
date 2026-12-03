// Hydration reminder scheduler. Uses Web Notifications when available and
// always falls back to an in-app banner (exposed via a reactive ref).

import { ref } from 'vue'

const STORAGE_KEY = 'nutriscan_last_water_reminder'

export const reminderBanner = ref(null) // { title, body } | null

let timer = null
let currentConfig = null

function parseHm(value) {
  const [h, m] = String(value || '08:00').split(':')
  return parseInt(h, 10) * 60 + parseInt(m || '0', 10)
}

function isWithinWindow(start, end) {
  const now = new Date()
  const current = now.getHours() * 60 + now.getMinutes()
  return current >= parseHm(start) && current <= parseHm(end)
}

export function dismissBanner() {
  reminderBanner.value = null
}

async function notify(title, body) {
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration()
        if (reg && reg.showNotification) {
          await reg.showNotification(title, {
            body,
            icon: '/icons/icon-192.png',
            badge: '/icons/icon-192.png',
            tag: 'nutriscan-water-reminder',
          })
          return
        }
      }
      new Notification(title, { body, icon: '/icons/icon-192.png' })
      return
    } catch {
      /* fall through to in-app banner */
    }
  }
  reminderBanner.value = { title, body }
}

export async function requestNotificationPermission() {
  if (typeof Notification === 'undefined') return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

export function triggerReminder(title = 'NutriScan AI — Waktunya Minum Air', body = 'Jaga hidrasi tubuh Anda dengan segelas air (250 ml).') {
  void notify(title, body)
}

export function startScheduler(config) {
  stopScheduler()
  currentConfig = config
  if (!config || !config.is_enabled) return

  const intervalMs = Math.max(15, Number(config.interval_minutes || 60)) * 60 * 1000

  timer = window.setInterval(() => {
    if (!isWithinWindow(config.start_time, config.end_time)) return
    const last = Number(localStorage.getItem(STORAGE_KEY) || 0)
    const now = Date.now()
    if (now - last >= intervalMs) {
      localStorage.setItem(STORAGE_KEY, String(now))
      triggerReminder()
    }
  }, 60000)
}

export function stopScheduler() {
  if (timer) window.clearInterval(timer)
  timer = null
  currentConfig = null
}

export function getConfig() {
  return currentConfig
}
