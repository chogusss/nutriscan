<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import AppIcon from '@/components/AppIcon.vue'
import LangSwitch from '@/components/LangSwitch.vue'
import Mascot from '@/components/Mascot.vue'
import NatureScene from '@/components/NatureScene.vue'

const { t } = useI18n()
const auth = useAuthStore()
const router = useRouter()

const burgerOpen = ref(false)
const openFaq = ref(0)
const heroVisible = ref(false)

const links = computed(() => [
  { id: 'features', label: t('landing_nav_features') },
  { id: 'how', label: t('landing_nav_how') },
  { id: 'benefits', label: t('landing_nav_about') },
  { id: 'contact', label: t('landing_nav_contact') },
])

const features = computed(() => [
  { icon: 'scan', title: t('feature_ai_recognition'), desc: t('feature_ai_recognition_desc'), tint: 'green' },
  { icon: 'flame', title: t('feature_instant_analysis'), desc: t('feature_instant_analysis_desc'), tint: 'coral' },
  { icon: 'calendar', title: t('feature_daily_tracking'), desc: t('feature_daily_tracking_desc'), tint: 'blue' },
  { icon: 'sparkle', title: t('feature_insights'), desc: t('feature_insights_desc'), tint: 'sage' },
])

const steps = computed(() => [
  { title: t('how_step1'), desc: t('how_step1_desc'), icon: 'camera' },
  { title: t('how_step2'), desc: t('how_step2_desc'), icon: 'sparkle' },
  { title: t('how_step3'), desc: t('how_step3_desc'), icon: 'chart' },
  { title: t('how_step4'), desc: t('how_step4_desc'), icon: 'heart' },
])

const benefits = computed(() => [
  { title: t('benefit_1'), desc: t('benefit_1_desc'), icon: 'scan' },
  { title: t('benefit_2'), desc: t('benefit_2_desc'), icon: 'target' },
  { title: t('benefit_3'), desc: t('benefit_3_desc'), icon: 'droplet' },
  { title: t('benefit_4'), desc: t('benefit_4_desc'), icon: 'sparkle' },
])

const faqs = computed(() => [
  { q: t('faq_q1'), a: t('faq_a1') },
  { q: t('faq_q2'), a: t('faq_a2') },
  { q: t('faq_q3'), a: t('faq_a3') },
  { q: t('faq_q4'), a: t('faq_a4') },
])

function scrollTo(id) {
  burgerOpen.value = false
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function goPrimary() {
  router.push(auth.isAuthenticated ? { name: 'dashboard' } : { name: 'register' })
}

function goLogin() {
  router.push(auth.isAuthenticated ? { name: 'dashboard' } : { name: 'login' })
}

onMounted(() => {
  setTimeout(() => { heroVisible.value = true }, 80)
})
</script>

<template>
  <div class="landing">
    <!-- ======================================================= NAVBAR -->
    <nav class="landing-nav">
      <div class="landing-nav-inner">
        <a class="brand" style="margin: 0" href="#top" @click.prevent="scrollTo('top')">
          <div class="brand-logo" style="background:var(--navy-gradient);font-weight:800;font-size:1.1rem;">N</div>
          <div>
            <div class="brand-title">{{ t('app_name') }}</div>
            <div class="brand-sub">{{ t('tagline') }}</div>
          </div>
        </a>

        <div class="landing-links">
          <a v-for="link in links" :key="link.id" href="#" @click.prevent="scrollTo(link.id)">
            {{ link.label }}
          </a>
        </div>

        <div class="landing-actions">
          <LangSwitch />
          <button type="button" class="btn btn-secondary btn-sm landing-login-btn" @click="goLogin">
            {{ t('landing_login') }}
          </button>
          <button type="button" class="btn btn-primary btn-sm" @click="goPrimary">
            {{ t('get_started') }}
          </button>
          <button type="button" class="icon-bubble landing-burger" @click="burgerOpen = !burgerOpen">
            <AppIcon :name="burgerOpen ? 'x' : 'menu'" :size="18" />
          </button>
        </div>
      </div>

      <div v-if="burgerOpen" class="landing-mobile-menu">
        <a v-for="link in links" :key="link.id" href="#" @click.prevent="scrollTo(link.id)">{{ link.label }}</a>
        <button type="button" class="btn btn-secondary btn-block" @click="goLogin">{{ t('landing_login') }}</button>
        <button type="button" class="btn btn-primary btn-block" @click="goPrimary">{{ t('get_started') }}</button>
      </div>
    </nav>

    <!-- ======================================================= HERO -->
    <header id="top" class="landing-hero" :class="{ 'hero-visible': heroVisible }">
      <div class="hero-eyebrow">
        <span class="eyebrow">
          <AppIcon name="sparkle" :size="12" />
          {{ t('landing_hero_badge') }}
        </span>
      </div>

      <h1>Know Your Food.<br>Understand Your Body.</h1>

      <p class="lead">{{ t('landing_hero_sub') }}</p>

      <div class="landing-cta">
        <button type="button" class="btn btn-primary btn-lg" @click="goPrimary">
          <AppIcon name="forward" :size="16" />
          Start Your Journey
        </button>
        <button type="button" class="btn btn-secondary btn-lg" @click="scrollTo('features')">
          Explore Features
        </button>
      </div>

      <!-- Hero art -->
      <div class="landing-hero-art">
        <NatureScene :height="320" :show-mascot="false" />
        <div class="hero-art-mascot floaty">
          <Mascot :size="160" mood="wink" />
        </div>

        <!-- Floating nutrition pills -->
        <div class="hero-float-pill pill-1">
          <span class="pill-icon"><AppIcon name="flame" :size="13" /></span>
          <div>
            <div class="pill-val">1,840 kcal</div>
            <div class="pill-lbl">Today's calories</div>
          </div>
        </div>
        <div class="hero-float-pill pill-2">
          <span class="pill-icon pill-icon-sage"><AppIcon name="check" :size="13" /></span>
          <div>
            <div class="pill-val">Goal met</div>
            <div class="pill-lbl">92g protein</div>
          </div>
        </div>
      </div>

      <p class="note" style="max-width: 460px; margin: 20px auto 0; text-align: center">
        <AppIcon name="lock" :size="12" />
        {{ t('landing_trust') }}
      </p>
    </header>

    <!-- ======================================================= FEATURES -->
    <section id="features" class="section">
      <div class="section-inner">
        <div class="section-head">
          <span class="eyebrow">{{ t('landing_nav_features') }}</span>
          <h2>{{ t('landing_features_title') }}</h2>
          <p>{{ t('landing_features_sub') }}</p>
        </div>
        <div class="feature-cards">
          <article v-for="f in features" :key="f.title" class="feature-card">
            <div class="fc-icon" :class="`fc-icon-${f.tint}`">
              <AppIcon :name="f.icon" :size="24" />
            </div>
            <h4>{{ f.title }}</h4>
            <p>{{ f.desc }}</p>
          </article>
        </div>
      </div>
    </section>

    <!-- ======================================================= HOW IT WORKS -->
    <section id="how" class="section inverse">
      <div class="section-inner">
        <div class="section-head">
          <span class="eyebrow">{{ t('landing_nav_how') }}</span>
          <h2>{{ t('landing_how_title') }}</h2>
          <p>{{ t('landing_how_sub') }}</p>
        </div>
        <div class="steps">
          <div v-for="(s, i) in steps" :key="s.title" class="step-card">
            <div class="step-num">{{ i + 1 }}</div>
            <div class="step-icon-wrap"><AppIcon :name="s.icon" :size="20" /></div>
            <h4>{{ s.title }}</h4>
            <p>{{ s.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- ======================================================= BENEFITS -->
    <section id="benefits" class="section">
      <div class="section-inner">
        <div class="section-head">
          <span class="eyebrow">{{ t('landing_nav_about') }}</span>
          <h2>{{ t('landing_benefits_title') }}</h2>
        </div>
        <div class="benefits">
          <article v-for="b in benefits" :key="b.title" class="benefit-item">
            <div class="benefit-check">
              <AppIcon :name="b.icon" :size="18" />
            </div>
            <div>
              <h4>{{ b.title }}</h4>
              <p>{{ b.desc }}</p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- ======================================================= PREVIEW -->
    <section class="section" style="padding-top: 0">
      <div class="section-inner">
        <div class="preview-stage">
          <div class="preview-copy">
            <span class="eyebrow">
              <AppIcon name="grid" :size="12" />
              {{ t('product_preview') }}
            </span>
            <h2>{{ t('landing_preview_title') }}</h2>
            <p>{{ t('landing_preview_sub') }}</p>
            <button type="button" class="btn btn-primary" @click="goPrimary">
              {{ t('get_started') }}
              <AppIcon name="forward" :size="15" />
            </button>
          </div>

          <div class="preview-window">
            <div class="preview-window-bar"><span /><span /><span /></div>
            <div class="preview-window-body">
              <div class="preview-mini-card">
                <div class="preview-mini-title">
                  <AppIcon name="flame" :size="14" /> {{ t('nutrition_overview') }}
                </div>
                <div class="preview-grid">
                  <div class="preview-stat"><strong>1,480</strong><span>kcal</span></div>
                  <div class="preview-stat"><strong>92g</strong><span>{{ t('protein') }}</span></div>
                  <div class="preview-stat"><strong>168g</strong><span>{{ t('carbohydrates') }}</span></div>
                  <div class="preview-stat"><strong>48g</strong><span>{{ t('fat') }}</span></div>
                </div>
              </div>
              <div class="preview-mini-card">
                <div class="preview-mini-title">
                  <AppIcon name="chart" :size="14" /> {{ t('nutrition_trends') }}
                </div>
                <div class="preview-bars">
                  <span v-for="h in [38, 60, 45, 72, 54, 88, 66]" :key="h" :style="{ height: `${h}%` }" />
                </div>
              </div>
              <div class="preview-mini-card">
                <div class="preview-row">
                  <AppIcon name="bowl" :size="14" /> {{ t('meal_lunch') }}
                  <strong>540 kcal</strong>
                </div>
                <div class="preview-row">
                  <AppIcon name="apple" :size="14" /> {{ t('meal_snack') }}
                  <strong>210 kcal</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ======================================================= FAQ -->
    <section class="section inverse">
      <div class="section-inner">
        <div class="section-head">
          <span class="eyebrow">FAQ</span>
          <h2>{{ t('landing_faq_title') }}</h2>
        </div>
        <div class="faq-list">
          <div v-for="(f, i) in faqs" :key="i" class="faq-item">
            <button type="button" class="faq-q" @click="openFaq = openFaq === i ? -1 : i">
              <span>{{ f.q }}</span>
              <AppIcon :name="openFaq === i ? 'chevron-up' : 'chevron-down'" :size="17" />
            </button>
            <div v-if="openFaq === i" class="faq-a">{{ f.a }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- ======================================================= FOOTER -->
    <footer id="contact" class="landing-footer">
      <div class="footer-grid">
        <div>
          <div class="footer-brand">
            <div class="brand-logo" style="background: rgba(255,255,255,0.15); box-shadow: none; font-weight:800;">
              N
            </div>
            <div class="brand-title">{{ t('app_name') }}</div>
          </div>
          <p style="max-width: 280px">{{ t('landing_footer_desc') }}</p>
          <div class="inline" style="margin-top: 14px">
            <LangSwitch variant="onDark" />
          </div>
        </div>
        <div>
          <h4>{{ t('footer_product') }}</h4>
          <a href="#" @click.prevent="scrollTo('features')">{{ t('landing_nav_features') }}</a>
          <a href="#" @click.prevent="scrollTo('how')">{{ t('landing_nav_how') }}</a>
          <a href="#" @click.prevent="scrollTo('benefits')">{{ t('landing_nav_about') }}</a>
        </div>
        <div>
          <h4>{{ t('footer_support') }}</h4>
          <a href="#" @click.prevent="scrollTo('contact')">{{ t('landing_nav_contact') }}</a>
          <a href="#" @click.prevent>{{ t('footer_help') }}</a>
          <a href="#" @click.prevent>{{ t('footer_privacy') }}</a>
        </div>
        <div>
          <h4>{{ t('footer_company') }}</h4>
          <a href="#" @click.prevent>{{ t('footer_about') }}</a>
          <a href="#" @click.prevent>{{ t('footer_blog') }}</a>
          <a href="#" @click.prevent>{{ t('footer_terms') }}</a>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© {{ new Date().getFullYear() }} {{ t('app_name') }}. {{ t('footer_rights') }}</span>
        <span>
          <AppIcon name="lock" :size="12" />
          {{ t('landing_trust') }}
        </span>
      </div>
    </footer>
  </div>
</template>

<style scoped>
/* ---- Hero entrance animation ---- */
.landing-hero {
  opacity: 0;
  transform: translateY(20px);
  transition: opacity 0.6s ease, transform 0.6s ease;
}

.landing-hero.hero-visible {
  opacity: 1;
  transform: translateY(0);
}

.hero-eyebrow {
  display: flex;
  justify-content: center;
  margin-bottom: 20px;
}

/* ---- Floating nutrition pills ---- */
.hero-float-pill {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 9px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  padding: 8px 14px 8px 8px;
  box-shadow: var(--shadow-md);
  z-index: 4;
  animation: floaty 5s ease-in-out infinite;
}

.pill-1 {
  bottom: 24px;
  left: 24px;
  animation-delay: 0s;
}

.pill-2 {
  top: 28px;
  right: 24px;
  animation-delay: 1.5s;
}

.pill-icon {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--coral-soft);
  color: var(--coral);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.pill-icon-sage {
  background: var(--success-soft);
  color: var(--success);
}

.pill-val {
  font-size: 0.84rem;
  font-weight: 800;
  color: var(--text);
  line-height: 1.2;
}

.pill-lbl {
  font-size: 0.68rem;
  color: var(--muted);
  font-weight: 500;
}

/* ---- Feature icon tints ---- */
.fc-icon-green {
  background: var(--success-soft);
  color: var(--success);
}

.fc-icon-coral {
  background: var(--danger-soft);
  color: var(--danger);
}

.fc-icon-blue {
  background: var(--info-soft);
  color: var(--info);
}

.fc-icon-sage {
  background: var(--pale);
  color: var(--navy);
}

[data-theme='dark'] .fc-icon-blue {
  background: var(--info-soft);
  color: var(--info);
}

/* ---- Step icon ---- */
.step-icon-wrap {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.15);
  color: white;
  display: grid;
  place-items: center;
  margin-bottom: 12px;
}

/* ---- Mobile nav ---- */
.landing-login-btn {
  background: transparent;
}

@media (max-width: 980px) {
  .landing-login-btn {
    display: none;
  }
}

@media (max-width: 560px) {
  .preview-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .hero-art-mascot {
    bottom: -10px;
  }

  .pill-1 {
    left: 10px;
    bottom: 10px;
  }

  .pill-2 {
    right: 10px;
    top: 14px;
  }
}
</style>
