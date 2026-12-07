<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { addWaterLog, deleteWaterLog, getGoals, getReminder, listWaterLogsByDate, num, saveReminder, todayYmd } from '@/services/data'
import { showError, showSuccess } from '@/lib/toast'
import { formatTime, hhmm } from '@/lib/datetime'
import {
  requestNotificationPermission,
  startScheduler,
  stopScheduler,
  triggerReminder,
} from '@/lib/water-reminder'
import AppIcon from '@/components/AppIcon.vue'

const { t, lang } = useI18n()
const auth = useAuthStore()

const logs = ref([])
const goals = ref(null)
const reminder = ref({ is_enabled: false, interval_minutes: 60, start_time: '08:00', end_time: '21:00' })
const reminderAvailable = ref(false)
const adding = ref(false)
const customAmount = ref(250)
const customNote = ref('')
const loading = ref(true)
const savingReminder = ref(false)

const target = computed(() => Math.max(250, num(goals.value?.daily_water_ml, 2000)))
const consumed = computed(() => logs.value.reduce((sum, l) => sum + num(l.amount_ml), 0))
const percent = computed(() => Math.min(100, Math.round((consumed.value / target.value) * 100)))

const quickAmounts = [150, 250, 400, 500]

async function load() {
  if (!auth.user) return
  loading.value = true
  try {
    const [waterLogs, g, r] = await Promise.all([
      listWaterLogsByDate(auth.user.id, todayYmd()),
      getGoals(auth.user.id),
      getReminder(auth.user.id),
    ])
    logs.value = waterLogs
    goals.value = g
    reminder.value =
      r || { is_enabled: false, interval_minutes: 60, start_time: '08:00', end_time: '21:00' }
    reminder.value.start_time = hhmm(reminder.value.start_time)
    reminder.value.end_time = hhmm(reminder.value.end_time)
    reminderAvailable.value = true
  } catch (err) {
    showError(err.message)
  } finally {
    loading.value = false
  }
}

async function add(amount, note = null) {
  if (!auth.user || adding.value || loading.value) return false
  const ml = Number(amount)
  if (!Number.isInteger(ml) || ml < 1 || ml > 5000) {
    showError(lang.value === 'en' ? 'Enter a valid amount between 1 and 5000 ml.' : 'Masukkan volume yang valid antara 1 dan 5000 ml.')
    return false
  }
  adding.value = true
  try {
    const row = await addWaterLog(auth.user.id, ml, note ? String(note).slice(0, 500) : null)
    if (!row) throw new Error('Water record could not be saved.')
    logs.value.unshift(row)
    showSuccess(`+${ml} ml`)
    return true
  } catch (err) {
    showError(err.message)
    return false
  } finally {
    adding.value = false
  }
}

async function addCustom() {
  if (await add(customAmount.value, customNote.value.trim() || null)) customNote.value = ''
}

async function remove(row) {
  if (!auth.user) return
  try {
    await deleteWaterLog(row.id, auth.user.id)
    logs.value = logs.value.filter((l) => l.id !== row.id)
  } catch (err) {
    showError(err.message)
  }
}

async function saveReminderConfig() {
  if (!auth.user || savingReminder.value || !reminderAvailable.value) return
  const interval = Number(reminder.value.interval_minutes)
  const start = hhmm(reminder.value.start_time)
  const end = hhmm(reminder.value.end_time)
  const validTime = value => /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)
  if (!Number.isInteger(interval) || interval < 15 || interval > 1440 || !validTime(start) || !validTime(end) || start === end) {
    showError(lang.value === 'en' ? 'Check the reminder interval and time window.' : 'Periksa interval dan rentang waktu pengingat.')
    return
  }
  savingReminder.value = true
  try {
    const payload = {
      is_enabled: !!reminder.value.is_enabled,
      interval_minutes: num(reminder.value.interval_minutes, 60),
      start_time: hhmm(reminder.value.start_time) || '08:00',
      end_time: hhmm(reminder.value.end_time) || '21:00',
    }
    reminder.value = await saveReminder(auth.user.id, payload)
    reminder.value.start_time = hhmm(reminder.value.start_time)
    reminder.value.end_time = hhmm(reminder.value.end_time)
    window.dispatchEvent(new Event('nutriscan:reminders-updated'))
    showSuccess(t('save_success'))
  } catch (err) {
    showError(err.message)
  } finally {
    savingReminder.value = false
  }
}

async function enableNotifications() {
  const result = await requestNotificationPermission()
  if (result === 'granted') showSuccess(t('water_browser_notif'))
}

onMounted(() => {
  load()
  window.addEventListener('nutriscan:water-updated', load)
})
onUnmounted(() => window.removeEventListener('nutriscan:water-updated', load))
</script>

<template>
  <div class="page">

    <!-- Header -->
    <div class="page-header">
      <div>
        <h1>{{ t('water_title') }}</h1>
        <p class="page-sub">{{ t('water_subtitle') }}</p>
      </div>
      <span class="badge badge-accent">
        <AppIcon name="droplet" :size="13" />
        {{ percent }}% {{ t('water_percent_of_target') }}
      </span>
    </div>

    <!-- Hero water progress card -->
    <div class="water-hero-card">
      <div class="water-hero-left">
        <div class="water-hero-icon">
          <AppIcon name="droplet" :size="28" />
        </div>
        <div>
          <div class="water-hero-amount">{{ consumed.toLocaleString() }} <span>ml</span></div>
          <div class="water-hero-target">{{ t('of_target') }} {{ target.toLocaleString() }} ml</div>
        </div>
      </div>
      <!-- Circular progress -->
      <div class="water-hero-ring">
        <svg width="80" height="80" viewBox="0 0 80 80">
          <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="6" />
          <circle
            cx="40" cy="40" r="34"
            fill="none" stroke="white" stroke-width="6"
            stroke-linecap="round"
            :stroke-dasharray="`${percent * 2.136} 213.6`"
            stroke-dashoffset="53.4"
            transform="rotate(-90 40 40)"
          />
          <text x="40" y="44" text-anchor="middle" font-size="14" font-weight="800" fill="white">
            {{ percent }}%
          </text>
        </svg>
      </div>
    </div>

    <!-- Progress bar + quick buttons -->
    <div class="card">
      <div class="card-body">
        <div class="progress" style="height: 10px; margin-bottom: 18px">
          <div class="progress-bar" :style="{ width: `${percent}%`, background: '#3a8fc4' }" />
        </div>

        <!-- Quick amounts -->
        <p class="field-label" style="margin-bottom: 10px">{{ t('water_custom_amount') }}</p>
        <div class="water-quick-grid">
          <button
            v-for="amt in quickAmounts"
            :key="amt"
            type="button"
            class="water-quick-btn"
            :disabled="adding || loading"
            @click="add(amt)"
          >
            <span class="water-quick-icon"><AppIcon name="droplet" :size="16" /></span>
            <span class="water-quick-label">+{{ amt }}</span>
            <span class="water-quick-unit">ml</span>
          </button>
        </div>

        <!-- Custom amount -->
        <div class="form-row" style="margin-top: 16px">
          <div class="field" style="margin: 0">
            <label class="field-label">{{ t('water_custom_amount') }}</label>
            <input
              v-model.number="customAmount"
              type="number"
              min="1"
              max="5000"
              step="1"
              class="input"
              :placeholder="t('custom_amount_placeholder')"
            />
          </div>
          <div class="field" style="margin: 0">
            <label class="field-label">{{ t('water_note') }}</label>
            <input v-model="customNote" class="input" />
          </div>
        </div>
        <button type="button" class="btn btn-primary" style="margin-top: 12px" :disabled="adding || loading" @click="addCustom">
          <AppIcon name="plus" :size="15" /> {{ t('add') }}
        </button>
      </div>
    </div>

    <!-- History + Reminder -->
    <div class="grid grid-2" style="align-items: start">

      <!-- History -->
      <section class="card">
        <div class="card-header">
          <span class="card-title">{{ t('water_history') }}</span>
          <span class="badge">{{ logs.length }}</span>
        </div>
        <div v-if="logs.length === 0" class="empty" style="padding: 32px 20px">
          <div class="water-empty-icon"><AppIcon name="droplet" :size="28" /></div>
          <p style="margin: 0">{{ t('no_water_logs') }}</p>
        </div>
        <div v-else class="row-list">
          <div v-for="row in logs" :key="row.id" class="row">
            <div class="water-log-thumb">
              <AppIcon name="droplet" :size="16" />
            </div>
            <div class="row-main">
              <div class="row-title">{{ row.amount_ml }} ml</div>
              <div class="row-sub">
                {{ formatTime(row.logged_at, lang) }}
                <template v-if="row.note"> · {{ row.note }}</template>
              </div>
            </div>
            <button type="button" class="btn btn-danger btn-sm" @click="remove(row)">
              <AppIcon name="trash" :size="13" />
            </button>
          </div>
        </div>
      </section>

      <!-- Reminder config -->
      <section class="card">
        <div class="card-header">
          <span class="card-title">{{ t('water_reminder_title') }}</span>
          <span
            class="badge"
            :class="reminder.is_enabled ? 'badge-accent' : ''"
          >
            {{ reminder.is_enabled ? 'ON' : 'OFF' }}
          </span>
        </div>
        <div class="card-body">
          <label class="checkbox-row" style="margin-bottom: 16px">
            <input v-model="reminder.is_enabled" type="checkbox" />
            {{ t('water_reminder_enable') }}
          </label>

          <div class="form-row">
            <div class="field">
              <label class="field-label">{{ t('water_reminder_interval') }}</label>
              <input
                v-model.number="reminder.interval_minutes"
                type="number"
                min="15"
                max="1440"
                step="1"
                class="input"
              />
            </div>
            <div class="field">
              <label class="field-label">{{ t('water_reminder_start') }}</label>
              <input v-model="reminder.start_time" type="time" class="input" />
            </div>
          </div>
          <div class="field">
            <label class="field-label">{{ t('water_reminder_end') }}</label>
            <input v-model="reminder.end_time" type="time" class="input" />
          </div>

          <div class="alert" style="margin-bottom: 14px">
            <AppIcon name="info" :size="13" /> {{ t('water_notif_limitation') }}
          </div>

          <div class="inline" style="margin-bottom: 14px">
            <button type="button" class="btn btn-secondary btn-sm" @click="enableNotifications">
              <AppIcon name="bell" :size="14" /> {{ t('water_browser_notif') }}
            </button>
            <button type="button" class="btn btn-soft btn-sm" @click="triggerReminder()">
              <AppIcon name="sparkle" :size="14" /> {{ t('test_reminder') }}
            </button>
          </div>

          <button
            type="button"
            class="btn btn-primary btn-block"
            :disabled="savingReminder || !reminderAvailable"
            @click="saveReminderConfig"
          >
            <AppIcon name="check" :size="15" />
            {{ savingReminder ? t('loading') : t('save_settings') }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* Hero card */
.water-hero-card {
  background: linear-gradient(135deg, #0369a1 0%, #0284c7 100%);
  border-radius: 20px;
  padding: 22px 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  box-shadow: 0 6px 18px rgba(3, 105, 161, 0.14);
}

.water-hero-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.water-hero-icon {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.2);
  display: grid;
  place-items: center;
  color: white;
  flex-shrink: 0;
}

.water-hero-amount {
  font-family: var(--font-display);
  font-size: 2rem;
  font-weight: 800;
  color: white;
  line-height: 1;
  letter-spacing: -0.02em;
}

.water-hero-amount span {
  font-size: 1rem;
  font-weight: 600;
  opacity: 0.75;
  margin-left: 2px;
}

.water-hero-target {
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 4px;
  font-weight: 500;
}

/* Quick amount grid */
.water-quick-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

.water-quick-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 14px 8px;
  border-radius: 14px;
  background: var(--pale);
  border: 1.5px solid var(--border);
  cursor: pointer;
  transition: background 0.15s, transform 0.15s, box-shadow 0.15s;
  font-family: inherit;
}

.water-quick-btn:hover {
  background: var(--navy-gradient);
  border-color: transparent;
  transform: translateY(-2px);
  box-shadow: var(--shadow-navy);
}

.water-quick-btn:hover .water-quick-icon,
.water-quick-btn:hover .water-quick-label,
.water-quick-btn:hover .water-quick-unit {
  color: white;
}

.water-quick-icon {
  color: var(--navy);
  transition: color 0.15s;
}

.water-quick-label {
  font-weight: 800;
  font-size: 0.95rem;
  color: var(--text);
  font-family: var(--font-display);
  transition: color 0.15s;
}

.water-quick-unit {
  font-size: 0.68rem;
  color: var(--muted);
  font-weight: 600;
  transition: color 0.15s;
}

/* Log thumb */
.water-log-thumb {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: #d8eef9;
  color: #2a7fa5;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

[data-theme='dark'] .water-log-thumb {
  background: #0e2535;
  color: #5aace0;
}

/* Empty */
.water-empty-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #d8eef9;
  color: #2a7fa5;
  display: grid;
  place-items: center;
}

@media (max-width: 560px) {
  .water-quick-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
/* Responsive feature layout */
@media screen and (max-width:767px){.water-quick-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.water-quick-grid>*{min-width:0;max-width:100%}}
</style>
