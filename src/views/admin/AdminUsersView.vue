<script setup>
import { onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { adminUserStats, updateProfile } from '@/services/data'
import { apiRequest } from '@/lib/api'
import { showError, showSuccess } from '@/lib/toast'
import { formatDateTime } from '@/lib/datetime'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'

const { t, lang } = useI18n()
const auth = useAuthStore()

const search = ref('')
const roleFilter = ref('')
const loading = ref(true)
const users = ref([])
const busyId = ref(null)

const resetOpen = ref(false)
const resetTarget = ref(null)
const newPassword = ref('')
const resetting = ref(false)

const roleOptions = ['', 'user', 'admin']

async function load() {
  loading.value = true
  try {
    users.value = await adminUserStats(search.value.trim(), roleFilter.value)
  } catch (err) {
    showError(err.message)
  } finally {
    loading.value = false
  }
}

async function changeRole(user, role) {
  if (user.role === role) return
  busyId.value = user.id
  try {
    await updateProfile(user.id, { role })
    user.role = role
    showSuccess(t('save_success'))
  } catch (err) {
    showError(err.message)
  } finally {
    busyId.value = null
  }
}

function openReset(user) {
  resetTarget.value = user
  newPassword.value = ''
  resetOpen.value = true
}

async function submitReset() {
  if (!resetTarget.value || newPassword.value.length < 8) {
    showError(t('admin_new_password') + ' ≥ 8')
    return
  }
  resetting.value = true
  try {
    await apiRequest('/api/admin-reset-password', {
      method: 'POST',
      body: { userId: resetTarget.value.id, newPassword: newPassword.value },
    })
    showSuccess(t('save_success'))
    resetOpen.value = false
  } catch (err) {
    showError(err.message)
  } finally {
    resetting.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1>{{ t('users_title') }}</h1>
        <p class="page-sub">{{ t('users_subtitle') }}</p>
      </div>
    </div>

    <section class="card">
      <div class="card-body">
        <div class="inline">
          <div class="search-pill">
            <AppIcon name="search" :size="16" />
            <input v-model="search" type="text" :placeholder="t('admin_search_users')" @keyup.enter="load" />
          </div>
          <select v-model="roleFilter" class="select" style="width: auto">
            <option v-for="r in roleOptions" :key="r" :value="r">{{ r === '' ? t('admin_all_roles') : r }}</option>
          </select>
          <button type="button" class="btn btn-primary btn-sm" @click="load">{{ t('filter') }}</button>
          <button type="button" class="btn btn-soft btn-sm" @click="search = ''; roleFilter = ''; load()">{{ t('reset') }}</button>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="table-scroll">
        <table class="table">
          <thead>
            <tr>
              <th>{{ t('user_col') }}</th>
              <th>{{ t('admin_role') }}</th>
              <th>{{ t('counts_col') }}</th>
              <th>{{ t('registered_col') }}</th>
              <th>{{ t('admin_last_activity') }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading"><td colspan="6" class="empty">{{ t('loading') }}</td></tr>
            <tr v-else-if="users.length === 0"><td colspan="6" class="empty">{{ t('no_users_found') }}</td></tr>
            <template v-else>
              <tr v-for="u in users" :key="u.id">
                <td>
                  <div class="strong">{{ u.name || '—' }}</div>
                  <div class="text-xs muted">{{ u.email }}</div>
                </td>
                <td>
                  <span class="badge" :class="u.role === 'admin' ? 'badge-accent' : ''">{{ u.role }}</span>
                </td>
                <td class="text-sm">{{ u.scan_count }} / {{ u.food_log_count }} / {{ u.water_log_count }}</td>
                <td class="text-xs muted">{{ formatDateTime(u.created_at, lang) }}</td>
                <td class="text-xs muted">{{ u.last_activity_at ? formatDateTime(u.last_activity_at, lang) : '—' }}</td>
                <td>
                  <div class="row-actions">
                    <button
                      type="button"
                      class="btn btn-soft btn-sm"
                      :disabled="busyId === u.id || u.id === auth.user?.id"
                      @click="changeRole(u, u.role === 'admin' ? 'user' : 'admin')"
                    >
                      {{ u.role === 'admin' ? t('set_user') : t('set_admin') }}
                    </button>
                    <button type="button" class="btn btn-secondary btn-sm" @click="openReset(u)">
                      <AppIcon name="lock" :size="13" />
                    </button>
                  </div>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </section>

    <AppModal v-model="resetOpen" :title="t('reset_pw_title')">
      <p class="note">{{ t('account') }}: <strong>{{ resetTarget?.email }}</strong></p>
      <div class="field">
        <label class="field-label">{{ t('admin_new_password') }}</label>
        <input v-model="newPassword" type="text" class="input" autocomplete="off" />
      </div>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="resetOpen = false">{{ t('cancel') }}</button>
        <button type="button" class="btn btn-primary" :disabled="resetting" @click="submitReset">
          {{ resetting ? t('loading') : t('save') }}
        </button>
      </template>
    </AppModal>
  </div>
</template>

<style scoped>
.search-pill {
  display: flex;
  align-items: center;
  gap: 9px;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  padding: 9px 14px;
  color: var(--muted);
  min-width: 260px;
}
.search-pill input {
  border: none;
  outline: none;
  background: transparent;
  font-family: inherit;
  font-size: 0.9rem;
  color: var(--text);
  width: 100%;
}
</style>
