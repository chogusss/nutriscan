<script setup>
import { onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { adminUserStats, listActivityActions, listActivityLogs } from '@/services/data'
import { showError } from '@/lib/toast'
import { formatDateTime } from '@/lib/datetime'
import AppIcon from '@/components/AppIcon.vue'

const { t, lang } = useI18n()

const loading = ref(true)
const logs = ref([])
const users = ref([])
const actions = ref([])

const userFilter = ref('')
const actionFilter = ref('')
const limit = 200

async function load() {
  loading.value = true
  try {
    logs.value = await listActivityLogs(limit, userFilter.value || null, actionFilter.value || '')
  } catch (err) {
    showError(err.message)
  } finally {
    loading.value = false
  }
}

function reset() {
  userFilter.value = ''
  actionFilter.value = ''
  load()
}

onMounted(async () => {
  try {
    const [u, a] = await Promise.all([adminUserStats('', ''), listActivityActions()])
    users.value = u
    actions.value = a
  } catch {
    /* filters are optional */
  }
  await load()
})
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1>{{ t('logs_title') }}</h1>
        <p class="page-sub">{{ t('logs_subtitle') }}</p>
      </div>
      <span class="badge">{{ logs.length }} {{ t('events') }}</span>
    </div>

    <section class="card">
      <div class="card-body inline">
        <select v-model="userFilter" class="select" style="width: auto; min-width: 200px">
          <option value="">{{ t('all_users') }}</option>
          <option v-for="u in users" :key="u.id" :value="u.id">{{ u.name || u.email }}</option>
        </select>
        <select v-model="actionFilter" class="select" style="width: auto; min-width: 160px">
          <option value="">{{ t('all_actions') }}</option>
          <option v-for="a in actions" :key="a" :value="a">{{ a }}</option>
        </select>
        <button type="button" class="btn btn-primary btn-sm" @click="load">{{ t('apply_filter') }}</button>
        <button type="button" class="btn btn-soft btn-sm" @click="reset">{{ t('reset') }}</button>
      </div>
    </section>

    <section class="card">
      <div class="card-header"><span class="card-title">{{ t('activity_trail') }}</span></div>
      <div class="table-scroll">
        <table class="table">
          <thead>
            <tr>
              <th>{{ t('time_col') }}</th>
              <th>{{ t('user_col') }}</th>
              <th>{{ t('admin_role') }}</th>
              <th>{{ t('description_col') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading"><td colspan="4" class="empty">{{ t('loading') }}</td></tr>
            <tr v-else-if="logs.length === 0"><td colspan="4" class="empty">{{ t('no_logs_filter') }}</td></tr>
            <template v-else>
              <tr v-for="log in logs" :key="log.id">
                <td class="text-xs muted">{{ formatDateTime(log.created_at, lang) }}</td>
                <td>
                  <div class="strong">{{ log.profiles?.name || 'System' }}</div>
                  <div class="text-xs muted">{{ log.profiles?.email || '—' }}</div>
                </td>
                <td><span class="badge" :class="log.profiles?.role === 'admin' ? 'badge-accent' : ''">{{ log.profiles?.role || '—' }}</span></td>
                <td>
                  <span class="badge" style="margin-right: 6px">{{ log.action }}</span>
                  {{ log.description }}
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.page-header .badge {
  align-self: flex-start;
}
</style>
