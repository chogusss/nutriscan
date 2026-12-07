<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { addWaterLog, publicUrl } from '@/services/data'
import { dismissBanner, reminderBanner, refreshScheduler, stopScheduler } from '@/lib/water-reminder'
import { showError, showSuccess } from '@/lib/toast'
import { formatDateLong } from '@/lib/datetime'
import AppIcon from '@/components/AppIcon.vue'
import LangSwitch from '@/components/LangSwitch.vue'
import { themeMode, setTheme } from '@/lib/theme'

const { t, lang } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const menuOpen = ref(false)
const globalSearch = ref('')
const darkMode = computed(() => themeMode.value === 'dark' || (themeMode.value === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches))

function toggleTheme() {
  setTheme(darkMode.value ? 'light' : 'dark')
}

function searchFood() {
  const query = globalSearch.value.trim()
  if (query) router.push({ name: 'diary', query: { q: query } })
}
const notifOpen = ref(false)
const waterSaving = ref(false)
const reminderDestination = computed(() => ({ name: reminderBanner.value?.kind === 'water' ? 'water' : reminderBanner.value?.kind === 'diary' ? 'diary' : 'meal-planner' }))
const reminderActionLabel = computed(() => reminderBanner.value?.kind === 'water' ? tr('Buka hidrasi','Open hydration') : reminderBanner.value?.kind === 'diary' ? tr('Buka Food Diary','Open food diary') : tr('Buka rencana makan','Open meal planner'))

// Sidebar nav (desktop ≥ 1024px)
const tr = (id, en) => lang.value === 'en' ? en : id
const moreOpen = ref(false)
const moreActive = computed(() => !['dashboard','diary','scan','scan-result','water'].includes(route.name))

const navItems = computed(() => {
  const items = [
    { key: 'dashboard', to: { name: 'dashboard' }, icon: 'home', label: t('nav_dashboard') },
    { key: 'diary', to: { name: 'diary' }, icon: 'calendar', label: t('nav_history') },
    { key: 'scan', to: { name: 'scan' }, icon: 'scan', label: t('nav_scan'), cta: true },
    { key: 'report', to: { name: 'report' }, icon: 'chart', label: t('nav_statistics') },
    { key: 'water', to: { name: 'water' }, icon: 'droplet', label: t('nav_water') },
    { key: 'nutrition-goals', to: { name: 'nutrition-goals' }, icon: 'target', label: t('nutrition_goals') },
    { key: 'nutrition-assistant', to: { name: 'nutrition-assistant' }, icon: 'sparkles', label: tr('Asisten nutrisi AI','AI Nutrition Assistant') },
    { key: 'food-library', to: { name: 'food-library' }, icon: 'bowl', label: tr('Pustaka makanan','Food library') },
    { key: 'meal-planner', to: { name: 'meal-planner' }, icon: 'calendar', label: tr('Rencana makan','Meal planner') },
    { key: 'health-calculator', to: { name: 'health-calculator' }, icon: 'activity', label: tr('Kalkulator kesehatan','Health calculator') },
    { key: 'body-progress', to: { name: 'body-progress' }, icon: 'chart', label: tr('Perkembangan tubuh','Body progress') },
    { key: 'habits', to: { name: 'habits' }, icon: 'heart', label: tr('Kebiasaan sehat','Healthy habits') },
    { key: 'onboarding', to: { name: 'onboarding' }, icon: 'target', label: tr('Personalisasi','Personalization') },
    { key: 'profile', to: { name: 'profile' }, icon: 'user', label: t('nav_profile') },
    { key: 'privacy-center', to: { name: 'privacy-center' }, icon: 'shield', label: tr('Pusat privasi','Privacy center') },
    { key: 'settings', to: { name: 'settings' }, icon: 'settings', label: t('nav_settings') },
  ]
  if (auth.isAdmin) {
    items.push({ key: 'admin', to: { name: 'admin-dashboard' }, icon: 'shield', label: t('nav_admin') })
  }
  return items
})

const navGroups = computed(() => [
  { title: tr('Ringkasan','Overview'), keys: ['dashboard','scan'] },
  { title: tr('Nutrisi','Nutrition'), keys: ['nutrition-assistant','diary','food-library','meal-planner','nutrition-goals','report'] },
  { title: tr('Kesehatan','Wellness'), keys: ['health-calculator','water','body-progress','habits'] },
  { title: tr('Akun','Account'), keys: ['onboarding','profile','privacy-center','settings','admin'] },
].map(group => ({ title: group.title, items: group.keys.map(key => navItems.value.find(item => item.key === key)).filter(Boolean) })))

// Bottom nav (mobile/tablet < 1024px): 5 items, Scan as center FAB
const bottomItems = computed(() => [
  { key: 'dashboard', to: { name: 'dashboard' }, icon: 'home', label: t('nav_home') },
  { key: 'diary',     to: { name: 'diary' },     icon: 'calendar', label: t('nav_history') },
  { key: 'scan',      to: { name: 'scan' },       icon: 'scan',     label: t('nav_scan_ai'), fab: true },
  { key: 'water',     to: { name: 'water' },      icon: 'droplet',  label: t('nav_water') },
  { key: 'more', icon: 'grid', label: tr('Lainnya','More'), more: true },
])

const activeKey = computed(() => route.name)
const railItems = computed(() => ['dashboard','diary','scan','report','water','meal-planner','nutrition-assistant'].map(key => navItems.value.find(item => item.key === key)).filter(Boolean))
const railMoreActive = computed(() => !railItems.value.some(item => isActive(item.key)))
const firstName = computed(() => (auth.displayName || '').trim().split(' ')[0])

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
const hasNotif = computed(() => !!reminderBanner.value)

// Gear icon target: user → /profile#app-preferences, admin → /admin/ai
const gearRoute = computed(() =>
  auth.isAdmin
    ? { name: 'admin-ai' }
    : { name: 'settings' }
)

function closeAll() {
  menuOpen.value = false
  notifOpen.value = false
}

function onDocumentClick() { closeAll() }

async function handleLogout() {
  closeAll()
  await auth.logout()
  stopScheduler()
  router.push({ name: 'login' })
}

async function quickAddWater() {
  if (!auth.user || waterSaving.value || reminderBanner.value?.kind !== 'water') return
  waterSaving.value = true
  const activeReminder = reminderBanner.value
  try {
    await addWaterLog(auth.user.id, 250, 'Reminder hydration')
    showSuccess('+250 ml')
    if (reminderBanner.value === activeReminder) dismissBanner()
    notifOpen.value = false
    window.dispatchEvent(new Event('nutriscan:water-updated'))
  } catch (err) {
    showError(err.message)
  } finally {
    waterSaving.value = false
  }
}

function syncReminders() {
  void refreshScheduler(auth.user?.id || null, lang.value)
}
function onVisibilityChange() {
  if (document.visibilityState === 'visible') syncReminders()
}
watch([() => auth.user?.id, lang], syncReminders)
onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('nutriscan:reminders-updated', syncReminders)
  syncReminders()
})
onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  window.removeEventListener('nutriscan:reminders-updated', syncReminders)
  stopScheduler()
})
</script>

<template>
  <div class="app-shell wellness-shell">
    <!-- ================================================= SIDEBAR (Desktop ≥ 1024px) -->
    <aside class="sidebar">
      <RouterLink class="brand rail-brand" :to="{ name: 'dashboard' }" title="NutriScan AI" aria-label="NutriScan AI">
        <span class="rail-wordmark">.Nutri</span><span class="rail-brand-full">NutriScan AI</span>
      </RouterLink>
      <nav class="nav-list rail-navigation" :aria-label="tr('Navigasi utama','Main navigation')">
        <RouterLink v-for="item in railItems" :key="item.key" :to="item.to" class="nav-item rail-item" :class="{active:isActive(item.key)}" :title="item.label" :aria-label="item.label" :aria-current="isActive(item.key)?'page':undefined">
          <AppIcon :name="item.icon" :size="23" /><span class="rail-label">{{item.label}}</span>
        </RouterLink>
        <button type="button" class="nav-item rail-item" :class="{active:railMoreActive||moreOpen}" :title="tr('Semua fitur','All features')" :aria-label="tr('Semua fitur','All features')" :aria-expanded="moreOpen" @click="moreOpen=!moreOpen"><AppIcon name="grid" :size="23" /><span class="rail-label">{{tr('Semua fitur','All features')}}</span></button>
      </nav>
      <div class="sidebar-footer rail-footer">
        <button type="button" class="nav-item rail-item" :title="darkMode?tr('Mode terang','Light mode'):t('dark_mode')" :aria-label="darkMode?tr('Mode terang','Light mode'):t('dark_mode')" :aria-pressed="darkMode" @click="toggleTheme"><AppIcon name="moon" :size="21" /><span class="rail-label">{{darkMode?tr('Mode terang','Light mode'):t('dark_mode')}}</span></button>
        <RouterLink class="nav-item rail-item" :to="{name:'profile'}" :title="t('nav_profile')" :aria-label="t('nav_profile')"><span class="rail-avatar"><img v-if="avatarUrl" :src="avatarUrl" alt="" /><template v-else>{{initials}}</template></span><span class="rail-label">{{t('nav_profile')}}</span></RouterLink>
        <button type="button" class="nav-item rail-item" :title="t('nav_logout')" :aria-label="t('nav_logout')" @click="handleLogout"><AppIcon name="logout" :size="22" /><span class="rail-label">{{t('nav_logout')}}</span></button>
      </div>
    </aside>

    <!-- ================================================= MAIN CONTENT -->
    <main class="main-content">
      <!-- Topbar -->
      <header class="topbar">
        <div class="topbar-greeting">
          <h1>{{ greeting }}, {{ firstName }}</h1>
          <div class="hello">{{route.name==='dashboard'?tr('Mari mulai hidup lebih sehat.','Let’s build healthier habits.'):todayLabel}}</div>
        </div>

        <div class="topbar-search">
          <form class="search-pill" @submit.prevent="searchFood">
            <AppIcon name="search" :size="16" />
            <input v-model="globalSearch" type="search" :aria-label="t('search_meal')" :placeholder="t('search_meal')" />
            <button class="global-search-submit" type="submit" :aria-label="t('filter')"><AppIcon name="forward" :size="15" /></button>
          </form>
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
                <div class="stack-sm" style="padding:8px 10px">
                  <strong class="text-sm">{{reminderBanner.title}}</strong>
                  <p class="note">{{reminderBanner.body}}</p>
                  <button v-if="reminderBanner.kind==='water'" type="button" class="btn btn-primary btn-sm btn-block" :disabled="waterSaving" @click="quickAddWater"><AppIcon name="droplet" :size="14" /> +250 ml</button>
                  <RouterLink :to="reminderDestination" class="btn btn-secondary btn-sm btn-block" @click="dismissBanner();closeAll()">{{reminderActionLabel}}</RouterLink>
                </div>
              </template>
              <p v-else class="note" style="margin:0;padding:8px 10px">{{tr('Tidak ada pengingat baru.','No new reminders.')}}</p>
              <RouterLink class="popover-item" :to="{name:'settings'}" @click="closeAll"><AppIcon name="settings" :size="16" />{{tr('Pengaturan notifikasi','Notification settings')}}</RouterLink>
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
              <button type="button" class="popover-item" @click="closeAll();moreOpen=true"><AppIcon name="grid" :size="16" />{{tr('Semua fitur','All features')}}</button>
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
                <AppIcon name="camera" :size="26" />
                <span class="nav-fab-label">{{ item.label }}</span>
              </span>
            </span>
          </RouterLink>

          <!-- Regular nav item -->
          <RouterLink
            v-else-if="!item.more"
            :to="item.to"
            :class="{ active: isActive(item.key) }"
            :aria-label="item.label"
          >
            <span class="mobile-nav-icon"><AppIcon :name="item.icon" :size="24" /></span>
            <span>{{ item.label }}</span>
          </RouterLink>
          <button v-else type="button" class="bottom-more-button" :class="{ active: moreActive || moreOpen }" :aria-expanded="moreOpen" :aria-label="item.label" @click="moreOpen = !moreOpen">
            <AppIcon :name="item.icon" :size="20" /><span>{{ item.label }}</span>
          </button>
        </template>
      </div>
    </nav>

    <Teleport to="body">
      <div v-if="moreOpen" class="modal-overlay more-overlay" @click.self="moreOpen=false" @keydown.esc="moreOpen=false">
        <section class="modal-box more-menu" role="dialog" aria-modal="true" aria-labelledby="more-title">
          <div class="modal-header"><h2 id="more-title">{{tr('Semua fitur','All features')}}</h2><button type="button" class="icon-bubble" :aria-label="t('cancel')" @click="moreOpen=false"><AppIcon name="x" :size="20" /></button></div>
          <div class="more-preferences"><span class="note">{{tr('Bahasa aplikasi','App language')}}</span><LangSwitch /></div>
          <div v-for="group in navGroups" :key="group.title" class="more-group"><h3>{{group.title}}</h3><div class="more-grid"><RouterLink v-for="item in group.items" :key="item.key" :to="item.to" class="more-link" :class="{selected:isActive(item.key)}" @click="moreOpen=false"><span class="more-icon"><AppIcon :name="item.icon" :size="21" /></span><span>{{item.label}}</span></RouterLink></div></div>
        </section>
      </div>
    </Teleport>

    <!-- ================================================= WATER REMINDER BANNER -->
    <div v-if="reminderBanner" class="water-banner" role="status">
      <div class="spread" style="margin-bottom:6px">
        <strong style="color:var(--navy)">{{reminderBanner.title}}</strong>
        <button type="button" class="banner-close" :aria-label="tr('Tutup pengingat','Dismiss reminder')" @click="dismissBanner">&times;</button>
      </div>
      <p class="text-sm muted" style="margin:0 0 10px">{{reminderBanner.body}}</p>
      <div class="inline">
        <button v-if="reminderBanner.kind==='water'" type="button" class="btn btn-primary btn-sm" :disabled="waterSaving" @click="quickAddWater">+250 ml</button>
        <RouterLink :to="reminderDestination" class="btn btn-secondary btn-sm" @click="dismissBanner">{{reminderActionLabel}}</RouterLink>
      </div>
    </div>


  </div>
</template>

<style scoped>
.grouped-navigation{gap:12px;padding-bottom:16px}.nav-group{display:flex;flex-direction:column;gap:2px}.nav-group .nav-label{padding:5px 12px;font-size:.65rem}.nav-group .nav-item{font-size:.8rem;padding:8px 12px;min-height:38px}.sidebar-footer{margin-top:auto}.bottom-more-button{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:8px 4px;min-height:44px;border:0;background:transparent;border-radius:10px;color:var(--bnav-inactive);font-family:inherit;font-size:.68rem;font-weight:700;cursor:pointer}.bottom-more-button.active{background:var(--pale);color:var(--bnav-primary)}.more-menu{display:flex;flex-direction:column;gap:18px;max-height:85dvh}.more-menu .modal-header{margin-bottom:0}.more-group h3{font-size:.75rem;color:var(--muted);margin-bottom:10px;font-weight:600}.more-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.more-link{display:flex;align-items:center;gap:10px;padding:10px;border:1px solid var(--border);border-radius:12px;color:var(--text);font-size:.78rem;font-weight:600;text-decoration:none}.more-link:hover,.more-link.selected{background:var(--pale-2);color:var(--navy);border-color:var(--accent);text-decoration:none}.more-icon{display:grid;place-items:center;background:var(--pale);color:var(--navy);width:36px;height:36px;border-radius:10px;flex-shrink:0}@media(min-width:1024px){.more-overlay{display:none}}
.global-search-submit { display:grid; place-items:center; border:0; background:none; padding:4px; color:var(--navy); cursor:pointer; }
.global-search-submit:hover { background:var(--pale); border-radius:6px; }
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
/* Compact icon rail inspired by the wellness reference. */
@media(min-width:1024px){
.wellness-shell{--sidebar-w:88px;--topbar-h:108px;gap:0;background:var(--bg)}
.wellness-shell .sidebar{position:sticky;top:12px;height:calc(100dvh - 24px);width:88px;margin:12px 0 12px 12px;padding:19px 10px 12px;border:3px solid transparent;border-left:0;border-radius:0 24px 24px 0;background:linear-gradient(#252C34,#252C34) padding-box,linear-gradient(170deg,#A8D9D2,#D8EFA7) border-box;box-shadow:none;overflow-y:auto;overflow-x:hidden}
.wellness-shell .rail-brand{display:flex;justify-content:center;align-items:center;min-height:44px;padding:0;margin:0 0 22px;color:#FFFFFF;text-decoration:none}
.rail-wordmark{font-size:1.02rem;font-weight:700;letter-spacing:-.05em;color:#FFFFFF;white-space:nowrap}
.wellness-shell .rail-navigation{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:clamp(5px,1.4vh,16px);width:100%;padding:0;flex:1;min-height:0;overflow:visible}
.wellness-shell .rail-item{display:grid;place-items:center;flex:0 0 auto;width:50px;height:48px;min-height:48px;padding:0;margin:0;border:0;border-radius:16px;background:transparent;color:#EDF3EF;cursor:pointer;text-decoration:none;font:inherit;transition:background .15s ease,color .15s ease}
.wellness-shell .rail-item svg{width:23px;height:23px}
.wellness-shell .rail-item:hover{background:#39434D;color:#FFFFFF;transform:none}
.wellness-shell .rail-item.active{background:linear-gradient(135deg,#A8D9D2,#D8EFA7 72%,#F4DF8C);color:#252C34;box-shadow:none;border-radius:17px}
.wellness-shell .rail-item.active::before{display:none}
.wellness-shell .rail-item:focus-visible{outline:2px solid #D8EFA7;outline-offset:2px}
.wellness-shell .rail-footer{display:flex;align-items:center;flex-direction:column;gap:4px;border-top:1px solid #FFFFFF20;padding-top:10px;margin-top:auto}
.rail-avatar{width:32px;height:32px;display:grid;place-items:center;border-radius:50%;background:#B9DFC9;color:#252C34;font-size:.82rem;font-weight:700;overflow:hidden}
.rail-avatar img{width:100%;height:100%;object-fit:cover}
.wellness-shell .topbar{background:var(--bg);border:0;box-shadow:none;padding:22px 30px;height:auto;min-height:108px;gap:20px}
.wellness-shell .topbar-greeting{flex:1;min-width:0}
.wellness-shell .topbar-greeting h1{font-size:clamp(1.35rem,2.3vw,2rem);font-weight:600;letter-spacing:-.045em;overflow-wrap:anywhere}
.wellness-shell .topbar-greeting .hello{margin-top:7px;font-size:.83rem;font-weight:400;color:var(--muted)}
.wellness-shell .topbar-search{flex:1;max-width:440px;margin:0}
.wellness-shell .search-pill{border:1px solid var(--border);background:var(--surface);border-radius:999px;min-height:48px;padding:0 16px}
.wellness-shell .topbar-right{gap:10px}
.wellness-shell .topbar-avatar-meta{display:none}
.wellness-shell .icon-bubble{width:48px;height:48px;border-radius:16px}
.wellness-shell .topbar-avatar{padding:4px;border-radius:16px}
.wellness-shell :deep(.page){padding-inline:30px;max-width:1700px}
.more-overlay{display:flex}
.more-menu{width:min(760px,calc(100vw - 40px));max-width:760px}
.more-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@media(min-width:1024px) and (max-height:800px){.wellness-shell .rail-navigation{gap:4px;min-height:max-content}.wellness-shell .rail-item{height:44px;min-height:44px;width:46px}.wellness-shell .rail-brand{margin-bottom:10px}.wellness-shell .rail-footer{margin-top:12px}}
.more-preferences{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;background:var(--surface-2);border-radius:12px}
@media(max-width:1023px){.wellness-shell .topbar-greeting .hello{font-size:.7rem;margin-top:3px}.wellness-shell .topbar-greeting h1{font-size:1rem}.wellness-shell .topbar-greeting{min-width:0}}
/* Expand the desktop navigation rail on hover and keyboard focus. */
.rail-label,.rail-brand-full{display:none}
@media(min-width:1024px){
.wellness-shell{padding-left:100px;position:relative}
.wellness-shell .sidebar{position:fixed;left:12px;top:12px;margin:0;width:88px;z-index:650;transition:width .24s cubic-bezier(.2,.7,.2,1),box-shadow .24s ease;overscroll-behavior:contain}
.wellness-shell .sidebar:hover,.wellness-shell .sidebar:focus-within{width:256px;box-shadow:16px 12px 32px #252C3429}
.wellness-shell .rail-navigation,.wellness-shell .rail-footer{align-items:flex-start}
.wellness-shell .rail-item{display:flex;justify-content:flex-start;align-items:center;gap:14px;width:100%;padding:0 12px;overflow:hidden;white-space:nowrap;text-align:left}
.wellness-shell .rail-item svg,.wellness-shell .rail-avatar{flex-shrink:0}
.wellness-shell .rail-item .rail-label{display:block;flex:0 1 auto;font-size:.83rem;font-weight:600;max-width:0;opacity:0;overflow:hidden;transition:opacity .15s ease,max-width .24s ease}
.wellness-shell .sidebar:hover .rail-label,.wellness-shell .sidebar:focus-within .rail-label{max-width:175px;opacity:1}
.wellness-shell .rail-brand{justify-content:flex-start;padding-left:7px;overflow:hidden;white-space:nowrap}
.wellness-shell .rail-brand-full{display:none;font-weight:700;font-size:1.06rem;color:#FFFFFF}
.wellness-shell .sidebar:hover .rail-wordmark,.wellness-shell .sidebar:focus-within .rail-wordmark{display:none}
.wellness-shell .sidebar:hover .rail-brand-full,.wellness-shell .sidebar:focus-within .rail-brand-full{display:block}
.wellness-shell .main-content{width:100%;min-width:0}
}
@media(prefers-reduced-motion:reduce){.wellness-shell .sidebar,.wellness-shell .rail-label{transition:none!important}}
/* Floating mobile navigation inspired by the soft wellness reference. */
@media(max-width:1023px){
.wellness-shell .bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:500;display:flex;justify-content:center;width:100%;padding:0 14px calc(12px + env(safe-area-inset-bottom,0px));background:transparent;border:0;box-shadow:none;pointer-events:none}
.wellness-shell .bottom-nav-inner{position:relative;isolation:isolate;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));align-items:center;gap:0;width:100%;max-width:560px;height:78px;min-height:78px;padding:8px 6px;border:0;border-radius:36px;background:transparent;box-shadow:none;overflow:visible;pointer-events:auto;filter:drop-shadow(0 9px 12px #344F3826)}
.wellness-shell .bottom-nav-inner::before{content:'';position:absolute;inset:0;z-index:-1;background:#FFFCF6;border-radius:36px;mask-image:radial-gradient(circle 42px at 50% 0,transparent 98%,#000 100%);-webkit-mask-image:radial-gradient(circle 42px at 50% 0,transparent 98%,#000 100%);pointer-events:none}
.wellness-shell .bottom-nav-inner>a:not(.nav-fab-slot){display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:100%;min-width:0;min-height:58px;padding:0 2px;margin:0;background:transparent;border:0;border-radius:16px;color:#727D74;text-decoration:none;font-weight:500;font-size:.7rem;line-height:1.2}
.wellness-shell .bottom-nav-inner>a:not(.nav-fab-slot)>span:last-child{font-size:.7rem;text-align:center;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.wellness-shell .bottom-nav-inner .mobile-nav-icon{width:46px;height:35px;display:grid;place-items:center;border-radius:16px;background:transparent;color:inherit;transition:background .18s,color .18s}
.wellness-shell .bottom-nav-inner .mobile-nav-icon svg{width:23px;height:23px;stroke-width:1.9}
.wellness-shell .bottom-nav-inner>a.active:not(.nav-fab-slot){background:transparent;color:#317F59;font-weight:700}
.wellness-shell .bottom-nav-inner>a.active:not(.nav-fab-slot) .mobile-nav-icon{background:#E5EFDF;color:#398963}
.wellness-shell .bottom-nav-inner .nav-fab-slot{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:78px;min-width:0;padding:0;margin:0;background:transparent;overflow:visible;text-decoration:none}
.wellness-shell .bottom-nav-inner .nav-fab{position:relative;display:flex;align-items:center;justify-content:center;transform:translateY(-32px);width:76px;height:76px;margin:0;padding:0;flex-shrink:0}
.wellness-shell .bottom-nav-inner .nav-fab-btn{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:5px;width:76px;height:76px;min-width:76px;min-height:76px;padding:0;margin:0;border:4px solid #D9EFDC;border-radius:50%;background:radial-gradient(circle at 30% 20%,#6DBB8B,#469C75 70%,#37875F);color:#FFFFFF;box-shadow:0 7px 0 #94B39C55,0 9px 18px #335E4226;transition:transform .18s ease}
.wellness-shell .bottom-nav-inner .nav-fab-btn svg{width:25px;height:25px;color:#FFFFFF;flex-shrink:0}
.wellness-shell .bottom-nav-inner .nav-fab-label{position:static;display:block;color:#FFFFFF;font-size:.68rem;font-weight:700;margin:0;padding:0;line-height:1.15;white-space:nowrap;text-align:center;background:none;transform:none}
.wellness-shell .bottom-nav-inner .nav-fab-slot:active .nav-fab-btn{transform:scale(.95)}
.wellness-shell .bottom-nav-inner>a:focus-visible{outline:2px solid #469C75;outline-offset:2px}
.wellness-shell :deep(.page){padding-bottom:calc(132px + env(safe-area-inset-bottom,0px))}
:global([data-theme='dark']) .wellness-shell .bottom-nav-inner::before{background:#252C34}
:global([data-theme='dark']) .wellness-shell .bottom-nav-inner>a:not(.nav-fab-slot){color:#B8C8BD}
:global([data-theme='dark']) .wellness-shell .bottom-nav-inner>a.active:not(.nav-fab-slot){color:#D8EFA7}
:global([data-theme='dark']) .wellness-shell .bottom-nav-inner>a.active:not(.nav-fab-slot) .mobile-nav-icon{background:#394B40;color:#D8EFA7}
}
@media(max-width:360px){.wellness-shell .bottom-nav{padding-inline:8px}.wellness-shell .bottom-nav-inner .nav-fab,.wellness-shell .bottom-nav-inner .nav-fab-btn{width:64px;height:64px;min-width:64px;min-height:64px}.wellness-shell .bottom-nav-inner::before{mask-image:radial-gradient(circle 36px at 50% 0,transparent 98%,#000 100%);-webkit-mask-image:radial-gradient(circle 36px at 50% 0,transparent 98%,#000 100%)}.wellness-shell .bottom-nav-inner .mobile-nav-icon{width:38px}}
/* Responsive charcoal and pastel mobile navigation */
@media(max-width:1023px){
.wellness-shell .bottom-nav{position:fixed;inset:auto 0 0;transform:none;margin:0;display:flex;justify-content:center;width:100%;max-width:100%;padding:0 max(8px,env(safe-area-inset-right,0px)) calc(10px + env(safe-area-inset-bottom,0px)) max(8px,env(safe-area-inset-left,0px));box-sizing:border-box;background:transparent;overflow:visible}
.wellness-shell .bottom-nav-inner{--fab-size:clamp(50px,15vw,76px);--nav-height:clamp(64px,18vw,80px);position:relative;isolation:isolate;width:100%;max-width:520px;min-width:0;height:var(--nav-height);min-height:var(--nav-height);display:grid;grid-template-columns:repeat(5,minmax(0,1fr));align-items:center;gap:0;padding:5px 4px;border-radius:calc(var(--nav-height)/2);background:#252C34;border:1px solid #39434D;box-shadow:0 8px 24px #252C3430;filter:none;overflow:visible;box-sizing:border-box}
.wellness-shell .bottom-nav-inner::before{display:none;content:none;mask-image:none;-webkit-mask-image:none}
.wellness-shell .bottom-nav-inner>a:not(.nav-fab-slot){width:100%;min-width:0;min-height:48px;padding:2px 1px;gap:3px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:transparent;color:#D2DCD5;border:0;box-sizing:border-box}
.wellness-shell .bottom-nav-inner>a:not(.nav-fab-slot)>span:last-child{display:block;width:100%;max-width:100%;white-space:nowrap;text-align:center;text-overflow:ellipsis;overflow:hidden;font-size:clamp(9px,2.6vw,12px);line-height:1.25;font-weight:500;color:inherit}
.wellness-shell .bottom-nav-inner .mobile-nav-icon{width:clamp(30px,10vw,46px);max-width:100%;height:clamp(29px,9vw,38px);border-radius:13px;display:grid;place-items:center;color:inherit;background:transparent}
.wellness-shell .bottom-nav-inner .mobile-nav-icon svg{width:clamp(19px,5.7vw,24px);height:clamp(19px,5.7vw,24px);flex-shrink:0}
.wellness-shell .bottom-nav-inner>a.active:not(.nav-fab-slot){background:transparent;color:#D8EFA7;font-weight:700}
.wellness-shell .bottom-nav-inner>a.active:not(.nav-fab-slot) .mobile-nav-icon{background:linear-gradient(135deg,#B9DFC9,#D8EFA7);color:#252C34}
.wellness-shell .bottom-nav-inner>a.active:not(.nav-fab-slot)::before{display:none;content:none}
.wellness-shell .bottom-nav-inner .nav-fab-slot{display:flex;align-items:center;justify-content:center;position:relative;width:100%;min-width:0;height:100%;min-height:0;padding:0;margin:0;overflow:visible;background:transparent}
.wellness-shell .bottom-nav-inner .nav-fab{display:flex;align-items:center;justify-content:center;width:var(--fab-size);height:var(--fab-size);min-width:0;min-height:0;max-width:none;flex-shrink:0;transform:translateY(-13px);margin:0;padding:0;position:relative}
.wellness-shell .bottom-nav-inner .nav-fab-btn{position:relative;inset:auto;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:3px;width:100%;height:100%;min-width:0;min-height:0;max-width:none;padding:3px;margin:0;box-sizing:border-box;border:3px solid #B9DFC9;border-radius:50%;background:linear-gradient(145deg,#B9DFC9,#D8EFA7 75%,#E8F1BE);color:#252C34;box-shadow:0 0 0 3px #252C34,0 6px 14px #252C3426}
.wellness-shell .bottom-nav-inner .nav-fab-btn svg{width:clamp(20px,6vw,27px);height:clamp(20px,6vw,27px);color:#252C34;flex-shrink:0}
.wellness-shell .bottom-nav-inner .nav-fab-label{position:static;display:block;max-width:100%;font-size:clamp(9px,2.5vw,11px);line-height:1.1;color:#252C34;font-weight:700;white-space:nowrap;margin:0;padding:0;background:none;text-shadow:none;transform:none}
.wellness-shell :deep(.page){padding-bottom:calc(112px + env(safe-area-inset-bottom,0px))}
:global([data-theme='dark']) .wellness-shell .bottom-nav-inner{background:#303841;border-color:#46515A}
:global([data-theme='dark']) .wellness-shell .bottom-nav-inner>a:not(.nav-fab-slot){color:#D2DCD5}
:global([data-theme='dark']) .wellness-shell .bottom-nav-inner>a.active:not(.nav-fab-slot){color:#D8EFA7}
:global([data-theme='dark']) .wellness-shell .bottom-nav-inner>a.active:not(.nav-fab-slot) .mobile-nav-icon{background:#D8EFA7;color:#252C34}
:global([data-theme='dark']) .wellness-shell .bottom-nav-inner .nav-fab-btn{box-shadow:0 0 0 3px #303841,0 6px 14px #0003}
}
@media(max-width:360px){.wellness-shell .bottom-nav-inner{--fab-size:50px;--nav-height:64px;padding-inline:2px}.wellness-shell .bottom-nav-inner .nav-fab{transform:translateY(-9px)}.wellness-shell .bottom-nav-inner .mobile-nav-icon{width:32px}.wellness-shell .bottom-nav-inner>a:not(.nav-fab-slot)>span:last-child{font-size:9px}}
@media(prefers-reduced-motion:reduce){.wellness-shell .bottom-nav-inner *{transition:none!important}}
@media(max-width:1023px){
.wellness-shell .bottom-nav-inner>.bottom-more-button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;width:100%;min-width:0;min-height:48px;padding:2px 1px;margin:0;border:0;background:transparent;color:#D2DCD5;border-radius:16px;box-sizing:border-box;cursor:pointer;font-family:inherit}
.wellness-shell .bottom-nav-inner>.bottom-more-button svg{width:clamp(19px,5.7vw,24px);height:clamp(19px,5.7vw,24px);box-sizing:content-box;padding:5px 7px;border-radius:13px;stroke-width:1.9;flex-shrink:0}
.wellness-shell .bottom-nav-inner>.bottom-more-button span{display:block;width:100%;font-size:clamp(9px,2.6vw,12px);font-weight:500;line-height:1.25;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:inherit}
.wellness-shell .bottom-nav-inner>.bottom-more-button.active{background:transparent;color:#D8EFA7}
.wellness-shell .bottom-nav-inner>.bottom-more-button.active svg{background:linear-gradient(135deg,#B9DFC9,#D8EFA7);color:#252C34}
.wellness-shell .bottom-nav-inner>.bottom-more-button:focus-visible{outline:2px solid #D8EFA7;outline-offset:2px}
}
/* Responsive application shell */
@media(max-width:1023px){
.wellness-shell .main-content{margin-left:0;min-width:0;max-width:100%;width:100%}
.wellness-shell .topbar{min-height:68px;padding:12px clamp(12px,3vw,24px);gap:10px}
.wellness-shell .topbar-greeting{flex:1 1 0;min-width:0}
.wellness-shell .topbar-greeting h1{font-size:clamp(1rem,3.7vw,1.35rem);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wellness-shell :deep(.page){padding-inline:clamp(12px,3.5vw,24px);min-width:0;max-width:100%}
.more-menu{width:min(760px,100%);max-height:calc(100dvh - 24px - env(safe-area-inset-bottom,0px));min-width:0;overflow-y:auto;overscroll-behavior:contain}
.more-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.more-grid>*{min-width:0;overflow-wrap:anywhere}
}
@media(max-width:480px){
.wellness-shell .topbar{padding-inline:12px;gap:8px}
.wellness-shell .topbar-greeting .hello{font-size:.7rem}
.wellness-shell :deep(.page){padding-inline:12px}
.more-menu{padding:14px;gap:12px}
.more-grid{gap:6px}
}
</style>
