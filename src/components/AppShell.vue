<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { addWaterLog, getReminder, publicUrl } from '@/services/data'
import { dismissBanner, reminderBanner, startScheduler, stopScheduler } from '@/lib/water-reminder'
import { showError, showSuccess } from '@/lib/toast'
import { formatDateLong } from '@/lib/datetime'
import AppIcon from '@/components/AppIcon.vue'
import LangSwitch from '@/components/LangSwitch.vue'
import ToastHost from '@/components/ToastHost.vue'

const { t, lang } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const menuOpen = ref(false)
const notifOpen = ref(false)
const reminder = ref(null)

// Sidebar nav (desktop ≥ 1024px)
const navItems = computed(() => {
  const items = [
    { key: 'dashboard', to: { name: 'dashboard' }, icon: 'home', label: t('nav_dashboard') },
    { key: 'diary', to: { name: 'diary' }, icon: 'calendar', label: t('nav_history') },
    { key: 'scan', to: { name: 'scan' }, icon: 'scan', label: t('nav_scan'), cta: true },
    { key: 'report', to: { name: 'report' }, icon: 'chart', label: t('nav_statistics') },
    { key: 'water', to: { name: 'water' }, icon: 'droplet', label: t('nav_water') },
    { key: 'profile', to: { name: 'profile' }, icon: 'user', label: t('nav_profile') },
  ]
  if (auth.isAdmin) {
    items.push({ key: 'admin', to: { name: 'admin-dashboard' }, icon: 'shield', label: t('nav_admin') })
  }
  return items
})

// Bottom nav (mobile/tablet < 1024px): 5 items, Scan as center FAB
const bottomItems = computed(() => [
  { key: 'dashboard', to: { name: 'dashboard' }, icon: 'home', label: t('nav_home') },
  { key: 'diary',     to: { name: 'diary' },     icon: 'calendar', label: t('nav_history') },
  { key: 'scan',      to: { name: 'scan' },       icon: 'scan',     label: t('nav_scan_ai'), fab: true },
  { key: 'water',     to: { name: 'water' },      icon: 'droplet',  label: t('nav_water') },
  { key: 'profile',   to: { name: 'profile' },    icon: 'user',     label: t('nav_profile') },
])

const activeKey = computed(() => route.name)

function isActive(key) {
  if (key === 'scan') return String(activeKey.value).startsWith('scan')
  if (key === 'admin') return String(activeKey.value).startsWith('admin')
  return activeKey.value === key
}

const initials = computed(() => (auth.displayName || 'U').trim().charAt(0).toUpperCase())

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (lang.value === 'en') {
    if (hour < 12) return t('greeting_morning')
    if (hour < 17) return t('greeting_afternoon')
    return t('greeting_evening')
  }
  if (hour < 11) return t('greeting_morning')
  if (hour < 15) return t('greeting_afternoon')
  if (hour < 19) return t('greeting_evening')
  return t('greeting_night')
})

const todayLabel = computed(() => formatDateLong(new Date(), lang.value))
const avatarUrl = computed(() => (auth.profile?.avatar_path ? publicUrl(auth.profile.avatar_path) : ''))
const hasNotif = computed(() => !!reminder.value?.is_enabled)

// Gear icon target: user → /profile#app-preferences, admin → /admin/ai
const gearRoute = computed(() =>
  auth.isAdmin
    ? { name: 'admin-ai' }
    : { name: 'profile' }
)

function closeAll() {
  menuOpen.value = false
  notifOpen.value = false
}

function onDocumentClick() { closeAll() }

async function handleLogout() {
  closeAll()
  await auth.logout()
  router.push({ name: 'login' })
}

async function quickAddWater() {
  if (!auth.user) return
  try {
    await addWaterLog(auth.user.id, 250, 'Reminder hydration')
    showSuccess('+250 ml')
    dismissBanner()
    notifOpen.value = false
  } catch (err) {
    showError(err.message)
  }
}

onMounted(async () => {
  document.addEventListener('click', onDocumentClick)
  if (!auth.user) return
  try {
    reminder.value = await getReminder(auth.user.id)
    if (reminder.value) startScheduler(reminder.value)
  } catch { /* reminder config optional */ }
})

onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick)
  stopScheduler()
})
</script>

<template>
  <div class="app-shell">
    <!-- ================================================= SIDEBAR (Desktop ≥ 1024px) -->
    <aside class="sidebar">
      <RouterLink class="brand" :to="{ name: 'dashboard' }">
        <div class="brand-logo">N</div>
        <div>
          <div class="brand-title">NutriScan AI</div>
          <div class="brand-sub">{{ t('tagline') }}</div>
        </div>
      </RouterLink>

      <nav class="nav-list">
        <RouterLink
          v-for="item in navItems"
          :key="item.key"
          :to="item.to"
          class="nav-item"
          :class="{ active: isActive(item.key), 'nav-item-scan-cta': item.cta }"
        >
          <AppIcon :name="item.icon" :size="18" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="sidebar-footer">
        <LangSwitch />
        <!-- Dark mode toggle -->
        <button type="button" class="sidebar-theme-btn" @click="$emit('toggleTheme')">
          <AppIcon name="moon" :size="15" />
          <span>Dark Mode</span>
        </button>
        <div class="sidebar-user">
          <div class="sidebar-avatar">
            <img v-if="avatarUrl" :src="avatarUrl" alt="avatar" />
            <template v-else>{{ initials }}</template>
          </div>
          <div class="sidebar-user-meta">
            <div class="strong text-sm">{{ auth.displayName }}</div>
            <div class="text-xs muted">{{ auth.isAdmin ? 'Admin' : t('nav_profile') }}</div>
          </div>
        </div>
        <button type="button" class="btn btn-danger btn-block btn-sm" @click="handleLogout">
          <AppIcon name="logout" :size="15" />
          {{ t('nav_logout') }}
        </button>
      </div>
    </aside>

    <!-- ================================================= MAIN CONTENT -->
    <main class="main-content">
      <!-- Topbar -->
      <header class="topbar">
        <div class="topbar-greeting">
          <div class="hello">{{ greeting }}</div>
          <h1>{{ auth.displayName }}</h1>
        </div>

        <div class="topbar-search">
          <div class="search-pill">
            <AppIcon name="search" :size="16" />
            <input type="search" :placeholder="t('search_meal') || 'Cari makanan...'" readonly />
          </div>
        </div>

        <div class="topbar-right">
          <!-- Notification bell -->
          <div class="notif-wrap" @click.stop>
            <button
              type="button"
              class="icon-bubble bell-btn"
              :aria-label="t('settings_notifications')"
              @click="notifOpen = !notifOpen; menuOpen = false"
            >
              <AppIcon name="bell" :size="18" />
              <span v-if="hasNotif" class="dot" />
            </button>
            <div v-if="notifOpen" class="popover">
              <div class="popover-title">{{ t('settings_notifications') }}</div>
              <template v-if="hasNotif">
                <p class="note" style="margin: 0 0 10px; padding: 0 10px;">{{ t('water_reminder_title') }}</p>
                <div style="padding: 0 4px;">
                  <button type="button" class="btn btn-primary btn-sm btn-block" @click="quickAddWater">
                    <AppIcon name="droplet" :size="14" /> +250 ml
                  </button>
                </div>
              </template>
              <p v-else class="note" style="margin: 0; padding: 4px 10px 8px;">{{ t('no_result') }}</p>
            </div>
          </div>

          <!-- Gear: user → profile#app-preferences, admin → /admin/ai -->
          <RouterLink
            :to="gearRoute"
            class="icon-bubble"
            :aria-label="t('nav_settings')"
          >
            <AppIcon name="settings" :size="18" />
          </RouterLink>

          <!-- Avatar + dropdown -->
          <div class="menu-wrap" @click.stop>
            <button type="button" class="topbar-avatar" @click="menuOpen = !menuOpen; notifOpen = false">
              <span class="avatar">
                <img v-if="avatarUrl" :src="avatarUrl" alt="avatar" />
                <template v-else>{{ initials }}</template>
              </span>
              <span class="topbar-avatar-meta hide-mobile">
                <span class="name">{{ auth.displayName }}</span>
                <span class="role">{{ auth.isAdmin ? 'Administrator' : t('nav_profile') }}</span>
              </span>
              <AppIcon name="chevron-down" :size="15" class="hide-mobile" />
            </button>
            <div v-if="menuOpen" class="popover">
              <RouterLink class="popover-item" :to="{ name: 'profile' }" @click="closeAll">
                <AppIcon name="user" :size="16" /> {{ t('nav_profile') }}
              </RouterLink>
              <RouterLink class="popover-item" :to="{ name: 'report' }" @click="closeAll">
                <AppIcon name="chart" :size="16" /> {{ t('nav_statistics') }}
              </RouterLink>
              <RouterLink class="popover-item" :to="gearRoute" @click="closeAll">
                <AppIcon name="settings" :size="16" /> {{ t('nav_settings') }}
              </RouterLink>
              <template v-if="auth.isAdmin">
                <div class="divider" style="margin: 6px 0" />
                <RouterLink class="popover-item" :to="{ name: 'admin-dashboard' }" @click="closeAll">
                  <AppIcon name="shield" :size="16" /> {{ t('nav_admin') }}
                </RouterLink>
              </template>
              <div class="divider" style="margin: 6px 0" />
              <button type="button" class="popover-item danger" @click="handleLogout">
                <AppIcon name="logout" :size="16" /> {{ t('nav_logout') }}
              </button>
            </div>
          </div>
        </div>
      </header>

      <RouterView />
    </main>

    <!-- ================================================= BOTTOM NAV (Mobile/Tablet < 1024px) -->
    <nav class="bottom-nav" aria-label="Main navigation">
      <div class="bottom-nav-inner">
        <template v-for="item in bottomItems" :key="item.key">
          <!-- Center FAB — Scan AI -->
          <RouterLink
            v-if="item.fab"
            :to="item.to"
            class="nav-fab-slot"
            :class="{ active: isActive(item.key) }"
            :aria-label="item.label"
          >
            <span class="nav-fab">
              <span class="nav-fab-btn">
                <AppIcon :name="item.icon" :size="22" />
              </span>
              <span class="nav-fab-label">{{ item.label }}</span>
            </span>
          </RouterLink>

          <!-- Regular nav item -->
          <RouterLink
            v-else
            :to="item.to"
            :class="{ active: isActive(item.key) }"
            :aria-label="item.label"
          >
            <AppIcon :name="item.icon" :size="20" />
            <span>{{ item.label }}</span>
          </RouterLink>
        </template>
      </div>
    </nav>

    <!-- ================================================= WATER REMINDER BANNER -->
    <div v-if="reminderBanner" class="water-banner">
      <div class="spread" style="margin-bottom: 6px">
        <strong style="color: var(--navy)">{{ reminderBanner.title }}</strong>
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
.sidebar-theme-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 13px;
  border-radius: 14px;
  border: none;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.65);
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s;
  text-align: left;
}

.sidebar-theme-btn:hover {
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.9);
}
</style>
