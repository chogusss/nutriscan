<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import LangSwitch from '@/components/LangSwitch.vue'
import AppIcon from '@/components/AppIcon.vue'

const { t } = useI18n()
const auth = useAuthStore()
const router = useRouter()

const features = computed(() => [
  { icon: 'scan', title: t('scan_title'), desc: t('scan_subtitle') },
  { icon: 'chart', title: t('report_title'), desc: t('report_subtitle') },
  { icon: 'droplet', title: t('water_title'), desc: t('water_subtitle') },
])

function go() {
  router.push(auth.isAuthenticated ? { name: 'dashboard' } : { name: 'login' })
}
</script>

<template>
  <div class="hero-shell">
    <div class="hero-card">
      <div class="spread" style="align-items: flex-start">
        <div class="auth-brand" style="margin: 0">
          <div class="brand-logo">N</div>
          <div>
            <div class="brand-title">{{ t('app_name') }}</div>
            <div class="brand-sub">{{ t('tagline') }}</div>
          </div>
        </div>
        <LangSwitch />
      </div>

      <div style="margin-top: 28px">
        <span class="badge badge-accent">
          <AppIcon name="sparkle" :size="13" />
          {{ t('ai_vision') }}
        </span>
        <h1 class="hero-title" style="margin-top: 14px">{{ t('onboarding_tagline') }}</h1>
        <p class="note" style="font-size: 0.95rem; max-width: 520px">{{ t('onboarding_desc') }}</p>
      </div>

      <div class="hero-actions">
        <button type="button" class="btn btn-primary" @click="go">
          <AppIcon name="forward" :size="16" />
          {{ auth.isAuthenticated ? t('nav_dashboard') : t('get_started') }}
        </button>
        <RouterLink v-if="!auth.isAuthenticated" :to="{ name: 'register' }" class="btn btn-secondary">
          {{ t('register_btn') }}
        </RouterLink>
      </div>

      <div class="feature-list">
        <div v-for="f in features" :key="f.title" class="feature">
          <AppIcon :name="f.icon" :size="18" />
          <h4 style="margin-top: 6px">{{ f.title }}</h4>
          <p>{{ f.desc }}</p>
        </div>
      </div>

      <p class="note" style="margin-top: 26px; margin-bottom: 0">
        <AppIcon name="lock" :size="13" /> {{ t('settings_ai_security_note') }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.feature svg {
  color: var(--accent);
}
</style>
