<script setup>
import { computed, onMounted, ref } from 'vue'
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
const reminder = ref(null)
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
      r || { is_enabled: true, interval_minutes: 60, start_time: '08:00', end_time: '21:00' }
  } catch (err) {
    showError(err.message)
  } finally {
    loading.value = false
  }
}

async function add(amount, note = null) {
  if (!auth.user || !amount) return
  try {
    const row = await addWaterLog(auth.user.id, Number(amount), note)
    logs.value.unshift(row)
    showSuccess(`+${amount} ml`)
  } catch (err) {
    showError(err.message)
  }
}

function addCustom() {
  if (!customAmount.value) return
  add(customAmount.value, customNote.value.trim() || null)
  customNote.value = ''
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
  if (!auth.user) return
  savingReminder.value = true
  try {
    const payload = {
      is_enabled: !!reminder.value.is_enabled,
      interval_minutes: num(reminder.value.interval_minutes, 60),
      start_time: hhmm(reminder.value.start_time) || '08:00',
      end_time: hhmm(reminder.value.end_time) || '21:00',
    }
    reminder.value = await saveReminder(auth.user.id, payload)
    startScheduler(reminder.value)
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

onMounted(load)
</script>

<template>
  <div class="page">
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

    <section class="card">
      <div class="card-body">
        <div class="spread" style="margin-bottom: 10px">
          <div>
            <div class="stat-label">{{ t('water_intake') }}</div>
            <div class="stat-value">{{ consumed.toLocaleString() }} <small>/ {{ target.toLocaleString() }} ml</small></div>
          </div>
          <AppIcon name="droplet" :size="34" />
        </div>
        <div class="progress" style="height: 12px">
          <div class="progress-bar" :style="{ width: `${percent}%` }" />
        </div>

        <div class="inline" style="margin-top: 16px">
          <button v-for="amt in quickAmounts" :key="amt" type="button" class="btn btn-soft" @click="add(amt)">
            +{{ amt }} ml
          </button>
        </div>

        <div class="form-row" style="margin-top: 14px">
          <div class="field" style="margin: 0">
            <label class="field-label">{{ t('water_custom_amount') }}</label>
            <input v-model.number="customAmount" type="number" min="50" step="50" class="input" :placeholder="t('custom_amount_placeholder')" />
          </div>
          <div class="field" style="margin: 0">
            <label class="field-label">{{ t('water_note') }}</label>
            <input v-model="customNote" class="input" />
          </div>
        </div>
        <button type="button" class="btn btn-primary" style="margin-top: 12px" @click="addCustom">
          <AppIcon name="plus" :size="15" /> {{ t('add') }}
        </button>
      </div>
    </section>

    <div class="grid grid-2" style="align-items: start">
      <section class="card">
        <div class="card-header"><span class="card-title">{{ t('water_history') }}</span></div>
        <div v-if="logs.length === 0" class="empty">{{ t('no_water_logs') }}</div>
        <div v-else class="row-list">
          <div v-for="row in logs" :key="row.id" class="row">
            <div class="row-thumb"><AppIcon name="droplet" :size="17" /></div>
            <div class="row-main">
              <div class="row-title">{{ row.amount_ml }} ml</div>
              <div class="row-sub">{{ formatTime(row.logged_at, lang) }}<template v-if="row.note"> · {{ row.note }}</template></div>
            </div>
            <button type="button" class="btn btn-danger btn-sm" @click="remove(row)"><AppIcon name="trash" :size="14" /></button>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header"><span class="card-title">{{ t('water_reminder_title') }}</span></div>
        <div class="card-body">
          <label class="checkbox-row" style="margin-bottom: 14px">
            <input v-model="reminder.is_enabled" type="checkbox" />
            {{ t('water_reminder_enable') }}
          </label>

          <div class="form-row">
            <div class="field">
              <label class="field-label">{{ t('water_reminder_interval') }}</label>
              <input v-model.number="reminder.interval_minutes" type="number" min="15" step="5" class="input" />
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

          <p class="note" style="margin-bottom: 14px">
            <AppIcon name="info" :size="13" /> {{ t('water_notif_limitation') }}
          </p>

          <div class="inline">
            <button type="button" class="btn btn-secondary btn-sm" @click="enableNotifications">
              <AppIcon name="bell" :size="14" /> {{ t('water_browser_notif') }}
            </button>
            <button type="button" class="btn btn-soft btn-sm" @click="triggerReminder">
              <AppIcon name="bell" :size="14" /> {{ t('test_reminder') }}
            </button>
          </div>

          <button type="button" class="btn btn-primary btn-block" style="margin-top: 14px" :disabled="savingReminder" @click="saveReminderConfig">
            {{ savingReminder ? t('loading') : t('save_settings') }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.row-thumb {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  background: var(--accent-soft);
  color: var(--accent);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
</style>
