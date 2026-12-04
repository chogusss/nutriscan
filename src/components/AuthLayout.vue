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
        <h2>{{ t('auth_aside_title') }}</h2>
        <p>{{ t('auth_aside_sub') }}</p>
        <div class="auth-aside-art">
          <NatureScene :height="230" />
        </div>
      </div>
      <div class="auth-aside-mascot floaty">
        <Mascot :size="130" mood="wink" />
      </div>
    </aside>

    <div class="auth-main">
      <div class="auth-card">
        <div class="spread" style="align-items: flex-start">
          <RouterLink class="auth-brand" style="margin: 0" :to="{ name: 'welcome' }">
            <div class="brand-logo"><AppIcon name="leaf" :size="22" /></div>
            <div>
              <div class="brand-title">{{ t('app_name') }}</div>
              <div class="brand-sub">{{ t('tagline') }}</div>
            </div>
          </RouterLink>
          <LangSwitch />
        </div>
        <slot />
      </div>

      <div class="auth-decoration auth-decoration-mobile">
        <NatureScene :height="170" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-aside {
  position: relative;
  overflow: hidden;
}

.auth-aside-inner {
  position: relative;
  z-index: 2;
}

.auth-aside-art {
  margin-top: 26px;
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-md);
}

.auth-aside-mascot {
  position: absolute;
  right: 44px;
  bottom: 34px;
  z-index: 3;
  pointer-events: none;
}

.auth-decoration-mobile {
  display: none;
}

@media (max-width: 899px) {
  .auth-decoration-mobile {
    display: block;
    opacity: 0.5;
  }
}
</style>
