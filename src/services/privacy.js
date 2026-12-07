import { supabase } from '@/lib/supabase'

async function ownerId() {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  if (!data?.user) throw new Error('Authentication required.')
  return data.user.id
}

const datasets = [
  { table: 'profiles', owner: 'id', order: 'id', columns: 'id,name,email,avatar_path,weight_kg,height_cm,age,gender,activity_level,created_at,updated_at' },
  { table: 'user_goals', owner: 'user_id', order: 'user_id' },
  { table: 'user_settings', owner: 'user_id', order: 'user_id' },
  { table: 'water_reminders', owner: 'user_id', order: 'user_id' },
  { table: 'food_logs', owner: 'user_id', order: 'id' },
  { table: 'food_scans', owner: 'user_id', order: 'id', columns: 'id,user_id,image_path,input_text,provider_used,model_used,is_mock,parsed_result,status,created_at' },
  { table: 'water_logs', owner: 'user_id', order: 'id' },
  { table: 'wellness_preferences', owner: 'user_id', order: 'user_id', optional: true },
  { table: 'body_measurements', owner: 'user_id', order: 'id', optional: true },
  { table: 'favorite_foods', owner: 'user_id', order: 'id', optional: true },
  { table: 'meal_plans', owner: 'user_id', order: 'id', optional: true },
  { table: 'habit_logs', owner: 'user_id', order: 'id', optional: true },
  { table: 'user_achievements', owner: 'user_id', order: 'achievement_key', optional: true },
  { table: 'nutrition_chat_messages', owner: 'user_id', order: 'id', optional: true },
]

async function readDataset(config, userId) {
  const rows = []
  const pageSize = 250
  const maxRows = 50000
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const { data, error } = await supabase
      .from(config.table)
      .select(config.columns || '*')
      .eq(config.owner, userId)
      .order(config.order, { ascending: true })
      .range(offset, offset + pageSize - 1)

    if (error) throw error
    const page = data || []
    rows.push(...page)
    if (page.length < pageSize) return { rows, truncated: false }
  }
  return { rows, truncated: true }
}

export async function exportPersonalData(onProgress = null) {
  const userId = await ownerId()
  const archive = {
    application: 'NutriScan AI',
    format_version: 1,
    exported_at: new Date().toISOString(),
    account_id: userId,
    scope: 'Application records associated with the authenticated account. Does not include binary photos, passwords, access tokens, internal provider responses or data held by external AI providers.',
    complete: true,
    unavailable_datasets: [],
    truncated_datasets: [],
    records: {},
  }

  for (let index = 0; index < datasets.length; index++) {
    const config = datasets[index]
    if (typeof onProgress === 'function') onProgress({ current: index + 1, total: datasets.length, table: config.table })
    try {
      const result = await readDataset(config, userId)
      archive.records[config.table] = result.rows
      if (result.truncated) {
        archive.complete = false
        archive.truncated_datasets.push(config.table)
      }
    } catch (error) {
      archive.complete = false
      archive.unavailable_datasets.push(config.table)
    }
  }

  if (Object.keys(archive.records).length === 0) throw new Error('No application datasets could be exported.')
  if (await ownerId() !== userId) throw new Error('The authenticated account changed during export.')
  return archive
}

export async function getChatRecordCount() {
  const userId = await ownerId()
  const { count, error } = await supabase
    .from('nutrition_chat_messages')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
  if (error) throw error
  return count || 0
}

export async function clearAllNutritionChats() {
  const userId = await ownerId()
  const { error } = await supabase
    .from('nutrition_chat_messages')
    .delete()
    .eq('user_id', userId)
  if (error) throw error
  return true
}

export function downloadPersonalData(archive) {
  if (!archive || typeof archive !== 'object' || !archive.records) throw new Error('Invalid export archive.')
  const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const date = new Date().toISOString().slice(0, 10)
  link.href = url
  link.download = `nutriscan-personal-data-${date}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
