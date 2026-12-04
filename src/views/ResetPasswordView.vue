<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { showError, showSuccess } from '@/lib/toast'
import AuthLayout from '@/components/AuthLayout.vue'
import ToastHost from '@/components/ToastHost.vue'

const { t } = useI18n()
const auth = useAuthStore()
const router = useRouter()

const password = ref('')
const confirm = ref('')
const submitting = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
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
    await auth.updatePassword(password.value)
    showSuccess(t('reset_success'))
    router.push({ name: 'login' })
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
    <h1 style="font-size: 1.35rem; margin-bottom: 4px">{{ t('reset_title') }}</h1>
    <p class="page-sub" style="margin-bottom: 20px">{{ t('reset_subtitle') }}</p>

    <form @submit.prevent="submit">
      <div class="field">
        <label class="field-label" for="new-password">{{ t('new_password') }}</label>
        <input id="new-password" v-model="password" type="password" class="input" autocomplete="new-password" required />
      </div>
      <div class="field">
        <label class="field-label" for="confirm-password">{{ t('confirm_password') }}</label>
        <input id="confirm-password" v-model="confirm" type="password" class="input" autocomplete="new-password" required />
      </div>

      <p v-if="error" class="alert alert-danger" style="margin-bottom: 14px">{{ error }}</p>

      <button type="submit" class="btn btn-primary btn-block" :disabled="submitting">
        {{ submitting ? t('loading') : t('update_password') }}
      </button>
    </form>

    <p class="note" style="text-align: center; margin: 18px 0 0">
      <RouterLink :to="{ name: 'login' }">{{ t('back_to_login') }}</RouterLink>
    </p>
  </AuthLayout>
  <ToastHost />
</template>
