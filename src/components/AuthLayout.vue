<script setup>
import { useI18n } from '@/i18n'
import AppIcon from '@/components/AppIcon.vue'
import LangSwitch from '@/components/LangSwitch.vue'
import Mascot from '@/components/Mascot.vue'
import NatureScene from '@/components/NatureScene.vue'

const { t } = useI18n()
</script>

<template>
  <div class="auth-shell">
    <aside class="auth-aside">
      <div class="auth-aside-inner">
        <div class="auth-aside-badge">
          <AppIcon name="leaf" :size="14" />
          {{ t('app_name') }}
        </div>
        <h2>{{ t('auth_aside_title') }}</h2>
        <p>{{ t('auth_aside_sub') }}</p>

        <!-- Feature pills -->
        <div class="auth-feature-list">
          <div class="auth-feature-item">
            <span class="auth-feature-icon"><AppIcon name="scan" :size="14" /></span>
            <span>AI Food Recognition</span>
          </div>
          <div class="auth-feature-item">
            <span class="auth-feature-icon"><AppIcon name="flame" :size="14" /></span>
            <span>Instant Nutrition Insights</span>
          </div>
          <div class="auth-feature-item">
            <span class="auth-feature-icon"><AppIcon name="target" :size="14" /></span>
            <span>Personalized Nutrition Goals</span>
          </div>
        </div>

        <div class="auth-aside-art">
          <NatureScene :height="220" />
        </div>
      </div>
      <div class="auth-aside-mascot floaty">
        <Mascot :size="120" mood="wink" />
      </div>
    </aside>

    <div class="auth-main">
      <div class="auth-card">
        <div class="auth-card-top">
          <RouterLink class="auth-brand" :to="{ name: 'welcome' }">
            <div class="brand-logo"><AppIcon name="leaf" :size="20" /></div>
            <div>
              <div class="brand-title">{{ t('app_name') }}</div>
              <div class="brand-sub">{{ t('tagline') }}</div>
            </div>
          </RouterLink>
          <LangSwitch />
        </div>
        <slot />
      </div>

      <div class="auth-decoration-mobile">
        <NatureScene :height="150" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-aside-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.9);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 5px 11px;
  border-radius: var(--radius-pill);
  margin-bottom: 20px;
}

.auth-feature-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 20px;
  margin-bottom: 4px;
}

.auth-feature-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.84rem;
  color: rgba(255, 255, 255, 0.78);
  font-weight: 500;
}

.auth-feature-icon {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.15);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  color: rgba(255, 255, 255, 0.9);
}

.auth-aside-art {
  margin-top: 24px;
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
  position: relative;
}

.auth-aside-mascot {
  position: absolute;
  right: 44px;
  bottom: 32px;
  z-index: 3;
  pointer-events: none;
}

.auth-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 24px;
}
</style>
