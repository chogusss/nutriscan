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
  { key: 'admin-users', to: { name: 'admin-users' }, icon: 'users', label: t('admin_users') },
  { key: 'admin-logs', to: { name: 'admin-logs' }, icon: 'calendar', label: t('admin_logs') },
  { key: 'admin-ai', to: { name: 'admin-ai' }, icon: 'cpu', label: t('admin_ai') },
])

const activeKey = computed(() => route.name)

async function handleLogout() {
  await auth.logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-logo" style="background: var(--accent)">A</div>
        <div>
          <div class="brand-title">{{ t('admin_title') }}</div>
          <div class="brand-sub">NutriScan AI</div>
        </div>
      </div>

      <nav class="nav-list">
        <RouterLink
          v-for="item in navItems"
          :key="item.key"
          :to="item.to"
          class="nav-item"
          :class="{ active: activeKey === item.key }"
        >
          <AppIcon :name="item.icon" :size="19" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="sidebar-footer">
        <LangSwitch />
        <RouterLink :to="{ name: 'dashboard' }" class="btn btn-soft btn-block btn-sm">
          <AppIcon name="back" :size="15" />
          User App
        </RouterLink>
        <button type="button" class="btn btn-danger btn-block btn-sm" @click="handleLogout">
          <AppIcon name="logout" :size="15" />
          {{ t('nav_logout') }}
        </button>
      </div>
    </aside>

    <main class="main-content">
      <RouterView />
    </main>

    <ToastHost />
  </div>
</template>
