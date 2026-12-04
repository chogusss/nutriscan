// Authentication store backed by Supabase Auth + the `profiles` table.

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { supabase } from '@/lib/supabase'
import { getProfile, recordActivity, updateProfile as updateProfileRow } from '@/services/data'

export const useAuthStore = defineStore('auth', () => {
  const session = ref(null)
  const user = ref(null)
  const profile = ref(null)
  const ready = ref(false)

  const isAuthenticated = computed(() => !!user.value)
  const isAdmin = computed(() => profile.value?.role === 'admin')
  const displayName = computed(() => profile.value?.name || user.value?.email || 'User')

  async function loadProfile() {
    if (!user.value) {
      profile.value = null
      return null
    }
    try {
      profile.value = await getProfile(user.value.id)
    } catch (err) {
      console.error('[NutriScan] Failed to load profile:', err)
      profile.value = null
    }
    return profile.value
  }

  async function setSession(nextSession) {
    session.value = nextSession
    user.value = nextSession?.user || null
    await loadProfile()
  }

  async function init() {
    if (ready.value) return
    const { data } = await supabase.auth.getSession()
    await setSession(data?.session || null)

    supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      session.value = nextSession
      user.value = nextSession?.user || null
      await loadProfile()
    })

    ready.value = true
  }

  async function login(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) throw new Error(error.message)
    await setSession(data.session)
    if (user.value) {
      void recordActivity(user.value.id, 'login', 'Login berhasil')
    }
    return user.value
  }

  async function register(name, email, password) {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name: name.trim() } },
    })
    if (error) throw new Error(error.message)

    // When email confirmation is enabled, no session is returned yet.
    if (!data.session) {
      return { needsConfirmation: true }
    }
    await setSession(data.session)
    return { needsConfirmation: false }
  }

  async function logout() {
    if (user.value) {
      void recordActivity(user.value.id, 'logout', 'Logout')
    }
    await supabase.auth.signOut()
    session.value = null
    user.value = null
    profile.value = null
  }

  async function saveProfile(patch) {
    if (!user.value) throw new Error('Not authenticated.')
    const updated = await updateProfileRow(user.value.id, patch)
    if (updated) profile.value = { ...profile.value, ...updated }
    return updated
  }

  async function requestPasswordReset(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw new Error(error.message)
    return true
  }

  async function updatePassword(password) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(error.message)
    return true
  }

  return {
    session,
    user,
    profile,
    ready,
    isAuthenticated,
    isAdmin,
    displayName,
    init,
    login,
    register,
    logout,
    loadProfile,
    saveProfile,
    requestPasswordReset,
    updatePassword,
  }
})
