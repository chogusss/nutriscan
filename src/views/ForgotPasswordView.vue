<script setup>
import { ref } from 'vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { showError } from '@/lib/toast'
import AuthLayout from '@/components/AuthLayout.vue'
import ToastHost from '@/components/ToastHost.vue'
import AppIcon from '@/components/AppIcon.vue'

const { t } = useI18n()
const auth = useAuthStore()

const email = ref('')
const submitting = ref(false)
const error = ref('')
const sent = ref(false)

async function submit() {
  error.value = ''
  if (!email.value.trim()) {
    error.value = t('generic_error')
    return
  }
  submitting.value = true
  try {
    await auth.requestPasswordReset(email.value)
    sent.value = true
  } catch (err) {
    error.value = err.message
    showError(err.message)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AuthLayout>
    <h1 style="font-size: 1.35rem; margin-bottom: 4px">{{ t('forgot_title') }}</h1>
    <p class="page-sub" style="margin-bottom: 20px">{{ t('forgot_subtitle') }}</p>

    <div v-if="sent" class="alert alert-accent" style="margin-bottom: 16px">
      <AppIcon name="mail" :size="15" /> {{ t('reset_link_sent') }}
    </div>

    <form v-else @submit.prevent="submit">
      <div class="field">
        <label class="field-label" for="email">{{ t('email') }}</label>
        <input id="email" v-model="email" type="email" class="input" autocomplete="email" required />
      </div>

      <p v-if="error" class="alert alert-danger" style="margin-bottom: 14px">{{ error }}</p>

      <button type="submit" class="btn btn-primary btn-block" :disabled="submitting">
        <AppIcon name="mail" :size="16" />
        {{ submitting ? t('loading') : t('send_reset_link') }}
      </button>
    </form>

    <p class="note" style="text-align: center; margin: 18px 0 0">
      <RouterLink :to="{ name: 'login' }">{{ t('back_to_login') }}</RouterLink>
    </p>
  </AuthLayout>
  <ToastHost />
</template>
