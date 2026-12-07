import { ref } from 'vue'
import { getReminder, getSettings } from '@/services/data'
import { getWellnessPreferences } from '@/services/wellness'
import { todayYmd } from '@/lib/datetime'
import { refreshPushStatus } from '@/lib/push-notifications'

export const reminderBanner = ref(null)
export const reminderStatus = ref({enabled:false,ready:false,permission:'default'})

let timer = null
let accountId = null
let currentConfig = null
let preferences = null
let notificationsEnabled = false
let backgroundPushActive = false
let language = 'id'
let refreshId = 0
let queue = []
let memoryStorage = new Map()
const PREFIX = 'nutriscan.reminders.v3'
const tr = (id,en) => language === 'en' ? en : id

function readStorage(key) {
  try { return localStorage.getItem(key) ?? memoryStorage.get(key) ?? null } catch { return memoryStorage.get(key) ?? null }
}
function writeStorage(key,value) {
  memoryStorage.set(key,String(value))
  try { localStorage.setItem(key,String(value)) } catch { /* storage unavailable */ }
}
function storageKey(kind) { return `${PREFIX}.${accountId}.${kind}` }
function parseHm(value) {
  const match = String(value || '').match(/^(\d{2}):(\d{2})(?::\d{2})?$/)
  if (!match) return null
  const h = Number(match[1]), m = Number(match[2])
  return h < 24 && m < 60 ? h * 60 + m : null
}
function isWithinWindow(now,start,end) {
  if (start === null || end === null || start === end) return false
  return start < end ? now >= start && now <= end : now >= start || now <= end
}
function permission() { return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission }
function updateStatus(ready = true) { reminderStatus.value = {enabled:notificationsEnabled,ready,permission:permission()} }
function presentNext() { if (!reminderBanner.value && queue.length) reminderBanner.value = queue.shift() }
export function dismissBanner() { reminderBanner.value = null; presentNext() }

async function notify(item) {
  const recipient = accountId
  const generation = refreshId
  const stillActive = () => recipient && accountId === recipient && generation === refreshId && (notificationsEnabled || item.manual)
  if (!stillActive()) return
  if (permission() === 'granted') {
    try {
      const options = {body:item.body,icon:'/icons/icon-192.png',badge:'/icons/icon-192.png',tag:`nutriscan-${item.kind}`,data:{route:item.route}}
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration()
        if (!stillActive()) return
        if (reg?.showNotification) { await reg.showNotification(item.title,options); return }
      }
      if (!stillActive()) return
      const notification = new Notification(item.title,options)
      notification.onclick = () => { window.focus(); window.location.assign(item.route); notification.close() }
      return
    } catch { /* fall back to an in-app reminder */ }
  }
  if (!stillActive()) return
  if (reminderBanner.value?.kind === item.kind || queue.some(row => row.kind === item.kind)) return
  queue.push(item)
  presentNext()
}

export async function requestNotificationPermission() {
  if (typeof Notification === 'undefined') return 'unsupported'
  try { const result = await Notification.requestPermission(); updateStatus(reminderStatus.value.ready); return result }
  catch { return 'denied' }
}

function reminderItem(kind) {
  const items = {
    water: {title:tr('Waktunya minum air','Hydration reminder'),body:tr('Luangkan waktu untuk minum air sesuai kebutuhan tubuh Anda.','Take a moment to drink water according to your needs.'),route:'/app/water'},
    breakfast: {title:tr('Pengingat sarapan','Breakfast reminder'),body:tr('Jadwal sarapan Anda telah tiba.','It is time for your scheduled breakfast.'),route:'/app/meal-planner'},
    lunch: {title:tr('Pengingat makan siang','Lunch reminder'),body:tr('Jadwal makan siang Anda telah tiba.','It is time for your scheduled lunch.'),route:'/app/meal-planner'},
    dinner: {title:tr('Pengingat makan malam','Dinner reminder'),body:tr('Jadwal makan malam Anda telah tiba.','It is time for your scheduled dinner.'),route:'/app/meal-planner'},
    diary: {title:tr('Pengingat Food Diary','Food diary reminder'),body:tr('Tinjau catatan makanan hari ini jika Anda belum selesai mencatat.','Review today’s food records if you have not finished logging.'),route:'/app/diary'}
  }
  return {kind,...items[kind]}
}

export function triggerReminder(title,body) {
  const item = reminderItem('water')
  if (typeof title === 'string') item.title = title
  if (typeof body === 'string') item.body = body
  void notify({...item,manual:true})
}

function fireDaily(kind,time,minute,day) {
  const due = parseHm(time)
  if (due === null || minute < due || minute >= due + 10) return
  const key = storageKey(kind)
  if (readStorage(key) === day) return
  writeStorage(key,day)
  void notify(reminderItem(kind))
}

function tick() {
  if (!accountId || !notificationsEnabled || backgroundPushActive) return
  const now = new Date()
  const minute = now.getHours()*60 + now.getMinutes()
  const day = todayYmd(now)
  if (currentConfig?.is_enabled) {
    const interval = Math.max(15,Math.min(1440,Number(currentConfig.interval_minutes)||60))*60000
    if (isWithinWindow(minute,parseHm(currentConfig.start_time),parseHm(currentConfig.end_time))) {
      const key = storageKey('water')
      const last = Number(readStorage(key))
      if (!last || !Number.isFinite(last) || last > now.getTime()) writeStorage(key,now.getTime())
      else if (now.getTime()-last >= interval) { writeStorage(key,now.getTime()); void notify(reminderItem('water')) }
    }
  }
  if (preferences?.meal_reminders_enabled) {
    fireDaily('breakfast',preferences.breakfast_time,minute,day)
    fireDaily('lunch',preferences.lunch_time,minute,day)
    fireDaily('dinner',preferences.dinner_time,minute,day)
  }
  if (preferences?.diary_reminder_enabled) fireDaily('diary',preferences.diary_reminder_time,minute,day)
}

function ensureTimer() {
  if (timer !== null) window.clearInterval(timer)
  timer = null
  if (!accountId || !notificationsEnabled || backgroundPushActive) return
  timer = window.setInterval(tick,30000)
  tick()
}

export async function refreshScheduler(userId,lang = 'id') {
  if (!userId) { stopScheduler(); return }
  if (accountId !== userId) { stopScheduler(); accountId = userId }
  const id = ++refreshId
  language = lang === 'en' ? 'en' : 'id'
  const results = await Promise.allSettled([getSettings(userId),getReminder(userId),getWellnessPreferences(),refreshPushStatus()])
  if (id !== refreshId || accountId !== userId) return
  const [settings,water,wellness,push] = results
  backgroundPushActive = push.status === 'fulfilled' && push.value === true
  notificationsEnabled = settings.status === 'fulfilled' && settings.value?.notifications_enabled === true
  currentConfig = water.status === 'fulfilled' ? water.value : null
  preferences = wellness.status === 'fulfilled' ? wellness.value : null
  if (!notificationsEnabled) { queue = []; reminderBanner.value = null }
  updateStatus(settings.status === 'fulfilled')
  ensureTimer()
}

// Backward-compatible hydration setting update.
export function startScheduler(config) { currentConfig = config || null; ensureTimer() }
export function getConfig() { return currentConfig }
export function stopScheduler() {
  refreshId++
  if (timer !== null) window.clearInterval(timer)
  timer = null
  accountId = null
  currentConfig = null
  preferences = null
  notificationsEnabled = false
  backgroundPushActive = false
  queue = []
  reminderBanner.value = null
  memoryStorage = new Map()
  updateStatus(false)
}
