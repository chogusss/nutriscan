<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { showError, showSuccess } from '@/lib/toast'
import { supabase } from '@/lib/supabase'
import AuthLayout from '@/components/AuthLayout.vue'
import ToastHost from '@/components/ToastHost.vue'
import AppIcon from '@/components/AppIcon.vue'

const { t } = useI18n()
const auth = useAuthStore()
const router = useRouter()

const name = ref('')
const email = ref('')
const password = ref('')
const confirm = ref('')
const showPassword = ref(false)
const showConfirm = ref(false)
const submitting = ref(false)
const googleLoading = ref(false)
const error = ref('')
const confirmMessage = ref('')

async function submit() {
  error.value = ''
  confirmMessage.value = ''
  if (!name.value.trim()) {
    error.value = t('full_name') + ' is required'
    return
  }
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

async function loginWithGoogle() {
  googleLoading.value = true
  try {
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/app`,
      },
    })
    if (err) throw new Error(err.message)
  } catch (err) {
    showError(err.message)
    googleLoading.value = false
  }
}
</script>

<template>
  <AuthLayout>
    <div class="auth-form-header">
      <h1>{{ t('register_title') }}</h1>
      <p class="page-sub">{{ t('register_subtitle') }}</p>
    </div>

    <!-- Email confirmation state -->
    <div v-if="confirmMessage" class="alert alert-accent" style="margin-bottom: 20px">
      <AppIcon name="mail" :size="16" />
      <span>{{ confirmMessage }}</span>
    </div>

    <!-- Google OAuth -->
    <button
      type="button"
      class="btn btn-google btn-block"
      :disabled="googleLoading"
      @click="loginWithGoogle"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
      </svg>
      {{ googleLoading ? t('loading') : 'Continue with Google' }}
    </button>

    <div class="auth-divider">
      <span>{{ t('or') || 'or sign up with email' }}</span>
    </div>

    <form @submit.prevent="submit">
      <div class="field">
        <label class="field-label" for="name">{{ t('full_name') }}</label>
        <input
          id="name"
          v-model="name"
          type="text"
          class="input"
          autocomplete="name"
          :placeholder="t('full_name_placeholder') || 'Your full name'"
          required
        />
      </div>

      <div class="field">
        <label class="field-label" for="email">{{ t('email') }}</label>
        <input
          id="email"
          v-model="email"
          type="email"
          class="input"
          autocomplete="email"
          :placeholder="t('email_placeholder') || 'you@example.com'"
          required
        />
      </div>

      <div class="form-row">
        <div class="field" style="margin-bottom: 0">
          <label class="field-label" for="password">{{ t('password') }}</label>
          <div class="input-wrap">
            <input
              id="password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              class="input input-with-action"
              autocomplete="new-password"
              placeholder="Min. 6 characters"
              required
            />
            <button type="button" class="input-action" @click="showPassword = !showPassword">
              <AppIcon :name="showPassword ? 'eye' : 'lock'" :size="14" />
            </button>
          </div>
        </div>
        <div class="field" style="margin-bottom: 0">
          <label class="field-label" for="confirm">{{ t('confirm_password') }}</label>
          <div class="input-wrap">
            <input
              id="confirm"
              v-model="confirm"
              :type="showConfirm ? 'text' : 'password'"
              class="input input-with-action"
              autocomplete="new-password"
              :placeholder="t('confirm_password')"
              required
            />
            <button type="button" class="input-action" @click="showConfirm = !showConfirm">
              <AppIcon :name="showConfirm ? 'eye' : 'lock'" :size="14" />
            </button>
          </div>
        </div>
      </div>

      <p v-if="error" class="alert alert-danger" style="margin: 14px 0">
        <AppIcon name="x" :size="14" /> {{ error }}
      </p>

      <button type="submit" class="btn btn-primary btn-block" style="margin-top: 16px" :disabled="submitting">
        <AppIcon v-if="!submitting" name="check" :size="16" />
        <span v-if="submitting" class="btn-spinner" />
        {{ submitting ? t('loading') : t('register_btn') }}
      </button>
    </form>

    <p class="auth-footer-note">
      {{ t('have_account') }}
      <RouterLink :to="{ name: 'login' }" style="color: var(--green); font-weight: 700">
        {{ t('login_link') }}
      </RouterLink>
    </p>
  </AuthLayout>
  <ToastHost />
</template>

<style scoped>
.auth-form-header {
  margin-bottom: 20px;
}

.auth-form-header h1 {
  font-size: 1.5rem;
  margin-bottom: 4px;
}

.input-wrap {
  position: relative;
}

.input-with-action {
  padding-right: 42px;
}

.input-action {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  border: none;
  background: none;
  color: var(--muted);
  cursor: pointer;
  display: grid;
  place-items: center;
  padding: 4px;
  transition: color 0.15s;
}

.input-action:hover {
  color: var(--text);
}

.btn-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}

.auth-footer-note {
  text-align: center;
  margin-top: 16px;
  font-size: 0.875rem;
  color: var(--text-soft);
  margin-bottom: 0;
}
</style>
