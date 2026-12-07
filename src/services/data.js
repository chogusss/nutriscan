// Centralised Supabase data access for NutriScan AI.
// Every query is scoped to the signed-in user by Row Level Security.

import { STORAGE_BUCKET, supabase } from '@/lib/supabase'
import { privateImageUrl, invalidatePrivateImage } from '@/services/private-storage'
import { dayRangeIso, todayYmd, ymdToDate } from '@/lib/datetime'

function unwrap({ data, error }) {
  if (error) throw new Error(error.message || 'Database request failed.')
  return data
}

// ------------------------------------------------------------------ helpers --

export function num(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function localYmd(value) {
  const date = value instanceof Date ? value : new Date(value)
  const pad = (v) => String(v).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// ------------------------------------------------------------------ profile --

export async function getProfile(userId) {
  return unwrap(
    await supabase
      .from('profiles')
      .select(
        'id, name, email, role, avatar_path, weight_kg, height_cm, age, gender, activity_level, created_at, updated_at'
      )
      .eq('id', userId)
      .maybeSingle()
  )
}

export async function updateProfile(userId, patch) {
  return unwrap(await supabase.from('profiles').update(patch).eq('id', userId).select().maybeSingle())
}

// -------------------------------------------------------------------- goals --

export async function getGoals(userId) {
  return unwrap(await supabase.from('user_goals').select('*').eq('user_id', userId).maybeSingle())
}

export async function upsertGoals(userId, values) {
  const payload = { user_id: userId, ...values }
  return unwrap(
    await supabase.from('user_goals').upsert(payload, { onConflict: 'user_id' }).select().maybeSingle()
  )
}

// ----------------------------------------------------------------- settings --

export async function getSettings(userId) {
  return unwrap(await supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle())
}

export async function upsertSettings(userId, values) {
  const payload = { user_id: userId, ...values }
  return unwrap(
    await supabase.from('user_settings').upsert(payload, { onConflict: 'user_id' }).select().maybeSingle()
  )
}

// ---------------------------------------------------------------- reminders --

export async function getReminder(userId) {
  return unwrap(await supabase.from('water_reminders').select('*').eq('user_id', userId).maybeSingle())
}

export async function saveReminder(userId, values) {
  const payload = { user_id: userId, ...values }
  return unwrap(
    await supabase
      .from('water_reminders')
      .upsert(payload, { onConflict: 'user_id' })
      .select()
      .maybeSingle()
  )
}

// ---------------------------------------------------------------- food logs --

export async function listFoodLogsByDate(userId, ymd) {
  const { startIso, endIso } = dayRangeIso(ymd)
  const rows = unwrap(
    await supabase
      .from('food_logs')
      .select('*')
      .eq('user_id', userId)
      .gte('logged_at', startIso)
      .lt('logged_at', endIso)
      .order('logged_at', { ascending: false })
  )
  return rows || []
}

export async function createFoodLog(userId, payload) {
  return unwrap(
    await supabase.from('food_logs').insert({ user_id: userId, ...payload }).select().maybeSingle()
  )
}

export async function updateFoodLog(id, userId, payload) {
  return unwrap(
    await supabase.from('food_logs').update(payload).eq('id', id).eq('user_id', userId).select().maybeSingle()
  )
}

export async function deleteFoodLog(id, userId) {
  const { error } = await supabase.from('food_logs').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
  return true
}

export async function recentFoodLogs(userId, limit = 5) {
  return unwrap(
    await supabase
      .from('food_logs')
      .select('*')
      .eq('user_id', userId)
      .order('logged_at', { ascending: false })
      .limit(limit)
  ) || []
}

// ------------------------------------------------------------------ water ----

export async function listWaterLogsByDate(userId, ymd) {
  const { startIso, endIso } = dayRangeIso(ymd)
  return (
    unwrap(
      await supabase
        .from('water_logs')
        .select('*')
        .eq('user_id', userId)
        .gte('logged_at', startIso)
        .lt('logged_at', endIso)
        .order('logged_at', { ascending: false })
    ) || []
  )
}

export async function addWaterLog(userId, amountMl, note = null, loggedAt = null) {
  return unwrap(
    await supabase
      .from('water_logs')
      .insert({ user_id: userId, amount_ml: amountMl, note, logged_at: loggedAt || new Date().toISOString() })
      .select()
      .maybeSingle()
  )
}

export async function deleteWaterLog(id, userId) {
  const { error } = await supabase.from('water_logs').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
  return true
}

// ------------------------------------------------------------------ scans ----

export async function createFoodScan(userId, payload) {
  return unwrap(
    await supabase.from('food_scans').insert({ user_id: userId, ...payload }).select().maybeSingle()
  )
}

export async function getFoodScan(scanId, userId) {
  return unwrap(
    await supabase.from('food_scans').select('*').eq('id', scanId).eq('user_id', userId).maybeSingle()
  )
}

export async function recentFoodScans(userId, limit = 10) {
  return unwrap(
    await supabase
      .from('food_scans')
      .select('id, image_path, input_text, provider_used, model_used, is_mock, parsed_result, status, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit)
  ) || []
}

// ------------------------------------------------------------- activity log --

export async function recordActivity(userId, action, description, ipAddress = null) {
  try {
    await supabase
      .from('activity_logs')
      .insert({ user_id: userId, action, description, ip_address: ipAddress })
  } catch {
    // Audit logging must never block the user flow.
  }
}

export async function listActivityLogs(limit = 100, userId = null, action = '') {
  const safeLimit = Math.min(500, Math.max(1, Math.floor(Number(limit) || 100)))
  let query = supabase
    .from('activity_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(safeLimit)

  if (userId) query = query.eq('user_id', userId)
  if (action) query = query.eq('action', action)

  const logs = unwrap(await query) || []
  const userIds = [...new Set(logs.map(row => row.user_id).filter(Boolean))]
  const profiles = new Map()

  for (let offset = 0; offset < userIds.length; offset += 50) {
    const batch = userIds.slice(offset, offset + 50)
    const rows = unwrap(await supabase.from('profiles').select('id, name, email, role').in('id', batch)) || []
    for (const profile of rows) profiles.set(profile.id, profile)
  }

  return logs.map(row => ({ ...row, profiles: profiles.get(row.user_id) || null }))
}

export async function listActivityActions() {
  const rows = unwrap(await supabase.from('activity_logs').select('action'))
  const unique = new Set((rows || []).map((r) => r.action))
  return [...unique].sort()
}

// ----------------------------------------------------------------- storage ---

export async function uploadImage(file, folder = 'foods') {
  const { data } = await supabase.auth.getUser()
  const user = data?.user
  if (!user) throw new Error('Not authenticated.')

  if (!['foods', 'avatars'].includes(folder)) throw new Error('Invalid image folder.')
  const formats = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
  const ext = formats[file?.type]
  if (!ext) throw new Error('Only JPEG, PNG and WebP images are supported.')
  if (!file.size || file.size > 5 * 1024 * 1024) throw new Error('Image size must not exceed 5 MB.')
  const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14)
  const rand = Math.random().toString(16).slice(2, 10)
  const path = `${user.id}/${folder}/${stamp}_${rand}.${ext}`

  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
    cacheControl: '60',
    upsert: false,
    contentType: file.type || 'image/jpeg',
  })
  if (error) throw new Error(error.message)

  return path
}

export async function deleteImage(path) {
  if (!path) return
  const { data, error: authError } = await supabase.auth.getUser()
  if (authError || !data?.user) throw new Error('Not authenticated.')
  if (typeof path !== 'string' || !path.startsWith(data.user.id + '/')) throw new Error('Invalid image ownership.')
  const { error } = await supabase.storage.from(STORAGE_BUCKET).remove([path])
  if (error) throw new Error(error.message)
  invalidatePrivateImage(path)
}

// Compatibility helper for existing views. Uses private signed URLs only.
export function publicUrl(path) {
  return privateImageUrl(path)
}

// ------------------------------------------------------------------ admin ----

export async function adminUserStats(search = '', role = '') {
  const { data, error } = await supabase.rpc('admin_user_stats', { p_search: search, p_role: role })
  if (error) throw new Error(error.message)
  return data || []
}

export async function adminOverview() {
  const { data, error } = await supabase.rpc('admin_overview')
  if (error) throw new Error(error.message)
  return data || {}
}

// --------------------------------------------------------------- aggregates ---

// Retrieve records in stable batches instead of relying on the API row limit.
async function readAllRows(table, columns, userId, startIso, endIso) {
  const pageSize = 250
  const maxRows = 100000
  const rows = []
  let lastId = null
  while (true) {
    let query = supabase.from(table).select(columns).eq('user_id', userId).gte('logged_at', startIso).lt('logged_at', endIso).order('id', { ascending: true }).limit(pageSize)
    if (lastId !== null) query = query.gt('id', lastId)
    const page = unwrap(await query) || []
    if (!page.length) break
    const nextId = page[page.length - 1].id
    if (nextId == null || nextId === lastId) throw new Error('Unable to paginate nutrition records safely.')
    rows.push(...page)
    if (rows.length > maxRows) throw new Error('Too many records. Please select a shorter date range.')
    lastId = nextId
    if (page.length < pageSize) break
  }
  return rows
}

// Aggregate food logs for a local calendar range into per-day totals.
export async function foodTotalsByDay(userId, startYmd, endYmd) {
  const start = ymdToDate(startYmd)
  const endExclusive = ymdToDate(endYmd)
  endExclusive.setDate(endExclusive.getDate() + 1)

  const rows = await readAllRows('food_logs', 'id, logged_at, calories, protein, carbohydrates, fat', userId, start.toISOString(), endExclusive.toISOString())

  const map = {}
  for (const row of rows) {
    const day = localYmd(row.logged_at)
    if (!map[day]) {
      map[day] = { day, calories: 0, protein: 0, carbohydrates: 0, fat: 0, items: 0 }
    }
    map[day].calories += num(row.calories)
    map[day].protein += num(row.protein)
    map[day].carbohydrates += num(row.carbohydrates)
    map[day].fat += num(row.fat)
    map[day].items += 1
  }

  return map
}

export async function waterTotalsByDay(userId, startYmd, endYmd) {
  const start = ymdToDate(startYmd)
  const endExclusive = ymdToDate(endYmd)
  endExclusive.setDate(endExclusive.getDate() + 1)

  const rows = await readAllRows('water_logs', 'id, logged_at, amount_ml', userId, start.toISOString(), endExclusive.toISOString())

  const map = {}
  for (const row of rows) {
    const day = localYmd(row.logged_at)
    map[day] = (map[day] || 0) + num(row.amount_ml)
  }
  return map
}

export { localYmd, todayYmd }
