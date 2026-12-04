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
const COLORS = { protein: 'var(--forest)', carbs: '#b9832f', fat: '#4a7fa5', calories: 'var(--coral)', sage: 'var(--sage)' }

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

const nutritionCards = computed(() => [
  { key: 'calories', label: t('calories'), icon: 'flame', tint: 'calories', unit: 'kcal', value: Math.round(totals.value.calories), target: targets.value.calories, bar: COLORS.calories },
  { key: 'protein', label: t('protein'), icon: 'heart', tint: 'protein', unit: 'g', value: Math.round(totals.value.protein), target: targets.value.protein, bar: COLORS.protein },
  { key: 'carbohydrates', label: t('carbohydrates'), icon: 'apple', tint: 'carbs', unit: 'g', value: Math.round(totals.value.carbohydrates), target: targets.value.carbohydrates, bar: COLORS.carbs },
  { key: 'fat', label: t('fat'), icon: 'droplet', tint: 'fat', unit: 'g', value: Math.round(totals.value.fat), target: targets.value.fat, bar: COLORS.fat },
])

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

const macroBars = computed(() => [
  { label: t('protein'), value: Math.round(totals.value.protein), target: targets.value.protein, color: COLORS.protein },
  { label: t('carbohydrates'), value: Math.round(totals.value.carbohydrates), target: targets.value.carbohydrates, color: COLORS.carbs },
  { label: t('fat'), value: Math.round(totals.value.fat), target: targets.value.fat, color: COLORS.fat },
])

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
    list.push({ label: formatDayLabel(ymd, lang.value), value: Math.round(weekMap.value[ymd]?.calories || 0) })
  }
  return list
})

const insight = computed(() => {
  if (logs.value.length === 0) return t('insight_no_data')
  if (totals.value.calories > calTarget.value) return t('insight_high_cal')
  if (targets.value.protein > 0 && totals.value.protein < targets.value.protein * 0.6) return t('insight_low_protein')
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
    <section class="hero-banner">
      <div class="hero-scenery">
        <NatureScene height="120" />
      </div>
      <div class="hero-banner-inner">
        <div style="flex: 1; min-width: 260px">
          <div class="eyebrow">{{ todayLabel }}</div>
          <h2>{{ greeting }}, {{ firstName }}!</h2>
          <p>{{ t('hero_track_title') }} — {{ t('landing_preview_sub') }}</p>
          <div class="hero-banner-actions">
            <RouterLink :to="{ name: 'scan' }" class="btn btn-primary">
              <AppIcon name="scan" :size="16" />
              {{ t('scan_your_food') }}
            </RouterLink>
            <button type="button" class="btn btn-secondary" @click="quickWater">
              <AppIcon name="droplet" :size="16" /> +250 ml
            </button>
          </div>
        </div>

        <div class="hero-target">
          <div class="stat-label">{{ t('daily_target_summary') }}</div>
          <div class="big">{{ Math.round(totals.calories) }}</div>
          <div class="text-xs muted">/ {{ calTarget.toLocaleString() }} kcal</div>
          <div class="progress" style="margin-top: 10px">
            <div class="progress-bar" :style="{ width: `${Math.min(100, calPercent)}%` }" />
          </div>
          <div class="text-xs muted" style="margin-top: 8px">
            <template v-if="calRemaining >= 0">{{ t('remaining') }}: {{ Math.round(calRemaining) }} kcal</template>
            <template v-else>{{ t('over') }}: {{ Math.round(Math.abs(calRemaining)) }} kcal</template>
          </div>
        </div>
      </div>
      <div class="hero-mascot floaty">
        <Mascot :size="170" mood="happy" />
      </div>
    </section>

    <section>
      <div class="spread" style="margin-bottom: 12px">
        <h2>{{ t('nutrition_overview') }}</h2>
        <span class="text-xs muted">{{ t('of_target') }}</span>
      </div>
      <div class="grid grid-4">
        <article v-for="card in nutritionCards" :key="card.key" class="nutri-card">
          <div class="nutri-card-head">
            <div class="nutri-icon" :class="card.tint"><AppIcon :name="card.icon" :size="21" /></div>
            <span class="nutri-card-pct" :class="{ over: percent(card.value, card.target) > 100 }">
              {{ percent(card.value, card.target) }}%
            </span>
          </div>
          <div>
            <div class="nutri-card-name">{{ card.label }}</div>
            <div class="nutri-card-value">
              {{ card.value }}<small>/ {{ card.target }} {{ card.unit }}</small>
            </div>
          </div>
          <div class="progress">
            <div
              class="progress-bar"
              :class="{ over: percent(card.value, card.target) > 100 }"
              :style="{ width: `${Math.min(100, percent(card.value, card.target))}%`, background: card.bar }"
            />
          </div>
        </article>
      </div>
    </section>

    <section>
      <h2 style="margin-bottom: 12px">{{ t('quick_actions') }}</h2>
      <div class="quick-actions">
        <RouterLink :to="{ name: 'scan' }" class="quick-action">
          <span class="quick-action-icon"><AppIcon name="scan" :size="22" /></span>
          <span>
            <strong>{{ t('quick_scan_food') }}</strong>
            <span>{{ t('quick_scan_food_desc') }}</span>
          </span>
        </RouterLink>
        <RouterLink :to="{ name: 'scan', query: { mode: 'upload' } }" class="quick-action">
          <span class="quick-action-icon"><AppIcon name="image" :size="22" /></span>
          <span>
            <strong>{{ t('quick_upload_food') }}</strong>
            <span>{{ t('quick_upload_food_desc') }}</span>
          </span>
        </RouterLink>
        <RouterLink :to="{ name: 'diary' }" class="quick-action">
          <span class="quick-action-icon"><AppIcon name="calendar" :size="22" /></span>
          <span>
            <strong>{{ t('quick_view_history') }}</strong>
            <span>{{ t('quick_view_history_desc') }}</span>
          </span>
        </RouterLink>
      </div>
    </section>

    <div class="grid grid-2" style="align-items: start">
      <section class="card">
        <div class="card-header">
          <span class="card-title">{{ t('meal_history') }}</span>
          <RouterLink :to="{ name: 'diary' }" class="text-xs strong">{{ t('food_history') }} &rarr;</RouterLink>
        </div>

        <div v-if="loading" class="card-body stack-sm">
          <div class="skeleton" style="height: 54px" />
          <div class="skeleton" style="height: 54px" />
        </div>

        <div v-else-if="mealGroups.length === 0" class="empty">
          <EmptyPlate :size="160" />
          <p style="margin: 0">{{ t('no_meals_today') }}</p>
          <RouterLink :to="{ name: 'scan' }" class="btn btn-primary btn-sm">{{ t('scan_your_food') }}</RouterLink>
        </div>

        <div v-else>
          <div v-for="group in mealGroups" :key="group.type" class="meal-group">
            <div class="meal-group-head">
              <span class="meal-badge"><AppIcon name="utensils" :size="16" /></span>
              <h4>{{ t(`meal_${group.type}`) }}</h4>
              <span class="meal-total">{{ mealCalories(group.items) }} kcal</span>
            </div>
            <div class="row-list">
              <div v-for="row in group.items" :key="row.id" class="row">
                <img v-if="thumb(row)" :src="thumb(row)" alt="food" class="thumb" />
                <div v-else class="thumb-icon"><AppIcon name="utensils" :size="18" /></div>
                <div class="row-main">
                  <div class="row-title">
                    {{ row.food_name }}
                    <span v-if="row.is_ai_estimate" class="badge badge-accent" style="margin-left: 5px">{{ t('ai_estimate_badge') }}</span>
                  </div>
                  <div class="row-sub">
                    {{ formatTime(row.logged_at, lang) }} · P {{ Math.round(num(row.protein)) }}g · C {{ Math.round(num(row.carbohydrates)) }}g · F {{ Math.round(num(row.fat)) }}g
                  </div>
                </div>
                <div class="row-meta">{{ Math.round(num(row.calories)) }} <small class="muted">kcal</small></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="stack">
        <div class="card">
          <div class="card-header">
            <span class="card-title">{{ t('nutrition_insights') }}</span>
            <span class="badge badge-accent"><AppIcon name="sparkle" :size="12" /> {{ t('ai_recommendation') }}</span>
          </div>
          <div class="card-body">
            <div class="insight-box">
              <span class="quick-action-icon" style="background: var(--coral-soft); color: var(--coral)"><AppIcon name="sparkle" :size="20" /></span>
              <p style="margin: 0">{{ insight }}</p>
            </div>
            <p class="note" style="margin: 12px 0 0">{{ t('ai_disclaimer_short') }}</p>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <span class="card-title">{{ t('macro_overview') }}</span>
          </div>
          <div class="card-body">
            <div class="donut-wrap">
              <DonutChart
                :segments="macroSegments"
                :size="130"
                :center-value="Math.round(totals.calories)"
                center-label="kcal"
              />
              <div class="donut-legend">
                <div v-for="bar in macroBars" :key="bar.label" class="macro-line">
                  <div class="macro-line-head">
                    <span>{{ bar.label }}</span>
                    <span class="muted">{{ bar.value }} / {{ bar.target }} g</span>
                  </div>
                  <div class="progress">
                    <div class="progress-bar" :style="{ width: `${Math.min(100, percent(bar.value, bar.target))}%`, background: bar.color }" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <section class="card">
      <div class="card-header">
        <span class="card-title">{{ t('nutrition_trends') }}</span>
        <span class="badge">{{ t('target') }} {{ calTarget.toLocaleString() }} kcal</span>
      </div>
      <div class="card-body">
        <BarChart :points="caloriePoints" :target="calTarget" :accent="COLORS.sage" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.insight-box {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  background: var(--bg-soft);
  border-radius: var(--radius);
  padding: 16px;
  font-size: 0.9rem;
  color: var(--text-soft);
}
</style>
