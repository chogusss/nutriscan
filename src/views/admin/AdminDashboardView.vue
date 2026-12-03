<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '@/i18n'
import { adminOverview, adminUserStats, listActivityLogs } from '@/services/data'
import { showError } from '@/lib/toast'
import { formatDateTime } from '@/lib/datetime'
import AppIcon from '@/components/AppIcon.vue'

const { t, lang } = useI18n()

const loading = ref(true)
const overview = ref({})
const recentUsers = ref([])
const recentLogs = ref([])

const cards = computed(() => [
  { key: 'total_users', label: t('registered_users'), icon: 'users' },
  { key: 'total_scans', label: t('total_ai_scans'), icon: 'scan' },
  { key: 'total_food_logs', label: t('food_diary_logs'), icon: 'utensils' },
  { key: 'total_water', label: t('admin_total_water'), icon: 'droplet' },
  { key: 'scans_today', label: t('admin_scans_today'), icon: 'activity' },
  { key: 'users_today', label: t('admin_users_today'), icon: 'plus' },
  { key: 'live_scans', label: t('admin_live_scans'), icon: 'cpu' },
  { key: 'total_admins', label: t('admin_total_admins'), icon: 'shield' },
])

async function load() {
  loading.value = true
  try {
    const [ov, users, logs] = await Promise.all([
      adminOverview(),
      adminUserStats('', ''),
      listActivityLogs(6),
    ])
    overview.value = ov || {}
    recentUsers.value = (users || []).slice(0, 5)
    recentLogs.value = logs
  } catch (err) {
    showError(err.message)
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1>{{ t('admin_overview_title') }}</h1>
        <p class="page-sub">{{ t('admin_overview_sub') }}</p>
      </div>
      <div class="inline">
        <RouterLink :to="{ name: 'admin-users' }" class="btn btn-primary btn-sm">
          <AppIcon name="users" :size="15" /> {{ t('manage_users') }}
        </RouterLink>
        <RouterLink :to="{ name: 'admin-ai' }" class="btn btn-secondary btn-sm">
          <AppIcon name="cpu" :size="15" /> {{ t('ai_status_btn') }}
        </RouterLink>
      </div>
    </div>

    <div class="grid grid-4">
      <div v-for="card in cards" :key="card.key" class="stat">
        <div class="inline" style="gap: 8px">
          <AppIcon :name="card.icon" :size="16" />
          <span class="stat-label">{{ card.label }}</span>
        </div>
        <div class="stat-value">{{ overview[card.key] ?? 0 }}</div>
      </div>
    </div>

    <div class="grid grid-2" style="align-items: start">
      <section class="card">
        <div class="card-header">
          <span class="card-title">{{ t('recent_registrations') }}</span>
          <RouterLink :to="{ name: 'admin-users' }" class="text-xs strong">{{ t('view_all') }}</RouterLink>
        </div>
        <div v-if="recentUsers.length === 0" class="empty">{{ t('no_users_found') }}</div>
        <div v-else class="row-list">
          <RouterLink v-for="u in recentUsers" :key="u.id" :to="{ name: 'admin-users' }" class="row">
            <div class="row-thumb">{{ (u.name || u.email || 'U').charAt(0).toUpperCase() }}</div>
            <div class="row-main">
              <div class="row-title">{{ u.name || '—' }}</div>
              <div class="row-sub">{{ u.email }}</div>
            </div>
            <span class="badge" :class="u.role === 'admin' ? 'badge-accent' : ''">{{ u.role }}</span>
          </RouterLink>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <span class="card-title">{{ t('latest_logs') }}</span>
          <RouterLink :to="{ name: 'admin-logs' }" class="text-xs strong">{{ t('all_logs') }}</RouterLink>
        </div>
        <div v-if="recentLogs.length === 0" class="empty">{{ t('no_activity_logs') }}</div>
        <div v-else class="row-list">
          <div v-for="log in recentLogs" :key="log.id" class="row">
            <div class="row-thumb"><AppIcon name="activity" :size="16" /></div>
            <div class="row-main">
              <div class="row-title">{{ log.description }}</div>
              <div class="row-sub">{{ log.profiles?.name || 'System' }} · {{ formatDateTime(log.created_at, lang) }}</div>
            </div>
            <span class="badge">{{ log.action }}</span>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.row-thumb {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--accent-soft);
  color: var(--accent);
  display: grid;
  place-items: center;
  font-weight: 800;
  flex-shrink: 0;
}
</style>
