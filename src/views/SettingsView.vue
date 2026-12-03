<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { getSettings, upsertSettings } from '@/services/data'
import { apiRequest } from '@/lib/api'
import { showError, showSuccess } from '@/lib/toast'
import { dbThemeValue, setTheme, themeMode } from '@/lib/theme'
import AppIcon from '@/components/AppIcon.vue'
import LangSwitch from '@/components/LangSwitch.vue'

const { t, lang, setLang } = useI18n()
const auth = useAuthStore()

const theme = ref(themeMode.value)
const notificationsEnabled = ref(true)
const saving = ref(false)
const aiStatus = ref(null)
const aiTesting = ref(false)
const aiTestResult = ref(null)

const themeOptions = ['light', 'auto', 'dark']

const themeLabel = computed(() => ({ light: t('theme_light'), auto: t('theme_auto'), dark: t('dark_mode') }))

watch(theme, (value) => setTheme(value))

async function load() {
  if (!auth.user) return
  try {
    const s = await getSettings(auth.user.id)
    if (s) {
      if (s.language) setLang(s.language)
      if (s.theme) {
        theme.value = s.theme === 'auto' ? 'auto' : themeMode.value === 'dark' ? 'dark' : 'light'
      }
      notificationsEnabled.value = !!s.notifications_enabled
    }
  } catch (err) {
    showError(err.message)
  }
}

async function loadAiStatus() {
  try {
    const res = await apiRequest('/api/ai-status')
    aiStatus.value = res.data
  } catch {
    aiStatus.value = null
  }
}

async function testAi() {
  aiTesting.value = true
  aiTestResult.value = null
  try {
    const res = await apiRequest('/api/ai-test', { method: 'POST' })
    aiTestResult.value = res.data
  } catch (err) {
    aiTestResult.value = { ok: false, message: err.message }
  } finally {
    aiTesting.value = false
  }
}

async function save() {
  if (!auth.user) return
  saving.value = true
  try {
    await upsertSettings(auth.user.id, {
      language: lang.value,
      theme: dbThemeValue(theme.value),
      notifications_enabled: notificationsEnabled.value,
    })
    showSuccess(t('save_success'))
  } catch (err) {
    showError(err.message)
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  load()
  loadAiStatus()
})
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1>{{ t('settings_title') }}</h1>
        <p class="page-sub">{{ t('privacy_security') }}</p>
      </div>
    </div>

    <div class="grid grid-2" style="align-items: start">
      <section class="card">
        <div class="card-header"><span class="card-title">{{ t('settings_language') }} &amp; {{ t('settings_theme') }}</span></div>
        <div class="card-body stack">
          <div class="spread">
            <span class="field-label">{{ t('settings_language') }}</span>
            <LangSwitch />
          </div>
          <div class="spread">
            <span class="field-label">{{ t('settings_theme') }}</span>
            <div class="segmented">
              <button
                v-for="opt in themeOptions"
                :key="opt"
                type="button"
                :class="{ active: theme === opt }"
                @click="theme = opt"
              >
                {{ themeLabel[opt] }}
              </button>
            </div>
          </div>
          <label class="checkbox-row">
            <input v-model="notificationsEnabled" type="checkbox" />
            {{ t('settings_notifications') }}
          </label>

          <button type="button" class="btn btn-primary" :disabled="saving" @click="save">
            <AppIcon name="check" :size="16" />
            {{ saving ? t('loading') : t('save_settings') }}
          </button>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <span class="card-title">{{ t('settings_ai_status') }}</span>
          <span v-if="aiStatus" class="badge" :class="aiStatus.using_mock_mode ? 'badge-warn' : 'badge-accent'">
            {{ aiStatus.using_mock_mode ? t('mock_mode') : t('live_api_active') }}
          </span>
        </div>
        <div class="card-body stack">
          <template v-if="aiStatus">
            <div class="spread text-sm"><span class="muted">{{ t('settings_ai_status') }}</span><strong>{{ aiStatus.active_adapter }}</strong></div>
            <div class="spread text-sm"><span class="muted">Model</span><strong>{{ aiStatus.model }}</strong></div>
            <div class="spread text-sm"><span class="muted">Host</span><strong>{{ aiStatus.endpoint_host }}</strong></div>
            <div class="spread text-sm">
              <span class="muted">API Key</span>
              <strong>{{ aiStatus.api_key_set ? t('ai_configured') : t('ai_not_set') }}</strong>
            </div>
          </template>
          <div v-else class="alert">{{ t('no_result') }}</div>

          <p class="note"><AppIcon name="lock" :size="13" /> {{ t('settings_ai_security_note') }}</p>

          <button type="button" class="btn btn-secondary" :disabled="aiTesting" @click="testAi">
            <AppIcon name="cpu" :size="15" />
            {{ aiTesting ? t('loading') : t('settings_ai_test') }}
          </button>

          <div v-if="aiTestResult" class="alert" :class="aiTestResult.ok ? 'alert-accent' : 'alert-danger'">
            <strong>{{ aiTestResult.ok ? t('ai_test_ok') : t('ai_test_fail') }}</strong>
            <div class="text-sm">{{ aiTestResult.message }}</div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
