<script setup>
import { computed, ref } from 'vue'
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

const links = computed(() => [
  { id: 'features', label: t('landing_nav_features') },
  { id: 'how', label: t('landing_nav_how') },
  { id: 'benefits', label: t('landing_nav_about') },
  { id: 'contact', label: t('landing_nav_contact') },
])

const features = computed(() => [
  { icon: 'scan', title: t('feature_ai_recognition'), desc: t('feature_ai_recognition_desc') },
  { icon: 'flame', title: t('feature_instant_analysis'), desc: t('feature_instant_analysis_desc') },
  { icon: 'calendar', title: t('feature_daily_tracking'), desc: t('feature_daily_tracking_desc') },
  { icon: 'sparkle', title: t('feature_insights'), desc: t('feature_insights_desc') },
])

const steps = computed(() => [
  { title: t('how_step1'), desc: t('how_step1_desc') },
  { title: t('how_step2'), desc: t('how_step2_desc') },
  { title: t('how_step3'), desc: t('how_step3_desc') },
  { title: t('how_step4'), desc: t('how_step4_desc') },
])

const benefits = computed(() => [
  { title: t('benefit_1'), desc: t('benefit_1_desc') },
  { title: t('benefit_2'), desc: t('benefit_2_desc') },
  { title: t('benefit_3'), desc: t('benefit_3_desc') },
  { title: t('benefit_4'), desc: t('benefit_4_desc') },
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
</script>

<template>
  <div class="landing">
    <nav class="landing-nav">
      <div class="landing-nav-inner">
        <a class="brand" style="margin: 0" href="#top" @click.prevent="scrollTo('top')">
          <div class="brand-logo"><AppIcon name="leaf" :size="22" /></div>
          <div>
            <div class="brand-title">{{ t('app_name') }}</div>
            <div class="brand-sub">{{ t('tagline') }}</div>
          </div>
        </a>

        <div class="landing-links">
          <a v-for="link in links" :key="link.id" href="#" @click.prevent="scrollTo(link.id)">{{ link.label }}</a>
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
            <AppIcon :name="burgerOpen ? 'x' : 'menu'" :size="19" />
          </button>
        </div>
      </div>

      <div v-if="burgerOpen" class="landing-mobile-menu">
        <a v-for="link in links" :key="link.id" href="#" @click.prevent="scrollTo(link.id)">{{ link.label }}</a>
        <button type="button" class="btn btn-secondary btn-block" @click="goLogin">{{ t('landing_login') }}</button>
        <button type="button" class="btn btn-primary btn-block" @click="goPrimary">{{ t('get_started') }}</button>
      </div>
    </nav>

    <header id="top" class="landing-hero">
      <span class="eyebrow">
        <AppIcon name="sparkle" :size="14" />
        {{ t('landing_hero_badge') }}
      </span>
      <h1>{{ t('landing_hero_title') }}</h1>
      <p class="lead">{{ t('landing_hero_sub') }}</p>

      <div class="landing-cta">
        <button type="button" class="btn btn-primary btn-lg" @click="goPrimary">
          <AppIcon name="forward" :size="17" />
          {{ t('landing_cta_primary') }}
        </button>
        <button type="button" class="btn btn-secondary btn-lg" @click="scrollTo('features')">
          {{ t('landing_cta_secondary') }}
        </button>
      </div>

      <div class="landing-hero-art">
        <NatureScene :height="300" />
        <div class="hero-art-mascot floaty">
          <Mascot :size="150" mood="wink" />
        </div>
      </div>
      <p class="note" style="max-width: 560px; margin: 18px auto 0">
        <AppIcon name="lock" :size="13" /> {{ t('landing_trust') }}
      </p>
    </header>

    <section id="features" class="section">
      <div class="section-inner">
        <div class="section-head">
          <span class="eyebrow">{{ t('landing_nav_features') }}</span>
          <h2>{{ t('landing_features_title') }}</h2>
          <p>{{ t('landing_features_sub') }}</p>
        </div>
        <div class="feature-cards">
          <article v-for="f in features" :key="f.title" class="feature-card">
            <div class="fc-icon"><AppIcon :name="f.icon" :size="26" /></div>
            <h4>{{ f.title }}</h4>
            <p>{{ f.desc }}</p>
          </article>
        </div>
      </div>
    </section>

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
            <h4>{{ s.title }}</h4>
            <p>{{ s.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <section id="benefits" class="section">
      <div class="section-inner">
        <div class="section-head">
          <span class="eyebrow">{{ t('landing_nav_about') }}</span>
          <h2>{{ t('landing_benefits_title') }}</h2>
        </div>
        <div class="benefits">
          <article v-for="b in benefits" :key="b.title" class="benefit-item">
            <div class="benefit-check"><AppIcon name="check" :size="20" /></div>
            <div>
              <h4>{{ b.title }}</h4>
              <p>{{ b.desc }}</p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section class="section" style="padding-top: 0">
      <div class="section-inner">
        <div class="preview-stage">
          <div class="preview-copy">
            <span class="eyebrow"><AppIcon name="grid" :size="14" /> {{ t('product_preview') }}</span>
            <h2>{{ t('landing_preview_title') }}</h2>
            <p>{{ t('landing_preview_sub') }}</p>
            <button type="button" class="btn btn-primary" @click="goPrimary">
              {{ t('get_started') }}
              <AppIcon name="forward" :size="16" />
            </button>
          </div>
          <div class="preview-window">
            <div class="preview-window-bar"><span /><span /><span /></div>
            <div class="preview-window-body">
              <div class="preview-mini-card">
                <div class="preview-mini-title">
                  <AppIcon name="flame" :size="16" /> {{ t('nutrition_overview') }}
                </div>
                <div class="preview-grid">
                  <div class="preview-stat"><strong>1.480</strong><span>kcal</span></div>
                  <div class="preview-stat"><strong>92</strong><span>{{ t('protein') }}</span></div>
                  <div class="preview-stat"><strong>168</strong><span>{{ t('carbohydrates') }}</span></div>
                  <div class="preview-stat"><strong>48</strong><span>{{ t('fat') }}</span></div>
                </div>
              </div>
              <div class="preview-mini-card">
                <div class="preview-mini-title"><AppIcon name="chart" :size="16" /> {{ t('nutrition_trends') }}</div>
                <div class="preview-bars">
                  <span v-for="h in [40, 62, 48, 78, 56, 88, 70]" :key="h" :style="{ height: `${h}%` }" />
                </div>
              </div>
              <div class="preview-mini-card">
                <div class="preview-row"><AppIcon name="bowl" :size="16" /> {{ t('meal_lunch') }}<strong>540 kcal</strong></div>
                <div class="preview-row"><AppIcon name="apple" :size="16" /> {{ t('meal_snack') }}<strong>210 kcal</strong></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section inverse">
      <div class="section-inner">
        <div class="section-head">
          <span class="eyebrow">{{ t('landing_faq_title') }}</span>
          <h2>{{ t('landing_faq_title') }}</h2>
        </div>
        <div class="faq-list">
          <div v-for="(f, i) in faqs" :key="i" class="faq-item">
            <button type="button" class="faq-q" @click="openFaq = openFaq === i ? -1 : i">
              <span>{{ f.q }}</span>
              <AppIcon :name="openFaq === i ? 'chevron-up' : 'chevron-down'" :size="18" />
            </button>
            <div v-if="openFaq === i" class="faq-a">{{ f.a }}</div>
          </div>
        </div>
      </div>
    </section>

    <footer id="contact" class="landing-footer">
      <div class="footer-grid">
        <div>
          <div class="footer-brand">
            <div class="brand-logo" style="background: rgba(255,255,255,0.16); box-shadow: none">
              <AppIcon name="leaf" :size="22" />
            </div>
            <div class="brand-title">{{ t('app_name') }}</div>
          </div>
          <p style="max-width: 300px">{{ t('landing_footer_desc') }}</p>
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
        <span>{{ t('landing_trust') }}</span>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.landing-login-btn {
  background: transparent;
}

.hero-art-mascot {
  position: absolute;
  bottom: -18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
}

.preview-mini-title,
.preview-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  font-size: 0.85rem;
  color: var(--text-soft);
}

.preview-row {
  justify-content: flex-start;
  padding: 6px 0;
}

.preview-row strong {
  margin-left: auto;
  color: var(--text);
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.preview-stat {
  text-align: center;
  background: var(--mint);
  border-radius: var(--radius-sm);
  padding: 10px 4px;
}

.preview-stat strong {
  display: block;
  font-family: var(--font-display);
  font-size: 1.05rem;
  color: var(--forest);
}

.preview-stat span {
  font-size: 0.65rem;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.preview-bars {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 90px;
  margin-top: 12px;
}

.preview-bars span {
  flex: 1;
  background: var(--sage);
  border-radius: 6px 6px 2px 2px;
}

.landing-mobile-menu {
  display: none;
  flex-direction: column;
  gap: 8px;
  padding: 12px 24px 20px;
  border-top: 1px solid var(--border);
}

.landing-mobile-menu a {
  padding: 10px 6px;
  font-weight: 700;
  color: var(--text-soft);
  border-bottom: 1px solid var(--border);
}

@media (max-width: 980px) {
  .landing-login-btn {
    display: none;
  }
  .landing-mobile-menu {
    display: flex;
  }
}

@media (max-width: 560px) {
  .preview-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .hero-art-mascot {
    bottom: -10px;
  }
}
</style>
