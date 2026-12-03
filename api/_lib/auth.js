// Server-side auth helpers for Vercel functions.
// Verifies the caller's Supabase access token before running protected work.

import { createClient } from '@supabase/supabase-js'

function env() {
  return {
    url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '',
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  }
}

export function getUserToken(req) {
  const header = req.headers.authorization || req.headers.Authorization || ''
  return header.startsWith('Bearer ') ? header.slice(7).trim() : ''
}

export function createUserClient(token) {
  const { url, anonKey } = env()
  return createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export function createServiceClient() {
  const { url, serviceKey } = env()
  if (!url || !serviceKey) return null
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

// Returns { user, token } for a valid access token, otherwise null.
export async function requireUser(req) {
  const token = getUserToken(req)
  const { url, anonKey } = env()
  if (!token || !url || !anonKey) return null

  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await client.auth.getUser(token)
  if (error || !data?.user) return null
  return { user: data.user, token }
}

// Returns { user, token, role } or null when not an authenticated admin.
export async function requireAdmin(req) {
  const auth = await requireUser(req)
  if (!auth) return null

  const client = createUserClient(auth.token)
  const { data, error } = await client
    .from('profiles')
    .select('role')
    .eq('id', auth.user.id)
    .maybeSingle()

  if (error || data?.role !== 'admin') return null
  return { user: auth.user, token: auth.token, role: 'admin' }
}
