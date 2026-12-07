<script setup>
import { computed } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { themeMode, setTheme } from '@/lib/theme'
import AppIcon from '@/components/AppIcon.vue'
import LangSwitch from '@/components/LangSwitch.vue'

const {t,lang}=useI18n()
const auth=useAuthStore()
const route=useRoute()
const router=useRouter()
const tr=(id,en)=>lang.value==='en'?en:id
const navItems=computed(()=>[
 {key:'admin-dashboard',icon:'activity',label:tr('Ringkasan sistem','System overview'),short:tr('Ringkasan','Overview'),desc:tr('Statistik dan aktivitas','Statistics and activity')},
 {key:'admin-users',icon:'users',label:tr('Manajemen pengguna','User management'),short:tr('Pengguna','Users'),desc:tr('Pengelolaan akun','Account management')},
 {key:'admin-logs',icon:'calendar',label:tr('Log aktivitas','Activity logs'),short:'Logs',desc:tr('Riwayat operasional','Operational history')},
 {key:'admin-ai',icon:'cpu',label:tr('Layanan AI','AI services'),short:'AI',desc:tr('Konfigurasi dan monitoring','Configuration and monitoring')},
 {key:'admin-notifications',icon:'bell',label:tr('Pusat notifikasi','Notification center'),short:tr('Notifikasi','Alerts'),desc:tr('Pengumuman dan pengingat','Announcements and reminders')}
])
const currentPage=computed(()=>navItems.value.find(item=>item.key===route.name))
const initials=computed(()=>(auth.displayName||'A').trim().charAt(0).toUpperCase())
const isDark=computed(()=>themeMode.value==='dark'||(themeMode.value==='auto'&&window.matchMedia('(prefers-color-scheme: dark)').matches))
function toggleTheme(){setTheme(isDark.value?'light':'dark')}
async function handleLogout(){await auth.logout();router.push({name:'login'})}
</script>

<template>
<div class="app-shell admin-console">
 <aside class="sidebar admin-sidebar">
  <RouterLink class="brand admin-brand" :to="{name:'admin-dashboard'}"><div class="admin-brand-logo"><AppIcon name="shield" :size="24" /></div><div><div class="brand-title">NutriScan AI</div><div class="brand-sub">Admin Console</div></div></RouterLink>
  <div class="admin-workspace"><span class="admin-workspace-icon"><AppIcon name="grid" :size="19" /></span><div><strong>{{tr('Ruang administrator','Admin workspace')}}</strong><small>{{tr('Akses terbatas','Restricted access')}}</small></div></div>
  <nav class="nav-list" :aria-label="tr('Navigasi administrator','Administrator navigation')"><div class="nav-label">{{tr('MANAJEMEN SISTEM','SYSTEM MANAGEMENT')}}</div><RouterLink v-for="item in navItems" :key="item.key" :to="{name:item.key}" class="nav-item admin-nav-item" :class="{active:route.name===item.key}"><AppIcon :name="item.icon" :size="19" /><span>{{item.label}}</span></RouterLink><div class="nav-label" style="margin-top:20px">{{tr('APLIKASI','APPLICATION')}}</div><RouterLink :to="{name:'dashboard'}" class="nav-item"><AppIcon name="home" :size="19" /><span>{{tr('Kembali ke aplikasi','Back to application')}}</span></RouterLink></nav>
  <div class="sidebar-footer"><LangSwitch /><button type="button" class="admin-theme-toggle" :aria-pressed="isDark" @click="toggleTheme"><AppIcon :name="isDark?'sun':'moon'" :size="18" />{{isDark?tr('Mode terang','Light mode'):tr('Mode gelap','Dark mode')}}</button><div class="sidebar-user"><div class="sidebar-avatar">{{initials}}</div><div class="sidebar-user-meta"><div class="strong text-sm">{{auth.displayName}}</div><div class="text-xs muted">Administrator</div></div></div><button class="btn btn-danger btn-block btn-sm" type="button" @click="handleLogout"><AppIcon name="logout" :size="16" />{{t('nav_logout')}}</button></div>
 </aside>
 <main class="main-content admin-main"><header class="admin-console-topbar"><div class="admin-breadcrumb"><span class="admin-mobile-logo"><AppIcon name="shield" :size="21" /></span><div><span class="admin-breadcrumb-label">ADMIN CONSOLE</span><strong>{{currentPage?.label||'NutriScan AI'}}</strong></div></div><div class="admin-topbar-actions"><span class="admin-access-label"><AppIcon name="lock" :size="14" />Administrator</span><button class="icon-bubble" type="button" :aria-label="isDark?tr('Mode terang','Light mode'):tr('Mode gelap','Dark mode')" @click="toggleTheme"><AppIcon :name="isDark?'sun':'moon'" :size="18" /></button><RouterLink :to="{name:'dashboard'}" class="btn btn-secondary btn-sm" :aria-label="tr('Buka aplikasi pengguna','Open user application')"><AppIcon name="home" :size="16" /><span class="admin-user-link-label">{{tr('Aplikasi pengguna','User app')}}</span></RouterLink><button class="icon-bubble admin-mobile-logout" type="button" :aria-label="t('nav_logout')" @click="handleLogout"><AppIcon name="logout" :size="18" /></button></div></header><RouterView /></main>
 <nav class="bottom-nav hide-desktop" :aria-label="tr('Navigasi administrator','Administrator navigation')"><div class="bottom-nav-inner"><RouterLink v-for="item in navItems" :key="item.key" :to="{name:item.key}" :class="{active:route.name===item.key}" :aria-label="item.label"><AppIcon :name="item.icon" :size="21" /><span>{{item.short}}</span></RouterLink></div></nav>
</div>
</template>

<style scoped>
.admin-sidebar{background:var(--surface)!important;color:var(--text)!important;border-right:1px solid var(--border)}.admin-brand{gap:11px}.admin-brand-logo{width:42px;height:42px;border-radius:13px;background:var(--charcoal);color:white;display:grid;place-items:center;flex-shrink:0}.admin-workspace{display:flex;align-items:center;gap:10px;border:1px solid var(--border);border-radius:12px;background:var(--surface-2);padding:12px;margin:14px 0 20px}.admin-workspace-icon{width:35px;height:35px;display:grid;place-items:center;border-radius:10px;background:var(--pale);color:var(--navy);flex-shrink:0}.admin-workspace>div{display:flex;flex-direction:column;gap:4px;min-width:0}.admin-workspace strong{font-size:.77rem;line-height:1.4}.admin-workspace small{font-size:.65rem;color:var(--muted)}.admin-nav-item{min-height:43px;font-size:.8rem}.admin-theme-toggle{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);color:var(--text);font-family:inherit;font-size:.8rem;font-weight:600;cursor:pointer}.admin-console-topbar{position:sticky;top:0;z-index:100;display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:68px;padding:12px 22px;background:var(--surface);border-bottom:1px solid var(--border)}.admin-breadcrumb{display:flex;align-items:center;gap:10px;min-width:0}.admin-breadcrumb>div{display:flex;flex-direction:column;gap:4px}.admin-breadcrumb-label{font-size:.59rem;letter-spacing:.1em;color:var(--muted);font-weight:700}.admin-breadcrumb strong{font-size:.9rem}.admin-topbar-actions{display:flex;align-items:center;gap:10px}.admin-access-label{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:.72rem;margin-right:4px}.admin-mobile-logo,.admin-mobile-logout{display:none}.admin-main{min-width:0}@media(max-width:1023px){.admin-mobile-logo{width:36px;height:36px;border-radius:10px;background:var(--charcoal);color:white;display:grid;place-items:center;flex-shrink:0}.admin-mobile-logout{display:grid}.admin-access-label{display:none}.admin-console-topbar{padding:12px 16px;min-height:60px}}@media(max-width:550px){.admin-console-topbar{gap:8px;padding:10px 12px}.admin-topbar-actions{gap:5px}.admin-user-link-label{display:none}.admin-breadcrumb strong{font-size:.75rem}.admin-breadcrumb-label{font-size:.55rem}.admin-topbar-actions .icon-bubble{width:34px;height:34px}}
@media(max-width:1023px){.admin-console .bottom-nav-inner{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0}.admin-console .bottom-nav-inner>a{min-width:0;width:100%;padding-inline:2px}.admin-console .bottom-nav-inner>a>span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:clamp(9px,2.5vw,12px)}}
/* Responsive admin layout */
@media screen and (max-width:1023px){.admin-main{min-width:0;width:100%;max-width:100%;margin-left:0}.admin-main .topbar{gap:8px;padding-inline:12px}.admin-main :deep(.page){min-width:0;max-width:100%;padding-inline:12px}}
</style>
