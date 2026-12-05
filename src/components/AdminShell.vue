<script setup>
import { computed } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import AppIcon from '@/components/AppIcon.vue'
import LangSwitch from '@/components/LangSwitch.vue'
import ToastHost from '@/components/ToastHost.vue'

const { t } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const navItems = computed(() => [
  { key: 'admin-dashboard', to: { name: 'admin-dashboard' }, icon: 'activity', label: t('admin_dashboard') },
  { key: 'admin-users',     to: { name: 'admin-users' },     icon: 'users',    label: t('admin_users') },
  { key: 'admin-logs',      to: { name: 'admin-logs' },      icon: 'calendar', label: t('admin_logs') },
  { key: 'admin-ai',        to: { name: 'admin-ai' },        icon: 'cpu',      label: t('admin_ai') },
])

// Mobile bar: 4 items
const mobileItems = computed(() => [
  { key: 'admin-dashboard', to: { name: 'admin-dashboard' }, icon: 'activity', label: 'Overview' },
  { key: 'admin-users',     to: { name: 'admin-users' },     icon: 'users',    label: 'Pengguna' },
  { key: 'admin-logs',      to: { name: 'admin-logs' },      icon: 'calendar', label: 'Logs' },
  { key: 'admin-ai',        to: { name: 'admin-ai' },        icon: 'cpu',      label: 'AI API' },
])

const activeKey = computed(() => route.name)

function isActive(key) {
  return activeKey.value === key
}

const initials = computed(() => (auth.displayName || 'A').trim().charAt(0).toUpperCase())

async function handleLogout() {
  await auth.logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <div class="app-shell">
    <!-- ============================================= ADMIN SIDEBAR (Desktop) -->
    <aside class="sidebar admin-sidebar">
      <RouterLink class="brand" :to="{ name: 'admin-dashboard' }">
        <div class="brand-logo" style="font-size: 1.1rem; font-weight: 800;">A</div>
        <div>
          <div class="brand-title">NutriScan Admin</div>
          <div class="brand-sub">Console</div>
        </div>
      </RouterLink>

      <nav class="nav-list">
        <div class="nav-label">Management</div>
        <RouterLink
          v-for="item in navItems"
          :key="item.key"
          :to="item.to"
          class="nav-item"
          :class="{ active: isActive(item.key) }"
        >
          <AppIcon :name="item.icon" :size="18" />
          <span>{{ item.label }}</span>
        </RouterLink>

        <div class="nav-label" style="margin-top: 8px;">Navigation</div>
        <RouterLink :to="{ name: 'dashboard' }" class="nav-item" style="color: rgba(255,255,255,0.5)">
          <AppIcon name="home" :size="18" />
          <span>{{ t('admin_open_user_app') }}</span>
        </RouterLink>
      </nav>

      <div class="sidebar-footer">
        <LangSwitch />
        <div class="sidebar-user">
          <div class="sidebar-avatar">{{ initials }}</div>
          <div class="sidebar-user-meta">
            <div class="strong text-sm">{{ auth.displayName }}</div>
            <div class="text-xs" style="color: rgba(255,255,255,0.4)">Administrator</div>
          </div>
        </div>
        <button type="button" class="btn btn-danger btn-block btn-sm" @click="handleLogout">
          <AppIcon name="logout" :size="15" />
          {{ t('nav_logout') }}
        </button>
      </div>
    </aside>

    <!-- ============================================= MAIN CONTENT -->
    <main class="main-content">
      <!-- Admin topbar (mobile only) -->
      <header class="admin-topbar hide-desktop">
        <div class="admin-topbar-brand">
          <div class="brand-logo" style="width:34px;height:34px;border-radius:10px;background:var(--navy-gradient);color:white;display:grid;place-items:center;font-weight:800;">A</div>
          <span style="font-weight: 800; color: var(--text); font-size: 0.95rem;">Admin Console</span>
        </div>
        <div class="inline" style="gap: 8px;">
          <RouterLink :to="{ name: 'dashboard' }" class="btn btn-pale btn-sm">
            <AppIcon name="home" :size="14" /> User App
          </RouterLink>
          <button type="button" class="btn btn-danger btn-sm" @click="handleLogout">
            <AppIcon name="logout" :size="14" />
          </button>
        </div>
      </header>

      <RouterView />
    </main>

    <!-- ============================================= ADMIN MOBILE BAR -->
    <nav class="bottom-nav hide-desktop" aria-label="Admin navigation">
      <div class="bottom-nav-inner">
        <RouterLink
          v-for="item in mobileItems"
          :key="item.key"
          :to="item.to"
          :class="{ active: isActive(item.key) }"
          :aria-label="item.label"
        >
          <AppIcon :name="item.icon" :size="20" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </div>
    </nav>

    <ToastHost />
  </div>
</template>

<style scoped>
.admin-sidebar {
  background: linear-gradient(180deg, #081F3A 0%, #0D2F57 100%) !important;
}

.admin-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  padding: 0 16px;
  height: 56px;
  position: sticky;
  top: 0;
  z-index: 400;
  flex-shrink: 0;
}

.admin-topbar-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}
</style>
