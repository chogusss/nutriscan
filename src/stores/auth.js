import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { supabase } from '@/lib/supabase'
import { getProfile, recordActivity, updateProfile as updateProfileRow } from '@/services/data'
import { setStorageUser, clearPrivateImageCache } from '@/services/private-storage'
import { supportsPush, disableBackgroundPush } from '@/lib/push-notifications'
import { showError } from '@/lib/toast'

export const useAuthStore = defineStore('auth', () => {
  const session = ref(null)
  const user = ref(null)
  const profile = ref(null)
  const ready = ref(false)
  let initialization = null
  let sessionGeneration = 0
  let profileRequest = 0
  let pendingProfile = null

  const isAuthenticated = computed(() => !!user.value)
  const isAdmin = computed(() => !!user.value && profile.value?.id === user.value.id && profile.value?.role === 'admin')
  const displayName = computed(() => profile.value?.name || user.value?.email || 'User')

  function assignSession(nextSession) {
    const previousId = user.value?.id || null
    const nextId = nextSession?.user?.id || null
    if (previousId !== nextId) {
      sessionGeneration++
      profileRequest++
      pendingProfile = null
      profile.value = null
      setStorageUser(nextId)
    }
    session.value = nextSession || null
    user.value = nextSession?.user || null
    if (!nextId) profile.value = null
    return previousId !== nextId
  }

  async function loadProfile() {
    const userId = user.value?.id
    const generation = sessionGeneration
    if (!userId) {
      profile.value = null
      return null
    }
    if (pendingProfile?.userId === userId && pendingProfile.generation === generation) return pendingProfile.promise
    const request = ++profileRequest
    const ticket = {userId, generation, promise:null}
    pendingProfile = ticket
    ticket.promise = (async () => {
      try {
        const result = await getProfile(userId)
        if (generation !== sessionGeneration || user.value?.id !== userId) return null
        if (request !== profileRequest) return profile.value
        profile.value = result?.id === userId ? result : null
        return profile.value
      } catch {
        if (generation === sessionGeneration && request === profileRequest) profile.value = null
        return null
      } finally {
        if (pendingProfile === ticket) pendingProfile = null
      }
    })()
    return ticket.promise
  }

  async function setSession(nextSession) {
    assignSession(nextSession)
    await loadProfile()
  }

  async function init() {
    if (ready.value) return
    if (initialization) return initialization
    initialization = (async () => {
      const { data, error } = await supabase.auth.getSession()
      await setSession(error ? null : data?.session || null)
      supabase.auth.onAuthStateChange((event, nextSession) => {
        const changed = assignSession(nextSession)
        if (nextSession?.user && (changed || event === 'USER_UPDATED' || event === 'SIGNED_IN' || !profile.value)) {
          const generation = sessionGeneration
          setTimeout(() => {
            if (generation === sessionGeneration) void loadProfile()
          }, 0)
        }
      })
      ready.value = true
    })()
    try { await initialization } finally { initialization = null }
  }

  async function login(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw new Error(error.message)
    await setSession(data.session)
    if (user.value) void recordActivity(user.value.id, 'login', 'Login berhasil')
    return user.value
  }

  async function register(name, email, password) {
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() } } })
    if (error) throw new Error(error.message)
    if (!data.session) return { needsConfirmation: true }
    await setSession(data.session)
    return { needsConfirmation: false }
  }

  async function logout() {
    const userId = user.value?.id
    if (userId) void recordActivity(userId, 'logout', 'Logout')
    if (userId && supportsPush()) {
      try {
        const registration = await navigator.serviceWorker.getRegistration()
        const subscription = await registration?.pushManager.getSubscription()
        if (subscription) await disableBackgroundPush()
      } catch {
        showError('Subscription notifikasi belum dapat dilepaskan. Periksa izin notifikasi browser atau hapus perangkat dari pengaturan akun.')
      }
    }
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) throw new Error(error.message || 'Unable to sign out.')
    assignSession(null)
    setStorageUser(null)
    clearPrivateImageCache()
  }

  async function saveProfile(patch) {
    const userId = user.value?.id
    const generation = sessionGeneration
    if (!userId) throw new Error('Not authenticated.')
    const updated = await updateProfileRow(userId, patch)
    if (updated && generation === sessionGeneration && user.value?.id === userId) {
      profileRequest++
      pendingProfile = null
      profile.value = { ...profile.value, ...updated }
    }
    return updated
  }

  async function requestPasswordReset(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` })
    if (error) throw new Error(error.message)
    return true
  }

  async function updatePassword(password) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(error.message)
    return true
  }

  return { session, user, profile, ready, isAuthenticated, isAdmin, displayName, init, login, register, logout, loadProfile, saveProfile, requestPasswordReset, updatePassword }
})
