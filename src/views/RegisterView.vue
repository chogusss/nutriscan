<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { showError, showSuccess } from '@/lib/toast'
import LangSwitch from '@/components/LangSwitch.vue'
import ToastHost from '@/components/ToastHost.vue'
import AppIcon from '@/components/AppIcon.vue'

const { t } = useI18n()
const auth = useAuthStore()
const router = useRouter()

const name = ref('')
const email = ref('')
const password = ref('')
const confirm = ref('')
const submitting = ref(false)
const error = ref('')
const confirmMessage = ref('')

async function submit() {
  error.value = ''
  confirmMessage.value = ''
  if (password.value.length < 6) {
    error.value = t('password') + ' ≥ 6'
    return
  }
  if (password.value !== confirm.value) {
    error.value = t('confirm_password')
    return
  }
  submitting.value = true
  try {
    const result = await auth.register(name.value, email.value, password.value)
    if (result.needsConfirmation) {
      confirmMessage.value = t('email_confirm_hint')
      return
    }
    showSuccess(t('save_success'))
    router.push({ name: 'dashboard' })
  } catch (err) {
    error.value = err.message
    showError(err.message)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="auth-shell">
    <div class="auth-card">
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

      <h1 style="font-size: 1.35rem; margin-bottom: 4px">{{ t('register_title') }}</h1>
      <p class="page-sub" style="margin-bottom: 20px">{{ t('register_subtitle') }}</p>

      <div v-if="confirmMessage" class="alert alert-accent" style="margin-bottom: 16px">
        <AppIcon name="info" :size="15" /> {{ confirmMessage }}
      </div>

      <form @submit.prevent="submit">
        <div class="field">
          <label class="field-label" for="name">{{ t('full_name') }}</label>
          <input id="name" v-model="name" type="text" class="input" autocomplete="name" required />
        </div>
        <div class="field">
          <label class="field-label" for="email">{{ t('email') }}</label>
          <input id="email" v-model="email" type="email" class="input" autocomplete="email" required />
        </div>
        <div class="form-row">
          <div class="field">
            <label class="field-label" for="password">{{ t('password') }}</label>
            <input id="password" v-model="password" type="password" class="input" autocomplete="new-password" required />
          </div>
          <div class="field">
            <label class="field-label" for="confirm">{{ t('confirm_password') }}</label>
            <input id="confirm" v-model="confirm" type="password" class="input" autocomplete="new-password" required />
          </div>
        </div>

        <p v-if="error" class="alert alert-danger" style="margin-bottom: 14px">{{ error }}</p>

        <button type="submit" class="btn btn-primary btn-block" :disabled="submitting">
          {{ submitting ? t('loading') : t('register_btn') }}
        </button>
      </form>

      <p class="note" style="text-align: center; margin: 18px 0 0">
        {{ t('have_account') }}
        <RouterLink :to="{ name: 'login' }">{{ t('login_link') }}</RouterLink>
      </p>
    </div>
    <ToastHost />
  </div>
</template>
