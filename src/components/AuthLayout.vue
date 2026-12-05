<script setup>
import { useI18n } from '@/i18n'
import AppIcon from '@/components/AppIcon.vue'
import LangSwitch from '@/components/LangSwitch.vue'

const { t } = useI18n()
</script>

<template>
  <div class="auth-shell">
    <!-- Left Illustration Panel -->
    <aside class="auth-aside">
      <div class="auth-aside-inner">
        <div class="auth-aside-badge">
          <AppIcon name="scan" :size="13" />
          NutriScan AI
        </div>

        <h2>{{ t('auth_aside_title') }}</h2>
        <p>{{ t('auth_aside_sub') }}</p>

        <div class="auth-feature-list">
          <div class="auth-feature-item">
            <span class="auth-feature-icon"><AppIcon name="scan" :size="14" /></span>
            <span>AI Food Recognition</span>
          </div>
          <div class="auth-feature-item">
            <span class="auth-feature-icon"><AppIcon name="chart" :size="14" /></span>
            <span>Instant Nutrition Insights</span>
          </div>
          <div class="auth-feature-item">
            <span class="auth-feature-icon"><AppIcon name="target" :size="14" /></span>
            <span>Personalized Nutrition Goals</span>
          </div>
          <div class="auth-feature-item">
            <span class="auth-feature-icon"><AppIcon name="droplet" :size="14" /></span>
            <span>Water Reminder & Tracking</span>
          </div>
        </div>

        <!-- Floating nutrisi pills visual -->
        <div class="auth-aside-preview">
          <div class="auth-preview-card">
            <div class="auth-preview-row">
              <span class="auth-preview-icon">
                <AppIcon name="flame" :size="13" />
              </span>
              <div>
                <div class="auth-preview-val">1,840 kcal</div>
                <div class="auth-preview-lbl">Today's calories</div>
              </div>
            </div>
          </div>
          <div class="auth-preview-card">
            <div class="auth-preview-row">
              <span class="auth-preview-icon success">
                <AppIcon name="check" :size="13" />
              </span>
              <div>
                <div class="auth-preview-val">Goal met</div>
                <div class="auth-preview-lbl">92g protein</div>
              </div>
            </div>
          </div>
          <div class="auth-preview-card">
            <div class="auth-preview-row">
              <span class="auth-preview-icon water">
                <AppIcon name="droplet" :size="13" />
              </span>
              <div>
                <div class="auth-preview-val">1,750 ml</div>
                <div class="auth-preview-lbl">Water intake</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Background decorative circles -->
      <div class="auth-aside-deco-1" />
      <div class="auth-aside-deco-2" />
    </aside>

    <!-- Right Form Panel -->
    <div class="auth-main">
      <div class="auth-card">
        <div class="auth-card-top">
          <RouterLink class="auth-brand" :to="{ name: 'welcome' }">
            <div class="brand-logo" style="width:38px;height:38px;border-radius:12px;background:var(--navy-gradient);color:white;display:grid;place-items:center;font-weight:800;font-size:1.1rem;box-shadow:var(--shadow-sm);">
              N
            </div>
            <div>
              <div class="brand-title" style="color:var(--navy);font-size:0.9rem;">NutriScan AI</div>
              <div class="brand-sub" style="color:var(--muted);font-size:0.68rem;">Smart Nutrition</div>
            </div>
          </RouterLink>
          <LangSwitch />
        </div>
        <slot />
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

.auth-aside-preview {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 32px;
}

.auth-preview-card {
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 14px;
  padding: 12px 14px;
  backdrop-filter: blur(8px);
}

.auth-preview-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.auth-preview-icon {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(245, 166, 35, 0.25);
  color: #F5A623;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.auth-preview-icon.success {
  background: rgba(54, 168, 121, 0.25);
  color: #36A879;
}

.auth-preview-icon.water {
  background: rgba(42, 125, 225, 0.25);
  color: #2A7DE1;
}

.auth-preview-val {
  font-size: 0.88rem;
  font-weight: 800;
  color: white;
  line-height: 1.2;
}

.auth-preview-lbl {
  font-size: 0.68rem;
  color: rgba(255, 255, 255, 0.5);
  font-weight: 500;
}

/* Decorative background elements */
.auth-aside-deco-1 {
  position: absolute;
  width: 300px;
  height: 300px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.04);
  bottom: -80px;
  right: -80px;
  pointer-events: none;
}

.auth-aside-deco-2 {
  position: absolute;
  width: 180px;
  height: 180px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.05);
  top: 40px;
  right: 40px;
  pointer-events: none;
}

.auth-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 24px;
}
</style>
