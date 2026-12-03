// Thin fetch wrapper for the Vercel serverless functions under /api.
// Attaches the current Supabase access token and normalises the {success, message, data} envelope.

import { supabase } from '@/lib/supabase'

async function authHeader() {
  const { data } = await supabase.auth.getSession()
  const token = data?.session?.access_token
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export async function apiRequest(path, { method = 'GET', body = null } = {}) {
  const headers = { ...(await authHeader()) }
  let payload

  if (body !== null && body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(path, { method, headers, body: payload })
  } catch {
    throw new Error('Tidak dapat menghubungi server. Periksa koneksi Anda.')
  }

  let json = null
  try {
    json = await response.json()
  } catch {
    json = null
  }

  if (!response.ok || (json && json.success === false)) {
    throw new Error(json?.message || `Permintaan gagal (${response.status}).`)
  }

  return json
}
