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
  protein: '#2A7DE1',
  carbs:   '#36A879',
  fat:     '#F5A623',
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
    acc.calories      += num(l.calories)
    acc.protein       += num(l.protein)
    acc.carbohydrates += num(l.carbohydrates)
    acc.fat           += num(l.fat)
  }
  return acc
})

const targets = computed(() => ({
  calories:      num(goals.value?.daily_calories, 2000),
  protein:       num(goals.value?.daily_protein, 100),
  carbohydrates: num(goals.value?.daily_carbs, 250),
  fat:           num(goals.value?.daily_fat, 65),
}))

function percent(value, target) {
  return target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0
}

const calTarget    = computed(() => targets.value.calories)
const calConsumed  = computed(() => Math.round(totals.value.calories))
const calRemaining = computed(() => calTarget.value - calConsumed.value)
const calPercent   = computed(() => percent(totals.value.calories, calTarget.value))

const waterTarget  = computed(() => Math.max(250, num(goals.value?.daily_water_ml, 2000)))
const waterPercent = computed(() => Math.min(100, percent(waterMl.value, waterTarget.value)))

const macroSegments = computed(() => {
  const p = totals.value.protein * 4
  const c = totals.value.carbohydrates * 4
  const f = totals.value.fat * 9
  if (p + c + f <= 0) return []
  return [
    { label: t('protein'),       value: p, color: COLORS.protein },
    { label: t('carbohydrates'), value: c, color: COLORS.carbs },
    { label: t('fat'),           value: f, color: COLORS.fat },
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
  for (let i = 6; i >= 0; i--) {
    const d   = addDays(today, -i)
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
    weekday: 'long', day: 'numeric', month: 'long',
  })
)

// Mini Calendar
const calendarNow   = ref(new Date())
const calendarYear  = computed(() => calendarNow.value.getFullYear())
const calendarMonth = computed(() => calendarNow.value.getMonth())
const calendarMonthLabel = computed(() =>
  calendarNow.value.toLocaleDateString(lang.value === 'en' ? 'en-US' : 'id-ID', {
    month: 'long', year: 'numeric',
  })
)
const calendarDays = computed(() => {
  const year  = calendarYear.value
  const month = calendarMonth.value
  const firstDay     = new Date(year, month, 1).getDay()
  const daysInMonth  = new Date(year, month + 1, 0).getDate()
  const today        = new Date()
  const todayNum     = today.getDate()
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
    goals.value     = g
    logs.value      = todayLogs
    waterMl.value   = waterLogs.reduce((sum, w) => sum + num(w.amount_ml), 0)
    weekMap.value   = week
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
    showSuccess('+250 ml 💧')
  } catch (err) {
    showError(err.message)
  }
}

onMounted(load)
</script>

<template>
  <div class="page">

    <!-- ============================================ HERO NAVY CARD -->
    <div class="hero-card-navy">
      <div class="hero-card-deco" />
      <div class="hero-card-content">
        <div class="hero-card-top">
          <div>
            <div class="hero-card-date">{{ todayLabel }}</div>
            <h2 class="hero-card-title">{{ greeting }}, {{ firstName }}! 👋</h2>
            <p class="hero-card-sub">{{ t('hero_track_title') }}</p>
          </div>

          <!-- Circular calorie gauge -->
          <div class="hero-gauge-wrap">
            <svg class="hero-gauge" viewBox="0 0 110 110" width="110" height="110">
              <circle cx="55" cy="55" r="46" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="8" />
              <circle
                cx="55" cy="55" r="46"
                fill="none"
                stroke="rgba(255,255,255,0.9)"
                stroke-width="8"
                stroke-linecap="round"
                :stroke-dasharray="`${calPercent * 2.89} 289`"
                stroke-dashoffset="72.3"
                transform="rotate(-90 55 55)"
                style="transition: stroke-dasharray 0.65s ease;"
              />
              <text x="55" y="50" text-anchor="middle" font-size="18" font-weight="800" fill="white">{{ calPercent }}%</text>
              <text x="55" y="66" text-anchor="middle" font-size="9" fill="rgba(255,255,255,0.65)">target</text>
            </svg>
          </div>
        </div>

        <!-- Calorie numbers -->
        <div class="hero-cal-row">
          <div class="hero-cal-item">
            <div class="hero-cal-val">{{ calConsumed.toLocaleString() }}</div>
            <div class="hero-cal-lbl">{{ t('calories_consumed') }}</div>
          </div>
          <div class="hero-cal-divider" />
          <div class="hero-cal-item">
            <div class="hero-cal-val" :style="{ color: calRemaining < 0 ? 'rgba(255,100,100,0.9)' : 'rgba(255,255,255,0.9)' }">
              {{ Math.abs(calRemaining).toLocaleString() }}
            </div>
            <div class="hero-cal-lbl">{{ calRemaining < 0 ? t('calories_over') : t('calories_remaining') }}</div>
          </div>
          <div class="hero-cal-divider" />
          <div class="hero-cal-item">
            <div class="hero-cal-val">{{ calTarget.toLocaleString() }}</div>
            <div class="hero-cal-lbl">{{ t('calorie_target') }}</div>
          </div>
        </div>

        <!-- CTA row -->
        <div class="hero-cta-row">
          <RouterLink :to="{ name: 'scan' }" class="hero-btn-scan">
            <AppIcon name="scan" :size="15" />
            {{ t('scan_your_food') }}
          </RouterLink>
          <button type="button" class="hero-btn-water" @click="quickWater">
            <AppIcon name="droplet" :size="14" />
            +250 ml
          </button>
        </div>
      </div>
    </div>

    <!-- ============================================ MAIN GRID -->
    <div class="dash-layout">

      <!-- =================== LEFT COLUMN -->
      <div class="dash-col-left">

        <!-- Soft Blue Nutrition Summary -->
        <div class="nutrition-summary-card">
          <div class="nutrition-summary-head">
            <span class="card-title">{{ t('nutrition_overview') }}</span>
            <span class="badge badge-accent">{{ t('of_target') }}</span>
          </div>

          <!-- Donut + legend -->
          <div class="nutrition-donut-row">
            <DonutChart
              :segments="macroSegments.length ? macroSegments : [{ label: 'empty', value: 1, color: 'var(--border)' }]"
              :size="120"
              :thickness="14"
              :center-value="calConsumed"
              center-label="kcal"
            />
            <div class="nutrition-legend">
              <template v-if="macroSegments.length">
                <div v-for="seg in macroSegments" :key="seg.label" class="cal-legend-row">
                  <span class="cal-legend-dot" :style="{ background: seg.color }" />
                  <span class="text-xs" style="color:var(--text-soft); font-weight:600; flex:1">{{ seg.label }}</span>
                  <span class="text-xs strong">{{ Math.round(seg.value) }} kcal</span>
                </div>
              </template>
              <p v-else class="text-xs muted" style="margin:0">{{ t('no_meals_today') }}</p>
            </div>
          </div>

          <!-- Macro progress bars -->
          <div class="macro-bars">
            <div class="macro-bar-item">
              <div class="spread" style="margin-bottom:4px">
                <span class="text-xs strong">{{ t('protein') }}</span>
                <span class="text-xs muted">{{ Math.round(totals.protein) }}g / {{ targets.protein }}g</span>
              </div>
              <div class="progress">
                <div class="progress-bar" :style="{ width: `${percent(totals.protein, targets.protein)}%` }" />
              </div>
            </div>
            <div class="macro-bar-item">
              <div class="spread" style="margin-bottom:4px">
                <span class="text-xs strong">{{ t('carbohydrates') }}</span>
                <span class="text-xs muted">{{ Math.round(totals.carbohydrates) }}g / {{ targets.carbohydrates }}g</span>
              </div>
              <div class="progress">
                <div class="progress-bar success" :style="{ width: `${percent(totals.carbohydrates, targets.carbohydrates)}%` }" />
              </div>
            </div>
            <div class="macro-bar-item">
              <div class="spread" style="margin-bottom:4px">
                <span class="text-xs strong">{{ t('fat') }}</span>
                <span class="text-xs muted">{{ Math.round(totals.fat) }}g / {{ targets.fat }}g</span>
              </div>
              <div class="progress">
                <div class="progress-bar warning" :style="{ width: `${percent(totals.fat, targets.fat)}%` }" />
              </div>
            </div>
            <!-- Water mini bar -->
            <div class="macro-bar-item">
              <div class="spread" style="margin-bottom:4px">
                <span class="text-xs strong">{{ t('nav_water') }}</span>
                <span class="text-xs muted">{{ waterMl.toLocaleString() }} / {{ waterTarget.toLocaleString() }} ml</span>
              </div>
              <div class="progress">
                <div class="progress-bar" :style="{ width: `${waterPercent}%`, background: 'var(--info)' }" />
              </div>
            </div>
          </div>
        </div>

        <!-- Quick Actions -->
        <div class="quick-actions">
          <RouterLink :to="{ name: 'scan' }" class="quick-action">
            <div class="quick-action-icon"><AppIcon name="scan" :size="20" /></div>
            <strong>{{ t('scan_your_food') }}</strong>
          </RouterLink>
          <RouterLink :to="{ name: 'diary' }" class="quick-action">
            <div class="quick-action-icon"><AppIcon name="calendar" :size="20" /></div>
            <strong>{{ t('food_history') }}</strong>
          </RouterLink>
          <RouterLink :to="{ name: 'report' }" class="quick-action">
            <div class="quick-action-icon"><AppIcon name="target" :size="20" /></div>
            <strong>{{ t('goals_title') }}</strong>
          </RouterLink>
          <RouterLink :to="{ name: 'water' }" class="quick-action">
            <div class="quick-action-icon"><AppIcon name="droplet" :size="20" /></div>
            <strong>{{ t('nav_water') }}</strong>
          </RouterLink>
        </div>

      </div>

      <!-- =================== MIDDLE COLUMN -->
      <div class="dash-col-mid">

        <!-- Meal history (Navy dark card for activity) -->
        <div class="card-dark activity-card">
          <div class="activity-header">
            <div>
              <div class="activity-title">{{ t('nutrition_trends') }}</div>
              <div class="activity-kcal">{{ calConsumed.toLocaleString() }} kcal</div>
            </div>
            <div class="activity-badge-pill">
              <span>{{ calPercent }}%</span>
              <AppIcon name="trending-up" :size="12" />
            </div>
          </div>
          <div class="activity-chart">
            <BarChart
              :points="caloriePoints"
              :target="calTarget"
              accent="rgba(200,220,255,0.75)"
              :height="80"
            />
          </div>
        </div>

        <!-- Today's meals card -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">{{ t('meal_history') }}</span>
            <RouterLink :to="{ name: 'diary' }" class="text-xs" style="color:var(--navy); font-weight:700">
              {{ t('food_history') }} →
            </RouterLink>
          </div>

          <div v-if="loading" class="card-body stack-sm">
            <div class="skeleton" style="height:56px; border-radius:14px" />
            <div class="skeleton" style="height:56px; border-radius:14px" />
          </div>

          <div v-else-if="mealGroups.length === 0" style="padding: 28px 20px; display:flex; flex-direction:column; align-items:center; gap:12px;">
            <EmptyPlate :size="90" />
            <p style="margin:0; font-size:0.85rem; color:var(--muted)">{{ t('no_meals_today') }}</p>
            <RouterLink :to="{ name: 'scan' }" class="btn btn-primary btn-sm">
              <AppIcon name="scan" :size="14" /> {{ t('scan_your_food') }}
            </RouterLink>
          </div>

          <div v-else class="card-body" style="padding-top:10px">
            <template v-for="group in mealGroups" :key="group.type">
              <div
                v-for="row in group.items"
                :key="row.id"
                class="meal-row-ns"
              >
                <div class="meal-row-thumb">
                  <img v-if="thumb(row)" :src="thumb(row)" alt="" />
                  <AppIcon v-else name="utensils" :size="16" />
                </div>
                <div class="meal-row-info">
                  <div class="meal-row-name">{{ row.food_name }}</div>
                  <div class="meal-row-sub">{{ t(`meal_${group.type}`) }} · {{ formatTime(row.logged_at, lang) }}</div>
                </div>
                <div class="meal-row-kcal">{{ Math.round(num(row.calories)) }} kcal</div>
              </div>
            </template>

            <!-- Remaining summary -->
            <div class="meal-remaining-row">
              <span class="text-xs muted">{{ t('remaining') }}</span>
              <span class="meal-remaining-val" :class="{ over: calRemaining < 0 }">
                {{ Math.abs(calRemaining).toLocaleString() }} kcal
                {{ calRemaining < 0 ? t('calories_over') : '' }}
              </span>
            </div>
          </div>
        </div>

      </div>

      <!-- =================== RIGHT COLUMN -->
      <div class="dash-col-right">

        <!-- Mini Calendar -->
        <div class="card">
          <div class="card-body" style="padding:16px">
            <div class="mini-cal">
              <div class="mini-cal-header">
                <h4 style="font-size:0.88rem">{{ calendarMonthLabel }}</h4>
                <div class="inline" style="gap:4px">
                  <button type="button" class="mini-cal-nav" @click="prevMonth">
                    <AppIcon name="chevron-left" :size="12" />
                  </button>
                  <button type="button" class="mini-cal-nav" @click="nextMonth">
                    <AppIcon name="chevron-right" :size="12" />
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

        <!-- Calorie Budget donut -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">{{ t('daily_target_summary') }}</span>
          </div>
          <div class="card-body" style="display:flex; flex-direction:column; align-items:center; gap:14px; padding:18px">
            <div class="calories-donut-wrap">
              <DonutChart
                :segments="macroSegments.length ? macroSegments : [{ label: 'empty', value: 1, color: 'var(--pale)' }]"
                :size="140"
                :thickness="16"
                :center-value="calConsumed"
                center-label="kcal"
              />
            </div>
            <div class="calories-donut-legend">
              <div v-for="seg in macroSegments" :key="seg.label" class="cal-legend-row">
                <span class="cal-legend-dot" :style="{ background: seg.color }" />
                <span class="text-xs" style="color:var(--text-soft); font-weight:600; flex:1">{{ seg.label }}</span>
                <span class="text-xs strong">{{ Math.round(seg.value) }} kcal</span>
              </div>
              <div class="cal-legend-row" style="margin-top:4px; border-top:1px solid var(--border); padding-top:8px">
                <span class="text-xs muted font-600">{{ t('target') }}</span>
                <span class="text-xs strong" style="margin-left:auto; color:var(--navy)">
                  {{ calTarget.toLocaleString() }} kcal
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Water card navy dark -->
        <div class="water-cta-card">
          <div class="water-cta-content">
            <div>
              <h4 class="water-cta-title">{{ t('nav_water') }}</h4>
              <p class="text-xs water-cta-time">{{ waterMl.toLocaleString() }} / {{ waterTarget.toLocaleString() }} ml</p>
            </div>
            <svg width="52" height="52" viewBox="0 0 52 52">
              <circle cx="26" cy="26" r="22" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="4" />
              <circle
                cx="26" cy="26" r="22"
                fill="none"
                stroke="rgba(255,255,255,0.9)"
                stroke-width="4"
                stroke-linecap="round"
                :stroke-dasharray="`${waterPercent * 1.382} 138.2`"
                stroke-dashoffset="34.6"
                transform="rotate(-90 26 26)"
              />
              <text x="26" y="30" text-anchor="middle" font-size="10" font-weight="800" fill="white">{{ waterPercent }}%</text>
            </svg>
          </div>
          <RouterLink :to="{ name: 'water' }" class="water-cta-btn">
            <AppIcon name="plus" :size="13" /> {{ t('add') }}
          </RouterLink>
        </div>

        <!-- AI Insight -->
        <div class="card insight-mini-card">
          <div class="card-body" style="padding:14px 16px">
            <div class="insight-mini-row">
              <div class="insight-mini-icon">
                <AppIcon name="sparkle" :size="15" />
              </div>
              <p class="text-sm" style="margin:0; color:var(--text-soft); line-height:1.55; flex:1">{{ insight }}</p>
            </div>
          </div>
        </div>

      </div>
    </div>

  </div>
</template>

<style scoped>
/* ============================================================ HERO NAVY CARD */
.hero-card-navy {
  position: relative;
  border-radius: var(--radius-xl);
  background: var(--navy-gradient);
  overflow: hidden;
  padding: 24px 28px 20px;
  box-shadow: var(--shadow-navy);
  color: white;
}

.hero-card-deco {
  position: absolute;
  width: 320px;
  height: 320px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.04);
  top: -100px;
  right: -80px;
  pointer-events: none;
}

.hero-card-content {
  position: relative;
  z-index: 1;
}

.hero-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.hero-card-date {
  font-size: 0.72rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.55);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-bottom: 4px;
}

.hero-card-title {
  font-size: clamp(1.2rem, 2.5vw, 1.6rem);
  font-weight: 800;
  color: white;
  line-height: 1.2;
  margin-bottom: 4px;
}

.hero-card-sub {
  font-size: 0.84rem;
  color: rgba(255, 255, 255, 0.65);
  margin: 0;
}

.hero-gauge-wrap { flex-shrink: 0; }
.hero-gauge { filter: drop-shadow(0 2px 8px rgba(0,0,0,0.25)); }

.hero-cal-row {
  display: flex;
  align-items: center;
  gap: 0;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--radius);
  padding: 12px 16px;
  margin-bottom: 16px;
}

.hero-cal-item {
  flex: 1;
  text-align: center;
}

.hero-cal-val {
  font-size: 1.3rem;
  font-weight: 800;
  color: white;
  line-height: 1;
  letter-spacing: -0.02em;
}

.hero-cal-lbl {
  font-size: 0.65rem;
  color: rgba(255, 255, 255, 0.5);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-top: 3px;
}

.hero-cal-divider {
  width: 1px;
  height: 32px;
  background: rgba(255, 255, 255, 0.15);
  flex-shrink: 0;
}

.hero-cta-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.hero-btn-scan {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: white;
  color: var(--navy);
  border: none;
  border-radius: var(--radius-pill);
  padding: 10px 20px;
  font-weight: 700;
  font-size: 0.875rem;
  cursor: pointer;
  text-decoration: none;
  transition: transform 0.15s, box-shadow 0.15s;
  font-family: inherit;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
}

.hero-btn-scan:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.22);
  color: var(--navy);
  text-decoration: none;
}

.hero-btn-water {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: var(--radius-pill);
  padding: 9px 18px;
  font-weight: 700;
  font-size: 0.84rem;
  color: white;
  cursor: pointer;
  transition: background 0.15s;
  font-family: inherit;
}

.hero-btn-water:hover { background: rgba(255, 255, 255, 0.25); }

/* ============================================================ DASHBOARD LAYOUT */
.dash-layout {
  display: grid;
  grid-template-columns: 1fr 1fr 280px;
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

/* ============================================================ NUTRITION SUMMARY (Soft Blue) */
.nutrition-summary-card {
  background: var(--pale);
  border: 1px solid var(--pale-2);
  border-radius: var(--radius-lg);
  padding: 18px;
}

.nutrition-summary-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.nutrition-donut-row {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.nutrition-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.macro-bars {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.macro-bar-item { flex: 1; }

/* ============================================================ MEAL ROWS (Navy style) */
.meal-row-ns {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--border);
}

.meal-row-ns:last-of-type { border-bottom: none; }

.meal-row-thumb {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--pale);
  color: var(--muted);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  overflow: hidden;
}

.meal-row-thumb img { width: 100%; height: 100%; object-fit: cover; border-radius: 12px; }

.meal-row-info { flex: 1; min-width: 0; }

.meal-row-name {
  font-weight: 700;
  font-size: 0.88rem;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meal-row-sub { font-size: 0.75rem; color: var(--muted); margin-top: 2px; }

.meal-row-kcal {
  font-weight: 800;
  font-size: 0.88rem;
  color: var(--navy);
  white-space: nowrap;
  flex-shrink: 0;
}

.meal-remaining-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 0 2px;
}

.meal-remaining-val {
  font-size: 0.84rem;
  font-weight: 800;
  color: var(--navy);
}

.meal-remaining-val.over { color: var(--danger); }

/* ============================================================ ACTIVITY CARD (Navy dark) */
.activity-card {
  padding: 20px;
  min-height: 160px;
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
  font-size: 0.72rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.5);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  margin-bottom: 3px;
}

.activity-kcal {
  font-family: var(--font-display);
  font-size: 1.5rem;
  font-weight: 800;
  color: white;
  line-height: 1;
  letter-spacing: -0.02em;
}

.activity-badge-pill {
  display: flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--radius-pill);
  padding: 4px 10px;
  font-size: 0.75rem;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.85);
}

.activity-chart { flex: 1; min-height: 80px; }

/* ============================================================ WATER CARD (Navy dark) */
.water-cta-card {
  border-radius: var(--radius-lg);
  overflow: hidden;
  position: relative;
  background: var(--navy-gradient);
  padding: 16px 16px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 100px;
  box-shadow: var(--shadow-navy);
}

.water-cta-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.water-cta-title {
  font-size: 1rem;
  font-weight: 800;
  color: white;
  line-height: 1.2;
  margin-bottom: 3px;
}

.water-cta-time { color: rgba(255, 255, 255, 0.5); font-weight: 600; }

.water-cta-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: var(--radius-pill);
  padding: 7px 14px;
  font-size: 0.8rem;
  font-weight: 700;
  color: white;
  text-decoration: none;
  transition: background 0.15s;
  align-self: flex-start;
}

.water-cta-btn:hover { background: rgba(255, 255, 255, 0.25); color: white; text-decoration: none; }

/* ============================================================ AI INSIGHT */
.insight-mini-card { border-left: 3px solid var(--navy); }

.insight-mini-row { display: flex; align-items: flex-start; gap: 10px; }

.insight-mini-icon {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--pale);
  color: var(--navy);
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
  .dash-layout { grid-template-columns: 1fr; }
  .dash-col-right {
    grid-column: auto;
    display: flex;
    flex-direction: column;
  }
  .hero-card-top { flex-direction: column-reverse; align-items: flex-start; }
  .hero-gauge-wrap { align-self: flex-end; }
}

@media (max-width: 480px) {
  .hero-cal-row { gap: 0; }
  .hero-cal-val { font-size: 1rem; }
}
</style>
