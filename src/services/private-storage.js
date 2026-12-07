import { reactive, ref } from 'vue'
import { supabase, STORAGE_BUCKET } from '@/lib/supabase'

const SIGNED_URL_TTL = 900
const REFRESH_AFTER_MS = 840000
const RETRY_AFTER_MS = 60000
const MAX_CACHE_ENTRIES = 300
const owner = ref(null)
const cache = reactive(new Map())
const pending = new Map()
const timers = new Map()
let generation = 0

export function clearPrivateImageCache() {
  generation++
  for (const timer of timers.values()) clearTimeout(timer)
  timers.clear()
  pending.clear()
  cache.clear()
}

export function setStorageUser(userId) {
  const next = typeof userId === 'string' && userId ? userId : null
  if (owner.value === next) return
  clearPrivateImageCache()
  owner.value = next
}

function normalizePath(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 4096) return null
  let path = value.trim()
  if (/^https?:\/\//i.test(path)) {
    try {
      const url = new URL(path)
      const project = new URL(import.meta.env.VITE_SUPABASE_URL)
      if (url.origin !== project.origin) return null
      const prefixes = [
        `/storage/v1/object/public/${STORAGE_BUCKET}/`,
        `/storage/v1/object/sign/${STORAGE_BUCKET}/`,
        `/storage/v1/object/authenticated/${STORAGE_BUCKET}/`
      ]
      const prefix = prefixes.find(item => url.pathname.startsWith(item))
      if (!prefix) return null
      path = decodeURIComponent(url.pathname.slice(prefix.length))
    } catch { return null }
  }
  const parts = path.split('/')
  if (parts.length !== 3 || parts[0] !== owner.value) return null
  if (!['avatars', 'foods'].includes(parts[1])) return null
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(parts[2])) return null
  return path
}

function removeEntry(path) {
  if (timers.has(path)) clearTimeout(timers.get(path))
  timers.delete(path)
  cache.delete(path)
}

function storeEntry(path, url, lifetime) {
  if (cache.size >= MAX_CACHE_ENTRIES && !cache.has(path)) {
    removeEntry(cache.keys().next().value)
  }
  if (timers.has(path)) clearTimeout(timers.get(path))
  cache.set(path, { url, expiresAt: Date.now() + lifetime })
  timers.set(path, setTimeout(() => {
    timers.delete(path)
    cache.delete(path)
  }, lifetime))
}

async function requestSignedUrl(path) {
  if (pending.has(path) || !owner.value) return
  const ticket = { generation, userId: owner.value }
  pending.set(path, ticket)
  try {
    const { data, error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(path, SIGNED_URL_TTL)
    if (ticket.generation !== generation || ticket.userId !== owner.value || pending.get(path) !== ticket) return
    if (error || !data?.signedUrl) throw new Error('Image access unavailable.')
    storeEntry(path, data.signedUrl, REFRESH_AFTER_MS)
  } catch {
    if (ticket.generation === generation && ticket.userId === owner.value && pending.get(path) === ticket) {
      storeEntry(path, '', RETRY_AFTER_MS)
    }
  } finally {
    if (pending.get(path) === ticket) pending.delete(path)
  }
}

// Reactive image lookup for Vue templates and computed properties.
// Returns an empty string until a valid signed URL becomes available.
// Never falls back to a public URL or an external image host.
export function privateImageUrl(value) {
  if (!owner.value) return ''
  const path = normalizePath(value)
  if (!path) return ''
  const entry = cache.get(path)
  if (entry && entry.expiresAt > Date.now()) return entry.url
  if (!pending.has(path)) void requestSignedUrl(path)
  return ''
}

export function invalidatePrivateImage(value) {
  const path = normalizePath(value)
  if (path) {
    pending.delete(path)
    removeEntry(path)
  }
}
