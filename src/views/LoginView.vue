<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { showError } from '@/lib/toast'
import AuthLayout from '@/components/AuthLayout.vue'
import ToastHost from '@/components/ToastHost.vue'

const { t } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const submitting = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  if (!email.value.trim() || !password.value) {
    error.value = t('generic_error')
    return
  }
  submitting.value = true
  try {
    await auth.login(email.value, password.value)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : null
    router.push(redirect || { name: 'dashboard' })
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
    <h1 style="font-size: 1.35rem; margin-bottom: 4px">{{ t('login_title') }}</h1>
    <p class="page-sub" style="margin-bottom: 20px">{{ t('login_subtitle') }}</p>

    <form @submit.prevent="submit">
      <div class="field">
        <label class="field-label" for="email">{{ t('email') }}</label>
        <input id="email" v-model="email" type="email" class="input" autocomplete="email" required />
      </div>
      <div class="field">
        <label class="field-label" for="password">{{ t('password') }}</label>
        <input
          id="password"
          v-model="password"
          type="password"
          class="input"
          autocomplete="current-password"
          required
        />
      </div>

      <div class="spread" style="margin-bottom: 14px">
        <label class="checkbox-row"><input type="checkbox" /> {{ t('remember_me') }}</label>
        <RouterLink :to="{ name: 'forgot-password' }" class="text-sm strong">{{ t('forgot_password') }}</RouterLink>
      </div>

      <p v-if="error" class="alert alert-danger" style="margin-bottom: 14px">{{ error }}</p>

      <button type="submit" class="btn btn-primary btn-block" :disabled="submitting">
        {{ submitting ? t('loading') : t('login_btn') }}
      </button>
    </form>

    <p class="note" style="text-align: center; margin: 18px 0 0">
      {{ t('no_account') }}
      <RouterLink :to="{ name: 'register' }">{{ t('register_link') }}</RouterLink>
    </p>
    <p class="note" style="text-align: center; margin: 6px 0 0">
      <RouterLink :to="{ name: 'welcome' }">{{ t('back_to_welcome') }}</RouterLink>
    </p>
  </AuthLayout>
  <ToastHost />
</template>
