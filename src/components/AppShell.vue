<script setup>
import { computed, onMounted, onUnmounted } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { getReminder, addWaterLog } from '@/services/data'
import { dismissBanner, reminderBanner, startScheduler, stopScheduler } from '@/lib/water-reminder'
import { showError, showSuccess } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'
import LangSwitch from '@/components/LangSwitch.vue'
import ToastHost from '@/components/ToastHost.vue'

const { t } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const navItems = computed(() => {
  const items = [
    { key: 'dashboard', to: { name: 'dashboard' }, icon: 'home', label: t('nav_home') },
    { key: 'diary', to: { name: 'diary' }, icon: 'calendar', label: t('nav_history') },
    { key: 'scan', to: { name: 'scan' }, icon: 'scan', label: t('nav_scan_ai'), cta: true },
    { key: 'report', to: { name: 'report' }, icon: 'chart', label: t('nav_statistics') },
    { key: 'water', to: { name: 'water' }, icon: 'water', label: t('nav_water') },
    { key: 'profile', to: { name: 'profile' }, icon: 'user', label: t('nav_profile') },
  ]
  if (auth.isAdmin) {
    items.push({ key: 'admin', to: { name: 'admin-dashboard' }, icon: 'shield', label: t('nav_admin') })
  }
  return items
})

const bottomItems = computed(() => navItems.value.filter((i) => ['dashboard', 'diary', 'scan', 'report', 'water'].includes(i.key)))

const activeKey = computed(() => route.name)

const initials = computed(() => (auth.displayName || 'U').trim().charAt(0).toUpperCase())

function isActive(key) {
  if (key === 'scan') return String(activeKey.value).startsWith('scan')
  if (key === 'admin') return String(activeKey.value).startsWith('admin')
  return activeKey.value === key
}

async function handleLogout() {
  await auth.logout()
  router.push({ name: 'login' })
}

async function quickAddWater() {
  if (!auth.user) return
  try {
    await addWaterLog(auth.user.id, 250, 'Reminder hydration')
    showSuccess('+250 ml')
    dismissBanner()
  } catch (err) {
    showError(err.message)
  }
}

onMounted(async () => {
  if (!auth.user) return
  try {
    const reminder = await getReminder(auth.user.id)
    if (reminder) startScheduler(reminder)
  } catch {
    /* reminder config is optional */
  }
})

onUnmounted(() => stopScheduler())
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-logo">N</div>
        <div>
          <div class="brand-title">{{ t('app_name') }}</div>
          <div class="brand-sub">{{ t('tagline') }}</div>
        </div>
      </div>

      <nav class="nav-list">
        <RouterLink
          v-for="item in navItems"
          :key="item.key"
          :to="item.to"
          class="nav-item"
          :class="{ active: isActive(item.key) }"
        >
          <AppIcon :name="item.icon" :size="19" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="sidebar-footer">
        <LangSwitch />
        <div class="sidebar-user">
          <div class="sidebar-avatar">{{ initials }}</div>
          <div class="sidebar-user-meta">
            <div class="strong text-sm">{{ auth.displayName }}</div>
            <div class="text-xs muted">{{ auth.isAdmin ? 'Administrator' : t('nav_profile') }}</div>
          </div>
        </div>
        <button type="button" class="btn btn-danger btn-block btn-sm" @click="handleLogout">
          <AppIcon name="logout" :size="15" />
          {{ t('nav_logout') }}
        </button>
      </div>
    </aside>

    <main class="main-content">
      <RouterView />
    </main>

    <nav class="bottom-nav">
      <div class="bottom-nav-inner">
        <RouterLink
          v-for="item in bottomItems"
          :key="item.key"
          :to="item.to"
          :class="{ active: isActive(item.key) }"
        >
          <AppIcon :name="item.icon" :size="21" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </div>
    </nav>

    <div v-if="reminderBanner" class="water-banner">
      <div class="spread" style="margin-bottom: 6px">
        <strong style="color: var(--accent)">{{ reminderBanner.title }}</strong>
        <button type="button" class="banner-close" @click="dismissBanner">&times;</button>
      </div>
      <p class="text-sm muted" style="margin: 0 0 10px">{{ reminderBanner.body }}</p>
      <div class="inline">
        <button type="button" class="btn btn-primary btn-sm" @click="quickAddWater">+250 ml</button>
        <RouterLink :to="{ name: 'water' }" class="btn btn-secondary btn-sm" @click="dismissBanner">
          {{ t('water_title') }}
        </RouterLink>
      </div>
    </div>

    <ToastHost />
  </div>
</template>

<style scoped>
.sidebar-user {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 4px;
}
.sidebar-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent);
  display: grid;
  place-items: center;
  font-weight: 800;
  flex-shrink: 0;
}
.sidebar-user-meta {
  min-width: 0;
}
.sidebar-user-meta .strong {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.banner-close {
  border: none;
  background: none;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  color: var(--muted);
}
</style>
