<script setup>
import { onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { apiRequest } from '@/lib/api'
import { showError } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'

const { t } = useI18n()

const status = ref(null)
const testing = ref(false)
const testResult = ref(null)
const loading = ref(true)

async function load() {
  loading.value = true
  try {
    const res = await apiRequest('/api/ai-status')
    status.value = res.data
  } catch (err) {
    showError(err.message)
  } finally {
    loading.value = false
  }
}

async function test() {
  testing.value = true
  testResult.value = null
  try {
    const res = await apiRequest('/api/ai-test', { method: 'POST' })
    testResult.value = res.data
  } catch (err) {
    testResult.value = { ok: false, message: err.message }
  } finally {
    testing.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1>{{ t('admin_console') }}</h1>
        <p class="page-sub">{{ t('admin_console_sub') }}</p>
      </div>
      <span v-if="status" class="badge" :class="status.using_mock_mode ? 'badge-warn' : 'badge-accent'">
        <AppIcon name="cpu" :size="13" />
        {{ status.using_mock_mode ? t('mock_mode') : t('live_api') }}
      </span>
    </div>

    <div class="grid grid-2" style="align-items: start">
      <section class="card">
        <div class="card-header"><span class="card-title">{{ t('ai_config_summary') }}</span></div>
        <div class="card-body stack">
          <template v-if="status">
            <div class="spread text-sm"><span class="muted">{{ t('ai_engine_status') }}</span><strong>{{ status.active_adapter }}</strong></div>
            <div class="spread text-sm"><span class="muted">Provider</span><strong>{{ status.provider }}</strong></div>
            <div class="spread text-sm"><span class="muted">Format</span><strong>{{ status.api_format }}</strong></div>
            <div class="spread text-sm"><span class="muted">Model</span><strong>{{ status.model }}</strong></div>
            <div class="spread text-sm"><span class="muted">Host</span><strong>{{ status.endpoint_host }}</strong></div>
            <div class="spread text-sm"><span class="muted">Timeout</span><strong>{{ status.timeout_sec }}s</strong></div>
            <div class="spread text-sm"><span class="muted">Retries</span><strong>{{ status.max_retries }}</strong></div>
            <div class="spread text-sm">
              <span class="muted">API Key</span>
              <strong>{{ status.api_key_set ? t('ai_configured') : t('ai_not_set') }}</strong>
            </div>
          </template>
          <div v-else class="alert">{{ loading ? t('loading') : t('no_result') }}</div>

          <button type="button" class="btn btn-primary" :disabled="testing" @click="test">
            <AppIcon name="sparkle" :size="15" />
            {{ testing ? t('loading') : t('settings_ai_test') }}
          </button>

          <div v-if="testResult" class="alert" :class="testResult.ok ? 'alert-accent' : 'alert-danger'">
            <strong>{{ testResult.ok ? t('ai_test_ok') : t('ai_test_fail') }}</strong>
            <div class="text-sm">{{ testResult.message }}</div>
            <div v-if="testResult.latency_ms" class="text-xs muted">{{ testResult.latency_ms }} ms</div>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header"><span class="card-title">{{ t('access_security_policy') }}</span></div>
        <div class="card-body stack-sm">
          <div class="alert"><AppIcon name="shield" :size="14" /> {{ t('admin_policy_1') }}</div>
          <div class="alert"><AppIcon name="settings" :size="14" /> {{ t('admin_policy_2') }}</div>
          <div class="alert"><AppIcon name="lock" :size="14" /> {{ t('admin_policy_3') }}</div>
        </div>
      </section>
    </div>
  </div>
</template>
