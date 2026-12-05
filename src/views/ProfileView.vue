<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { getGoals, num, publicUrl, uploadImage, upsertGoals } from '@/services/data'
import { showError, showSuccess } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'

const { t } = useI18n()
const auth = useAuthStore()

const loading = ref(true)
const saving = ref(false)
const uploading = ref(false)
const avatarInput = ref(null)
const avatarPath = ref('')

const body = ref({
  weight_kg: null,
  height_cm: null,
  age: null,
  gender: 'other',
  activity_level: 'moderate',
})

const goals = ref({
  daily_calories: 2000,
  daily_protein: 100,
  daily_carbs: 250,
  daily_fat: 65,
  daily_water_ml: 2000,
})

const genderOptions = ['male', 'female', 'other']
const activityOptions = ['sedentary', 'light', 'moderate', 'active', 'very_active']

function activityKey(level) {
  return { sedentary: 'activity_sedentary', light: 'activity_light', moderate: 'activity_moderate', active: 'activity_active', very_active: 'activity_very_active' }[level]
}

const avatarUrl = computed(() => (avatarPath.value ? publicUrl(avatarPath.value) : ''))

const initials = computed(() => (auth.displayName || 'U').trim().charAt(0).toUpperCase())

const tdee = computed(() => {
  const w = num(body.value.weight_kg)
  const h = num(body.value.height_cm)
  const a = num(body.value.age)
  if (w <= 0 || h <= 0 || a <= 0) return 0
  const base = 10 * w + 6.25 * h - 5 * a
  const offset = body.value.gender === 'male' ? 5 : body.value.gender === 'female' ? -161 : -78
  const multipliers = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 }
  const bmr = base + offset
  return Math.round(bmr * (multipliers[body.value.activity_level] || 1.55))
})

async function load() {
  if (!auth.user) return
  loading.value = true
  try {
    const g = await getGoals(auth.user.id)
    if (g) goals.value = { ...goals.value, ...g }
    const p = auth.profile
    if (p) {
      body.value = {
        weight_kg: p.weight_kg,
        height_cm: p.height_cm,
        age: p.age,
        gender: p.gender || 'other',
        activity_level: p.activity_level || 'moderate',
      }
      avatarPath.value = p.avatar_path || ''
    }
  } catch (err) {
    showError(err.message)
  } finally {
    loading.value = false
  }
}

async function onAvatar(event) {
  const file = event.target.files?.[0]
  if (!file || !auth.user) return
  uploading.value = true
  try {
    const path = await uploadImage(file, 'avatars')
    avatarPath.value = path
    await auth.saveProfile({ avatar_path: path })
    showSuccess(t('save_success'))
  } catch (err) {
    showError(err.message)
  } finally {
    uploading.value = false
  }
}

function applyTdee() {
  if (tdee.value > 0) goals.value.daily_calories = tdee.value
}

async function save() {
  if (!auth.user) return
  saving.value = true
  try {
    await auth.saveProfile({
      weight_kg: body.value.weight_kg === '' ? null : body.value.weight_kg,
      height_cm: body.value.height_cm === '' ? null : body.value.height_cm,
      age: body.value.age === '' ? null : body.value.age,
      gender: body.value.gender,
      activity_level: body.value.activity_level,
    })
    await upsertGoals(auth.user.id, {
      daily_calories: num(goals.value.daily_calories, 2000),
      daily_protein: num(goals.value.daily_protein, 100),
      daily_carbs: num(goals.value.daily_carbs, 250),
      daily_fat: num(goals.value.daily_fat, 65),
      daily_water_ml: num(goals.value.daily_water_ml, 2000),
    })
    showSuccess(t('save_success'))
  } catch (err) {
    showError(err.message)
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1>{{ t('profile_title') }}</h1>
        <p class="page-sub">{{ auth.profile?.email }}</p>
      </div>
    </div>

    <section class="card">
      <div class="card-body inline">
        <img v-if="avatarUrl" :src="avatarUrl" alt="avatar" class="avatar-preview" />
        <div v-else class="avatar-preview" style="display: grid; place-items: center; font-size: 1.5rem; font-weight: 800; color: var(--accent)">
          {{ initials }}
        </div>
        <div>
          <div class="strong">{{ auth.displayName }}</div>
          <p class="note" style="margin: 2px 0 8px">{{ t('profile_photo_hint') }}</p>
          <button type="button" class="btn btn-secondary btn-sm" :disabled="uploading" @click="avatarInput?.click()">
            <AppIcon name="upload" :size="14" />
            {{ uploading ? t('loading') : t('avatar_upload') }}
          </button>
          <input ref="avatarInput" type="file" accept="image/*" hidden @change="onAvatar" />
        </div>
      </div>
    </section>

    <div class="grid grid-2" style="align-items: start">
      <section class="card">
        <div class="card-header"><span class="card-title">{{ t('profile_body_metrics') }}</span></div>
        <div class="card-body">
          <div class="form-row">
            <div class="field">
              <label class="field-label">{{ t('weight_kg') }}</label>
              <input v-model.number="body.weight_kg" type="number" step="0.1" min="0" class="input" />
            </div>
            <div class="field">
              <label class="field-label">{{ t('height_cm') }}</label>
              <input v-model.number="body.height_cm" type="number" step="0.1" min="0" class="input" />
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label class="field-label">{{ t('age') }}</label>
              <input v-model.number="body.age" type="number" min="0" class="input" />
            </div>
            <div class="field">
              <label class="field-label">{{ t('gender') }}</label>
              <select v-model="body.gender" class="select">
                <option v-for="g in genderOptions" :key="g" :value="g">{{ t(`gender_${g}`) }}</option>
              </select>
            </div>
          </div>
          <div class="field" style="margin-bottom: 0">
            <label class="field-label">{{ t('activity_level') }}</label>
            <select v-model="body.activity_level" class="select">
              <option v-for="a in activityOptions" :key="a" :value="a">{{ t(activityKey(a)) }}</option>
            </select>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header"><span class="card-title">{{ t('profile_goals') }}</span></div>
        <div class="card-body">
          <div class="tdee-box">
            <div class="spread">
              <div>
                <div class="stat-label">{{ t('tdee_estimate') }}</div>
                <div class="stat-value">{{ tdee || '—' }} <small>kcal</small></div>
                <div class="stat-hint">{{ t('tdee_hint') }}</div>
              </div>
              <button type="button" class="btn btn-soft btn-sm" :disabled="tdee <= 0" @click="applyTdee">{{ t('apply_tdee') }}</button>
            </div>
          </div>

          <div class="field">
            <label class="field-label">{{ t('calorie_target') }} (kcal)</label>
            <input v-model.number="goals.daily_calories" type="number" min="0" class="input" />
          </div>
          <div class="form-row">
            <div class="field">
              <label class="field-label">{{ t('protein_goal') }} (g)</label>
              <input v-model.number="goals.daily_protein" type="number" min="0" class="input" />
            </div>
            <div class="field">
              <label class="field-label">{{ t('carbs_goal') }} (g)</label>
              <input v-model.number="goals.daily_carbs" type="number" min="0" class="input" />
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label class="field-label">{{ t('fat_goal') }} (g)</label>
              <input v-model.number="goals.daily_fat" type="number" min="0" class="input" />
            </div>
            <div class="field">
              <label class="field-label">{{ t('daily_water_goal') }}</label>
              <input v-model.number="goals.daily_water_ml" type="number" min="0" step="100" class="input" />
            </div>
          </div>
        </div>
      </section>
    </div>

    <button type="button" class="btn btn-primary" style="align-self: flex-start" :disabled="saving" @click="save">
      <AppIcon name="check" :size="16" />
      {{ saving ? t('loading') : t('save_profile') }}
    </button>
  </div>
</template>

<style scoped>
.tdee-box {
  background: var(--pale);
  border: 1px solid var(--pale-2);
  border-radius: var(--radius);
  padding: 14px 16px;
  margin-bottom: 16px;
}

.tdee-box .stat-value { color: var(--navy); }
</style>
