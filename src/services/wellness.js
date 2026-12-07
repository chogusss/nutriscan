import { supabase } from '@/lib/supabase'

const NUTRIENTS = ['calories', 'protein', 'carbohydrates', 'fat', 'fiber', 'sugar', 'sodium']

async function ownerId() {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  if (!data.user) throw new Error('Authentication required.')
  return data.user.id
}

async function execute(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}

function textValue(value, max = 500) {
  return String(value ?? '').trim().slice(0, max)
}

function positive(value, label, max = 5000) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0 || n > max) throw new Error(`Invalid ${label}.`)
  return n
}

function dateValue(value) {
  const date = String(value || '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid date.')
  const parsed = new Date(`${date}T00:00:00Z`)
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new Error('Invalid date.')
  return date
}

function foodPayload(food, nullable = false) {
  const name = textValue(food.food_name || food.name, 180)
  if (!name) throw new Error('Food name is required.')
  const payload = {
    food_name: name,
    portion: positive(food.portion ?? 100, 'portion'),
    portion_unit: textValue(food.portion_unit || 'gram', 30),
    source: textValue(food.source || 'manual', 50),
    is_ai_estimate: Boolean(food.is_ai_estimate),
  }
  for (const key of NUTRIENTS) {
    if (nullable && (food[key] == null || food[key] === '')) {
      payload[key] = null
      continue
    }
    const value = Number(food[key] ?? 0)
    if (!Number.isFinite(value) || value < 0 || value > 1000000) throw new Error(`Invalid ${key}.`)
    payload[key] = Math.round(value * 100) / 100
  }
  return payload
}

export const defaultPreferences = Object.freeze({
  onboarding_completed: false,
  health_goal: 'balanced',
  diet_type: 'none',
  allergies: [],
  food_preferences: '',
  target_weight_kg: null,
  meal_reminders_enabled: false,
  breakfast_time: '07:00',
  lunch_time: '12:00',
  dinner_time: '19:00',
  diary_reminder_enabled: false,
  diary_reminder_time: '20:00',
  ai_context_consent: false,
})

export async function getWellnessPreferences() {
  const userId = await ownerId()
  const data = await execute(supabase.from('wellness_preferences').select('*').eq('user_id', userId).maybeSingle())
  return { ...defaultPreferences, ...data, allergies: [...(data?.allergies || [])] }
}

export async function saveWellnessPreferences(values) {
  const userId = await ownerId()
  const payload = { user_id: userId }
  for (const key of Object.keys(defaultPreferences)) {
    if (Object.prototype.hasOwnProperty.call(values, key)) payload[key] = values[key]
  }
  if ('health_goal' in payload && !['balanced','maintain','lose','gain','fitness'].includes(payload.health_goal)) throw new Error('Invalid health goal.')
  if ('diet_type' in payload && !['none','vegetarian','vegan','pescatarian','halal','other'].includes(payload.diet_type)) throw new Error('Invalid diet type.')
  if ('allergies' in payload) payload.allergies = Array.isArray(payload.allergies) ? [...new Set(payload.allergies.map(x => textValue(x, 100)).filter(Boolean))].slice(0, 30) : []
  if ('food_preferences' in payload) payload.food_preferences = textValue(payload.food_preferences, 1500)
  if ('target_weight_kg' in payload) payload.target_weight_kg = payload.target_weight_kg == null || payload.target_weight_kg === '' ? null : positive(payload.target_weight_kg, 'target weight', 500)
  return execute(supabase.from('wellness_preferences').upsert(payload, { onConflict: 'user_id' }).select().single())
}

export async function listBodyMeasurements() {
  const userId = await ownerId()
  return execute(supabase.from('body_measurements').select('*').eq('user_id', userId).order('measured_on', { ascending: false }).limit(365))
}

export async function saveBodyMeasurement(value) {
  const userId = await ownerId()
  const payload = {
    user_id: userId,
    measured_on: dateValue(value.measured_on),
    weight_kg: positive(value.weight_kg, 'weight', 500),
    waist_cm: value.waist_cm == null || value.waist_cm === '' ? null : positive(value.waist_cm, 'waist circumference', 400),
    note: textValue(value.note),
  }
  return execute(supabase.from('body_measurements').upsert(payload, { onConflict: 'user_id,measured_on' }).select().single())
}

export async function removeBodyMeasurement(id) {
  const userId = await ownerId()
  return execute(supabase.from('body_measurements').delete().eq('user_id', userId).eq('id', id))
}

export async function listFavoriteFoods() {
  const userId = await ownerId()
  return execute(supabase.from('favorite_foods').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(500))
}

export async function saveFavoriteFood(food) {
  const userId = await ownerId()
  const payload = { ...foodPayload(food), user_id: userId, source_ref: food.source_ref ? textValue(food.source_ref, 180) : null }
  return execute(supabase.from('favorite_foods').insert(payload).select().single())
}

export async function removeFavoriteFood(id) {
  const userId = await ownerId()
  return execute(supabase.from('favorite_foods').delete().eq('user_id', userId).eq('id', id))
}

export async function listMealPlans(start, end) {
  const userId = await ownerId()
  return execute(supabase.from('meal_plans').select('*').eq('user_id', userId).gte('planned_on', dateValue(start)).lte('planned_on', dateValue(end)).order('planned_on').order('id').limit(500))
}

export async function saveMealPlan(plan) {
  const userId = await ownerId()
  if (!['breakfast', 'lunch', 'dinner', 'snack'].includes(plan.meal_type)) throw new Error('Invalid meal type.')
  const payload = {
    ...foodPayload(plan, true),
    user_id: userId,
    planned_on: dateValue(plan.planned_on),
    meal_type: plan.meal_type,
    note: textValue(plan.note),
    is_completed: Boolean(plan.is_completed),
  }
  const table = supabase.from('meal_plans')
  return execute(plan.id ? table.update(payload).eq('id', plan.id).eq('user_id', userId).select().single() : table.insert(payload).select().single())
}

export async function setMealCompleted(id, completed) {
  const userId = await ownerId()
  return execute(supabase.from('meal_plans').update({ is_completed: Boolean(completed) }).eq('id', id).eq('user_id', userId).select().single())
}

export async function removeMealPlan(id) {
  const userId = await ownerId()
  return execute(supabase.from('meal_plans').delete().eq('user_id', userId).eq('id', id))
}

export const habitKeys = ['food_diary', 'hydration', 'movement', 'mindful_meal', 'sleep_routine']

export async function listHabitLogs(start, end) {
  const userId = await ownerId()
  return execute(supabase.from('habit_logs').select('*').eq('user_id', userId).gte('completed_on', dateValue(start)).lte('completed_on', dateValue(end)).order('completed_on', { ascending: false }).limit(1000))
}

export async function toggleHabit(habitKey, date, completed) {
  const userId = await ownerId()
  if (!habitKeys.includes(habitKey)) throw new Error('Unknown habit.')
  const day = dateValue(date)
  if (completed) return execute(supabase.from('habit_logs').upsert({ user_id: userId, habit_key: habitKey, completed_on: day }, { onConflict: 'user_id,habit_key,completed_on', ignoreDuplicates: true }))
  return execute(supabase.from('habit_logs').delete().eq('user_id', userId).eq('habit_key', habitKey).eq('completed_on', day))
}

export async function listAchievements() {
  const userId = await ownerId()
  return execute(supabase.from('user_achievements').select('*').eq('user_id', userId).order('unlocked_at', { ascending: false }))
}

export async function unlockAchievement(key) {
  const userId = await ownerId()
  const achievementKey = textValue(key, 100)
  if (!achievementKey) throw new Error('Invalid achievement.')
  return execute(supabase.from('user_achievements').upsert({ user_id: userId, achievement_key: achievementKey }, { onConflict: 'user_id,achievement_key', ignoreDuplicates: true }))
}

export async function listChatMessages(conversationId) {
  const userId = await ownerId()
  const rows = await execute(supabase.from('nutrition_chat_messages').select('*').eq('user_id', userId).eq('conversation_id', conversationId).order('id', { ascending: false }).limit(100))
  return rows.reverse()
}

export async function saveChatMessage(conversationId, role, content) {
  const userId = await ownerId()
  if (!['user','assistant'].includes(role)) throw new Error('Invalid message role.')
  const message = textValue(content, 12000)
  if (!message) throw new Error('Empty message.')
  return execute(supabase.from('nutrition_chat_messages').insert({ user_id: userId, conversation_id: conversationId, role, content: message }).select().single())
}

export async function deleteConversation(conversationId) {
  const userId = await ownerId()
  return execute(supabase.from('nutrition_chat_messages').delete().eq('user_id', userId).eq('conversation_id', conversationId))
}
