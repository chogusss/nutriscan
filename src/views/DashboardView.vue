<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import {
  addWaterLog,
  foodTotalsByDay,
  getGoals,
  listFoodLogsByDate,
  listWaterLogsByDate,
  localYmd,
  num,
  publicUrl,
  todayYmd,
} from '@/services/data'
import { showError, showSuccess } from '@/lib/toast'
import { addDays, formatDayLabel, formatTime, ymdToDate } from '@/lib/datetime'
import AppIcon from '@/components/AppIcon.vue'
import DonutChart from '@/components/DonutChart.vue'
import BarChart from '@/components/BarChart.vue'
import Mascot from '@/components/Mascot.vue'
import NatureScene from '@/components/NatureScene.vue'
import EmptyPlate from '@/components/EmptyPlate.vue'

const { t, lang } = useI18n()
const auth = useAuthStore()

const loading = ref(true)
const logs = ref([])
const goals = ref(null)
const waterMl = ref(0)
const weekMap = ref({})

const mealTypes = ['breakfast', 'lunch', 'dinner', 'snack']
const COLORS = {
  protein: '#22a06b',
  carbs: '#2a7fa5',
  fat: '#e98578',
  calories: '#e98578',
  sage: '#a8c9b5',
}

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (lang.value === 'en') {
    if (hour < 12) return t('greeting_morning')
    if (hour < 17) return t('greeting_afternoon')
    return t('greeting_evening')
  }
  if (hour < 11) return t('greeting_morning')
  if (hour < 15) return t('greeting_afternoon')
  if (hour < 19) return t('greeting_evening')
  return t('greeting_night')
})

const firstName = computed(() => (auth.displayName || 'User').trim().split(' ')[0])

const totals = computed(() => {
  const acc = { calories: 0, protein: 0, carbohydrates: 0, fat: 0 }
  for (const l of logs.value) {
    acc.calories += num(l.calories)
    acc.protein += num(l.protein)
    acc.carbohydrates += num(l.carbohydrates)
    acc.fat += num(l.fat)
  }
  return acc
})

const targets = computed(() => ({
  calories: num(goals.value?.daily_calories, 2000),
  protein: num(goals.value?.daily_protein, 100),
  carbohydrates: num(goals.value?.daily_carbs, 250),
  fat: num(goals.value?.daily_fat, 65),
}))

function percent(value, target) {
  return target > 0 ? Math.round((value / target) * 100) : 0
}

const calTarget = computed(() => targets.value.calories)
const calRemaining = computed(() => calTarget.value - totals.value.calories)
const calPercent = computed(() => percent(totals.value.calories, calTarget.value))

const waterTarget = computed(() => Math.max(250, num(goals.value?.daily_water_ml, 2000)))
const waterPercent = computed(() => Math.min(100, percent(waterMl.value, waterTarget.value)))

const macroSegments = computed(() => {
  const p = totals.value.protein * 4
  const c = totals.value.carbohydrates * 4
  const f = totals.value.fat * 9
  if (p + c + f <= 0) return []
  return [
    { label: t('protein'), value: p, color: COLORS.protein },
    { label: t('carbohydrates'), value: c, color: COLORS.carbs },
    { label: t('fat'), value: f, color: COLORS.fat },
  ]
})

const mealGroups = computed(() =>
  mealTypes
    .map((m) => ({ type: m, items: logs.value.filter((l) => l.meal_type === m) }))
    .filter((g) => g.items.length > 0)
)

function mealCalories(items) {
  return Math.round(items.reduce((sum, i) => sum + num(i.calories), 0))
}

const caloriePoints = computed(() => {
  const list = []
  const today = new Date()
  for (let i = 6; i >= 0; i -= 1) {
    const d = addDays(today, -i)
    const ymd = localYmd(d)
    list.push({
      label: formatDayLabel(ymd, lang.value),
      value: Math.round(weekMap.value[ymd]?.calories || 0),
    })
  }
  return list
})

const insight = computed(() => {
  if (logs.value.length === 0) return t('insight_no_data')
  if (totals.value.calories > calTarget.value) return t('insight_high_cal')
  if (targets.value.protein > 0 && totals.value.protein < targets.value.protein * 0.6)
    return t('insight_low_protein')
  if (waterMl.value < waterTarget.value * 0.5) return t('insight_low_water')
  return t('insight_balanced')
})

function thumb(row) {
  return row.image_path ? publicUrl(row.image_path) : ''
}

const todayLabel = computed(() =>
  new Date().toLocaleDateString(lang.value === 'en' ? 'en-GB' : 'id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
)

// Mini calendar
const calendarNow = ref(new Date())
const calendarYear = computed(() => calendarNow.value.getFullYear())
const calendarMonth = computed(() => calendarNow.value.getMonth())
const calendarMonthLabel = computed(() =>
  calendarNow.value.toLocaleDateString(lang.value === 'en' ? 'en-US' : 'id-ID', {
    month: 'long',
    year: 'numeric',
  })
)
const calendarDays = computed(() => {
  const year = calendarYear.value
  const month = calendarMonth.value
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const today = new Date()
  const todayNum = today.getDate()
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month
  const cells = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    cells.push({
      day: d,
      isToday: isCurrentMonth && d === todayNum,
      hasData: !!(weekMap.value[ymd]?.calories > 0),
    })
  }
  return cells
})
const dayLabels = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function prevMonth() {
  const d = new Date(calendarNow.value)
  d.setMonth(d.getMonth() - 1)
  calendarNow.value = d
}
function nextMonth() {
  const d = new Date(calendarNow.value)
  d.setMonth(d.getMonth() + 1)
  calendarNow.value = d
}

async function load() {
  if (!auth.user) return
  loading.value = true
  try {
    const today = todayYmd()
    const start = localYmd(addDays(ymdToDate(today), -6))
    const [g, todayLogs, waterLogs, week] = await Promise.all([
      getGoals(auth.user.id),
      listFoodLogsByDate(auth.user.id, today),
      listWaterLogsByDate(auth.user.id, today),
      foodTotalsByDay(auth.user.id, start, today),
    ])
    goals.value = g
    logs.value = todayLogs
    waterMl.value = waterLogs.reduce((sum, w) => sum + num(w.amount_ml), 0)
    weekMap.value = week
  } catch (err) {
    showError(err.message)
  } finally {
    loading.value = false
  }
}

async function quickWater() {
  if (!auth.user) return
  try {
    await addWaterLog(auth.user.id, 250, 'Quick add from Dashboard')
    waterMl.value += 250
    showSuccess('+250 ml')
  } catch (err) {
    showError(err.message)
  }
}

onMounted(load)
</script>

<template>
  <div class="page">

    <!-- ============================================== MAIN 3-COLUMN GRID -->
    <div class="dash-layout">

      <!-- ==================== LEFT COLUMN -->
      <div class="dash-col-left">

        <!-- Hero Challenge Card (green, ref 1 left card) -->
        <div class="hero-challenge-card">
          <div class="hero-challenge-bg">
            <NatureScene height="100%" :showMascot="false" />
          </div>
          <div class="hero-challenge-overlay" />
          <div class="hero-challenge-content">
            <div class="hero-challenge-top">
              <div class="hero-challenge-greeting">
                <span class="text-xs" style="color:rgba(255,255,255,0.7); font-weight:600; letter-spacing:0.05em; text-transform:uppercase">
                  {{ todayLabel }}
                </span>
              </div>
              <div class="hero-challenge-avatars">
                <div class="avatar-stack">
                  <div class="avatar-mini">
                    <AppIcon name="user" :size="12" />
                  </div>
                  <div class="avatar-mini" style="margin-left:-8px">
                    <AppIcon name="users" :size="12" />
                  </div>
                </div>
              </div>
            </div>
            <div class="hero-challenge-body">
              <h2 class="hero-challenge-title">
                {{ greeting }}, {{ firstName }}! 🌿
              </h2>
              <p class="hero-challenge-sub">{{ t('hero_track_title') }}</p>
            </div>
            <div class="hero-challenge-actions">
              <RouterLink :to="{ name: 'scan' }" class="btn btn-white">
                <AppIcon name="scan" :size="15" />
                {{ t('scan_your_food') }}
              </RouterLink>
              <button type="button" class="btn-circle-sm" @click="quickWater">
                <AppIcon name="forward" :size="16" />
              </button>
            </div>
          </div>
          <div class="hero-mascot-float floaty">
            <Mascot :size="130" mood="happy" />
          </div>
        </div>

        <!-- Daily Calories (ref 1 Daily Calories card) -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">{{ t('meal_history') }}</span>
            <RouterLink :to="{ name: 'diary' }" class="text-xs" style="color:var(--green); font-weight:700">
              {{ t('food_history') }} →
            </RouterLink>
          </div>

          <!-- Loading skeleton -->
          <div v-if="loading" class="card-body stack-sm">
            <div class="skeleton" style="height:60px; border-radius:14px" />
            <div class="skeleton" style="height:60px; border-radius:14px" />
            <div class="skeleton" style="height:60px; border-radius:14px" />
          </div>

          <!-- Empty -->
          <div v-else-if="mealGroups.length === 0" class="empty" style="padding:30px 20px">
            <EmptyPlate :size="100" />
            <p style="margin:0; font-size:0.85rem">{{ t('no_meals_today') }}</p>
            <RouterLink :to="{ name: 'scan' }" class="btn btn-primary btn-sm">
              {{ t('scan_your_food') }}
            </RouterLink>
          </div>

          <!-- Meal rows — ref 1 style -->
          <div v-else class="card-body" style="padding-top:12px">
            <template v-for="group in mealGroups" :key="group.type">
              <div
                v-for="row in group.items"
                :key="row.id"
                class="daily-cal-row"
              >
                <div class="daily-cal-info">
                  <div class="daily-cal-name">{{ row.food_name }}</div>
                  <div class="daily-cal-sub">
                    {{ t(`meal_${group.type}`) }} · {{ formatTime(row.logged_at, lang) }}
                  </div>
                </div>
                <div class="daily-cal-right">
                  <span class="daily-cal-kcal">{{ Math.round(num(row.calories)) }} Kcal</span>
                  <RouterLink :to="{ name: 'diary' }" class="daily-cal-arrow">
                    <AppIcon name="forward" :size="14" />
                  </RouterLink>
                </div>
              </div>
            </template>

            <!-- Remaining row -->
            <div class="daily-cal-remaining">
              <div class="daily-cal-remaining-bars">
                <span class="remain-dot protein" />
                <span class="remain-dot carbs" />
                <span class="remain-dot fat" />
              </div>
              <span class="text-xs muted">{{ t('remaining') }}</span>
              <span class="remain-kcal">
                {{ Math.max(0, Math.round(calRemaining)) }} Kcal
              </span>
              <RouterLink :to="{ name: 'diary' }" class="btn btn-dark btn-sm" style="margin-left:auto; border-radius:50%; width:36px; height:36px; padding:0">
                <AppIcon name="plus" :size="16" />
              </RouterLink>
            </div>
          </div>
        </div>

      </div>

      <!-- ==================== MIDDLE COLUMN -->
      <div class="dash-col-mid">

        <!-- Daily Activity — dark card (ref 1) -->
        <div class="card-dark activity-card">
          <div class="activity-header">
            <div>
              <div class="activity-title">{{ t('nutrition_trends') }}</div>
              <div class="activity-kcal">
                {{ Math.round(totals.calories).toLocaleString() }} Kcal
              </div>
            </div>
            <div class="activity-badge">
              <span>{{ calPercent }}%</span>
              <AppIcon name="trending-up" :size="13" />
            </div>
          </div>

          <!-- Wave / bar chart on dark bg -->
          <div class="activity-chart">
            <BarChart
              :points="caloriePoints"
              :target="calTarget"
              accent="rgba(167,218,186,0.85)"
              :height="90"
            />
          </div>

          <div class="activity-footer">
            <span class="text-xs" style="color:rgba(255,255,255,0.45); font-weight:600">
              {{ todayLabel }}
            </span>
          </div>
        </div>

        <!-- Daily Recap — ref 1 colored blocks -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">{{ t('nutrition_overview') }}</span>
            <span class="badge badge-accent text-xs">{{ t('of_target') }}</span>
          </div>
          <div class="card-body" style="padding-top:8px; padding-bottom:8px">

            <!-- Carbs -->
            <div class="recap-macro-row">
              <div class="recap-block carbs">
                {{ Math.round(totals.carbohydrates) }}g
              </div>
              <div class="recap-macro-info">
                <div class="label">{{ t('carbohydrates') }}</div>
                <div class="progress-dark" style="max-width:160px">
                  <div
                    class="progress-dark-bar"
                    :style="{ width: `${Math.min(100, percent(totals.carbohydrates, targets.carbohydrates))}%` }"
                  />
                </div>
              </div>
              <span class="pct muted text-xs">{{ percent(totals.carbohydrates, targets.carbohydrates) }}%</span>
            </div>

            <!-- Protein -->
            <div class="recap-macro-row">
              <div class="recap-block protein">
                {{ Math.round(totals.protein) }}g
              </div>
              <div class="recap-macro-info">
                <div class="label">{{ t('protein') }}</div>
                <div class="progress-dark" style="max-width:160px">
                  <div
                    class="progress-dark-bar"
                    :style="{ width: `${Math.min(100, percent(totals.protein, targets.protein))}%` }"
                  />
                </div>
              </div>
              <span class="pct muted text-xs">{{ percent(totals.protein, targets.protein) }}%</span>
            </div>

            <!-- Fat -->
            <div class="recap-macro-row">
              <div class="recap-block fat">
                {{ Math.round(totals.fat) }}g
              </div>
              <div class="recap-macro-info">
                <div class="label">{{ t('fat') }}</div>
                <div class="progress-dark" style="max-width:160px">
                  <div
                    class="progress-dark-bar"
                    :style="{ width: `${Math.min(100, percent(totals.fat, targets.fat))}%` }"
                  />
                </div>
              </div>
              <span class="pct muted text-xs">{{ percent(totals.fat, targets.fat) }}%</span>
            </div>

          </div>
        </div>

      </div>

      <!-- ==================== RIGHT COLUMN -->
      <div class="dash-col-right">

        <!-- Mini Calendar (ref 1) -->
        <div class="card">
          <div class="card-body" style="padding:16px">
            <div class="mini-cal">
              <div class="mini-cal-header">
                <h4>{{ calendarMonthLabel }}</h4>
                <div class="inline" style="gap:6px">
                  <button type="button" class="mini-cal-nav" @click="prevMonth">
                    <AppIcon name="chevron-left" :size="13" />
                  </button>
                  <button type="button" class="mini-cal-nav" @click="nextMonth">
                    <AppIcon name="chevron-right" :size="13" />
                  </button>
                </div>
              </div>
              <div class="mini-cal-grid">
                <div v-for="d in dayLabels" :key="d" class="mini-cal-day-label">{{ d }}</div>
                <template v-for="(cell, i) in calendarDays" :key="i">
                  <div v-if="cell === null" />
                  <div
                    v-else
                    class="mini-cal-day"
                    :class="{ today: cell.isToday, 'has-data': cell.hasData }"
                  >
                    {{ cell.day }}
                  </div>
                </template>
              </div>
            </div>
          </div>
        </div>

        <!-- Calories Budget donut (ref 1) -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">{{ t('daily_target_summary') }}</span>
            <span class="text-xs muted" style="font-weight:600">{{ t('nutrition_overview') }}</span>
          </div>
          <div class="card-body" style="display:flex; flex-direction:column; align-items:center; gap:14px; padding:20px 18px">
            <div class="calories-donut-wrap">
              <DonutChart
                :segments="macroSegments.length ? macroSegments : [{ label: 'empty', value: 1, color: 'var(--surface-2)' }]"
                :size="150"
                :thickness="18"
                :center-value="Math.round(totals.calories)"
                center-label="kcal"
              />
            </div>
            <div class="calories-donut-legend">
              <div
                v-for="seg in macroSegments"
                :key="seg.label"
                class="cal-legend-row"
              >
                <span class="cal-legend-dot" :style="{ background: seg.color }" />
                <span class="text-xs" style="color:var(--text-soft); font-weight:600">{{ seg.label }}</span>
                <span class="text-xs strong" style="margin-left:auto; color:var(--text)">
                  {{ Math.round(seg.value) }} kcal
                </span>
              </div>
              <div class="cal-legend-row" style="margin-top:4px; border-top:1px solid var(--border); padding-top:8px">
                <span class="text-xs" style="color:var(--muted); font-weight:600">{{ t('target') }}</span>
                <span class="text-xs strong" style="margin-left:auto; color:var(--green)">
                  {{ calTarget.toLocaleString() }} kcal
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Drink Water card (ref 1 — dark card with image feel) -->
        <div class="water-cta-card">
          <div class="water-cta-bg" />
          <div class="water-cta-content">
            <div class="water-cta-left">
              <h4 class="water-cta-title">
                {{ t('nav_water') }}
              </h4>
              <p class="water-cta-time text-xs">
                {{ waterMl.toLocaleString() }} / {{ waterTarget.toLocaleString() }} ml
              </p>
            </div>
            <div class="water-cta-ring">
              <svg width="52" height="52" viewBox="0 0 52 52">
                <circle cx="26" cy="26" r="22" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="4" />
                <circle
                  cx="26" cy="26" r="22"
                  fill="none"
                  stroke="white"
                  stroke-width="4"
                  stroke-linecap="round"
                  :stroke-dasharray="`${waterPercent * 1.382} 138.2`"
                  stroke-dashoffset="34.6"
                  transform="rotate(-90 26 26)"
                />
                <text x="26" y="30" text-anchor="middle" font-size="10" font-weight="800" fill="white">
                  {{ waterPercent }}%
                </text>
              </svg>
            </div>
          </div>
          <RouterLink :to="{ name: 'water' }" class="water-cta-btn">
            <AppIcon name="plus" :size="14" />
            {{ t('add') }}
          </RouterLink>
        </div>

        <!-- AI Insight -->
        <div class="card insight-mini-card">
          <div class="card-body" style="padding:14px 16px">
            <div class="insight-mini-row">
              <div class="insight-mini-icon">
                <AppIcon name="sparkle" :size="16" />
              </div>
              <p class="text-sm" style="margin:0; color:var(--text-soft); line-height:1.55; flex:1">
                {{ insight }}
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>

  </div>
</template>

<style scoped>
/* ============================================================ DASHBOARD LAYOUT */
.dash-layout {
  display: grid;
  grid-template-columns: 1fr 1fr 300px;
  gap: 20px;
  align-items: start;
}

.dash-col-left,
.dash-col-mid,
.dash-col-right {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* ============================================================ HERO CHALLENGE CARD */
.hero-challenge-card {
  position: relative;
  border-radius: 20px;
  overflow: hidden;
  min-height: 200px;
  background: var(--green);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.hero-challenge-bg {
  position: absolute;
  inset: 0;
  opacity: 0.25;
  pointer-events: none;
}

.hero-challenge-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    160deg,
    rgba(23, 76, 56, 0.3) 0%,
    rgba(34, 160, 107, 0.6) 50%,
    rgba(23, 76, 56, 0.85) 100%
  );
  pointer-events: none;
}

.hero-challenge-content {
  position: relative;
  z-index: 2;
  padding: 20px 20px 20px;
}

.hero-challenge-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.avatar-stack {
  display: flex;
  align-items: center;
}

.avatar-mini {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.25);
  border: 2px solid rgba(255, 255, 255, 0.4);
  display: grid;
  place-items: center;
  color: white;
}

.hero-challenge-title {
  font-size: clamp(1.2rem, 2vw, 1.5rem);
  font-weight: 800;
  color: white;
  line-height: 1.2;
  font-family: var(--font-display);
  margin-bottom: 4px;
}

.hero-challenge-sub {
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.72);
  margin: 0 0 14px;
  line-height: 1.4;
}

.hero-challenge-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-white {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: white;
  color: var(--forest);
  border: none;
  border-radius: var(--radius-pill);
  padding: 9px 18px;
  font-weight: 700;
  font-size: 0.84rem;
  cursor: pointer;
  text-decoration: none;
  transition: transform 0.15s, box-shadow 0.15s;
  font-family: inherit;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.15);
}

.btn-white:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.2);
  text-decoration: none;
  color: var(--forest);
}

.btn-circle-sm {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.35);
  color: white;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.15s;
  flex-shrink: 0;
}

.btn-circle-sm:hover {
  background: rgba(255, 255, 255, 0.35);
}

.hero-mascot-float {
  position: absolute;
  right: 14px;
  bottom: -4px;
  z-index: 1;
  pointer-events: none;
}

/* ============================================================ DAILY CALORIES ROWS */
.daily-cal-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 14px;
  border-radius: 14px;
  background: var(--green-light);
  border: 1px solid var(--green-muted);
  margin-bottom: 10px;
  transition: background 0.15s, transform 0.15s;
}

.daily-cal-row:hover {
  background: var(--green-mid);
  transform: translateX(2px);
}

.daily-cal-info {
  flex: 1;
  min-width: 0;
}

.daily-cal-name {
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.daily-cal-sub {
  font-size: 0.75rem;
  color: var(--text-soft);
  margin-top: 2px;
}

.daily-cal-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.daily-cal-kcal {
  font-weight: 800;
  font-size: 0.88rem;
  color: var(--text);
  white-space: nowrap;
}

.daily-cal-arrow {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: white;
  border: 1px solid var(--border);
  display: grid;
  place-items: center;
  color: var(--green);
  transition: background 0.15s, transform 0.15s;
  flex-shrink: 0;
}

.daily-cal-arrow:hover {
  background: var(--green);
  color: white;
  transform: scale(1.1);
}

/* Remaining row */
.daily-cal-remaining {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 4px;
}

.daily-cal-remaining-bars {
  display: flex;
  gap: 4px;
  align-items: center;
}

.remain-dot {
  display: inline-block;
  height: 6px;
  border-radius: 3px;
}

.remain-dot.protein {
  width: 32px;
  background: var(--green);
}

.remain-dot.carbs {
  width: 24px;
  background: #2a7fa5;
}

.remain-dot.fat {
  width: 16px;
  background: var(--coral);
}

.remain-kcal {
  font-weight: 700;
  font-size: 0.84rem;
  color: var(--text-soft);
}

/* ============================================================ ACTIVITY CARD (DARK) */
.activity-card {
  padding: 20px;
  min-height: 180px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.activity-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.activity-title {
  font-size: 0.75rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.5);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  margin-bottom: 4px;
}

.activity-kcal {
  font-family: var(--font-display);
  font-size: 1.5rem;
  font-weight: 800;
  color: white;
  line-height: 1;
  letter-spacing: -0.02em;
}

.activity-badge {
  display: flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: var(--radius-pill);
  padding: 5px 10px;
  font-size: 0.75rem;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.85);
}

.activity-chart {
  flex: 1;
  min-height: 90px;
}

.activity-footer {
  margin-top: 4px;
}

/* Override BarChart colors for dark background */
.activity-card :deep(.chart-track) {
  background: rgba(255, 255, 255, 0.08);
  border-radius: 999px;
}

.activity-card :deep(.chart-label) {
  color: rgba(255, 255, 255, 0.4);
}

/* ============================================================ DONUT BUDGET */
.calories-donut-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.calories-donut-legend {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cal-legend-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cal-legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

/* ============================================================ WATER CTA CARD */
.water-cta-card {
  border-radius: 18px;
  overflow: hidden;
  position: relative;
  background: var(--surface-dark);
  padding: 16px 16px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 100px;
}

.water-cta-bg {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, #1a4a7a 0%, #0d2a52 100%);
  opacity: 0.9;
}

.water-cta-content {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.water-cta-left {
  flex: 1;
}

.water-cta-title {
  font-size: 1.05rem;
  font-weight: 800;
  color: white;
  line-height: 1.2;
  margin-bottom: 4px;
  font-family: var(--font-display);
}

.water-cta-time {
  color: rgba(255, 255, 255, 0.55);
  font-weight: 600;
}

.water-cta-ring {
  flex-shrink: 0;
}

.water-cta-btn {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: var(--radius-pill);
  padding: 7px 16px;
  font-size: 0.8rem;
  font-weight: 700;
  color: white;
  text-decoration: none;
  transition: background 0.15s;
  align-self: flex-start;
}

.water-cta-btn:hover {
  background: rgba(255, 255, 255, 0.25);
  color: white;
  text-decoration: none;
}

/* ============================================================ INSIGHT MINI */
.insight-mini-card {
  border-left: 3px solid var(--green);
}

.insight-mini-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.insight-mini-icon {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--green-light);
  color: var(--green);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

/* ============================================================ RESPONSIVE */
@media (max-width: 1100px) {
  .dash-layout {
    grid-template-columns: 1fr 1fr;
  }

  .dash-col-right {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
  }
}

@media (max-width: 820px) {
  .dash-layout {
    grid-template-columns: 1fr;
  }

  .dash-col-right {
    grid-column: auto;
    display: flex;
    flex-direction: column;
  }

  .hero-mascot-float {
    display: none;
  }
}
</style>
