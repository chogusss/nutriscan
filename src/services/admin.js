import { supabase } from '@/lib/supabase'
import { apiRequest } from '@/lib/api'

export async function getAdminAiUsage(days = 7) {
  const period = Number(days)
  if (!Number.isInteger(period) || period < 1 || period > 90) {
    throw new Error('Invalid reporting period.')
  }

  const { data, error } = await supabase.rpc('admin_ai_usage', { p_days: period })
  if (error) throw new Error(error.message || 'Unable to load AI usage statistics.')
  if (!data || !Array.isArray(data.daily)) throw new Error('Invalid AI usage response.')
  return data
}

export async function getAdminAiStatus() {
  const response = await apiRequest('/api/ai-status')
  if (!response?.data) throw new Error('AI service status unavailable.')
  return response.data
}

export async function testAdminAiConnection() {
  const response = await apiRequest('/api/ai-test', { method: 'POST' })
  if (!response?.data) throw new Error('AI connection test unavailable.')
  return response.data
}

export function formatAdminNumber(value, locale = 'id-ID') {
  if (value === null || value === undefined || value === '') return '—'
  const number = Number(value)
  return Number.isFinite(number) ? number.toLocaleString(locale) : '—'
}
