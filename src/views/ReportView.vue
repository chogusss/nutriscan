<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { foodTotalsByDay, getGoals, localYmd, num, todayYmd, waterTotalsByDay } from '@/services/data'
import { showError } from '@/lib/toast'
import { addDays, formatDayLabel, ymdToDate } from '@/lib/datetime'
import BarChart from '@/components/BarChart.vue'
import MacroBar from '@/components/MacroBar.vue'

const { t, lang } = useI18n()
const auth = useAuthStore()

const range = ref(7)
const loading = ref(true)
const goals = ref(null)
const foodMap = ref({})
const waterMap = ref({})

const rangeOptions = [7, 14, 30]

const days = computed(() => {
  const list = []
  const today = new Date()
  for (let i = range.value - 1; i >= 0; i -= 1) {
    const d = addDays(today, -i)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const ymd = `${y}-${m}-${day}`
    list.push({
      ymd,
      label: formatDayLabel(ymd, lang.value),
      calories: foodMap.value[ymd]?.calories || 0,
      protein: foodMap.value[ymd]?.protein || 0,
      carbohydrates: foodMap.value[ymd]?.carbohydrates || 0,
      fat: foodMap.value[ymd]?.fat || 0,
      items: foodMap.value[ymd]?.items || 0,
      water: waterMap.value[ymd] || 0,
    })
  }
  return list
})

const stats = computed(() => {
  const list = days.value
  const loggedDays = list.filter((d) => d.items > 0).length
  const divisor = loggedDays || 1
  const sum = (k) => list.reduce((acc, d) => acc + d[k], 0)
  return {
    avgCalories: Math.round(sum('calories') / divisor),
    avgProtein: Math.round(sum('protein') / divisor),
    avgCarbs: Math.round(sum('carbohydrates') / divisor),
    avgFat: Math.round(sum('fat') / divisor),
    avgWater: Math.round(sum('water') / divisor),
    loggedDays,
  }
})

const calTarget = computed(() => num(goals.value?.daily_calories, 2000))
const waterTarget = computed(() => Math.max(250, num(goals.value?.daily_water_ml, 2000)))

const caloriePoints = computed(() => days.value.map((d) => ({ label: d.label, value: Math.round(d.calories) })))
const waterPoints = computed(() => days.value.map((d) => ({ label: d.label, value: Math.round(d.water) })))

async function load() {
  if (!auth.user) return
  loading.value = true
  try {
    const today = todayYmd()
    const start = localYmd(addDays(ymdToDate(today), -(range.value - 1)))
    const [food, water, g] = await Promise.all([
      foodTotalsByDay(auth.user.id, start, today),
      waterTotalsByDay(auth.user.id, start, today),
      getGoals(auth.user.id),
    ])
    foodMap.value = food
    waterMap.value = water
    goals.value = g
  } catch (err) {
    showError(err.message)
  } finally {
    loading.value = false
  }
}

watch(range, load)
onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1>{{ t('report_title') }}</h1>
        <p class="page-sub">{{ t('report_subtitle') }}</p>
      </div>
      <div class="segmented">
        <button
          v-for="opt in rangeOptions"
          :key="opt"
          type="button"
          :class="{ active: range === opt }"
          @click="range = opt"
        >
          {{ opt }} {{ lang === 'en' ? 'days' : 'hari' }}
        </button>
      </div>
    </div>

    <!-- Stat cards row -->
    <div class="grid grid-4">
      <div class="report-stat-card">
        <div class="report-stat-icon calories">
          <AppIcon name="flame" :size="18" />
        </div>
        <div class="report-stat-label">{{ t('avg_calories') }}</div>
        <div class="report-stat-value">{{ stats.avgCalories.toLocaleString() }}</div>
        <div class="report-stat-unit">kcal / day</div>
      </div>
      <div class="report-stat-card">
        <div class="report-stat-icon protein">
          <AppIcon name="heart" :size="18" />
        </div>
        <div class="report-stat-label">{{ t('avg_protein') }}</div>
        <div class="report-stat-value">{{ stats.avgProtein }}</div>
        <div class="report-stat-unit">g / day</div>
      </div>
      <div class="report-stat-card">
        <div class="report-stat-icon water">
          <AppIcon name="droplet" :size="18" />
        </div>
        <div class="report-stat-label">{{ t('avg_water') }}</div>
        <div class="report-stat-value">{{ stats.avgWater.toLocaleString() }}</div>
        <div class="report-stat-unit">ml / day</div>
      </div>
      <div class="report-stat-card">
        <div class="report-stat-icon logged">
          <AppIcon name="calendar" :size="18" />
        </div>
        <div class="report-stat-label">{{ t('days_logged') }}</div>
        <div class="report-stat-value">{{ stats.loggedDays }}</div>
        <div class="report-stat-unit">/ {{ range }} days</div>
      </div>
    </div>

    <!-- Macro averages -->
    <section class="card">
      <div class="card-header">
        <span class="card-title">{{ t('nutrition_trends') }}</span>
        <span class="badge badge-accent">{{ t('avg_label') || 'Average' }}</span>
      </div>
      <div class="card-body">
        <div class="report-macro-grid">
          <div class="report-macro-item">
            <div class="recap-block carbs" style="width:48px; height:48px; border-radius:13px; font-size:0.82rem">
              {{ stats.avgCarbs }}g
            </div>
            <div class="report-macro-info">
              <div class="report-macro-name">{{ t('carbohydrates') }}</div>
              <div class="progress-dark" style="max-width:200px; margin-top:6px">
                <div
                  class="progress-dark-bar"
                  :style="{ width: `${Math.min(100, num(goals?.daily_carbs) > 0 ? Math.round(stats.avgCarbs / num(goals?.daily_carbs) * 100) : 0)}%` }"
                />
              </div>
              <div class="text-xs muted" style="margin-top:4px">
                {{ t('target') }} {{ num(goals?.daily_carbs, 250) }}g
              </div>
            </div>
          </div>
          <div class="report-macro-item">
            <div class="recap-block protein" style="width:48px; height:48px; border-radius:13px; font-size:0.82rem">
              {{ stats.avgProtein }}g
            </div>
            <div class="report-macro-info">
              <div class="report-macro-name">{{ t('protein') }}</div>
              <div class="progress-dark" style="max-width:200px; margin-top:6px">
                <div
                  class="progress-dark-bar"
                  :style="{ width: `${Math.min(100, num(goals?.daily_protein) > 0 ? Math.round(stats.avgProtein / num(goals?.daily_protein) * 100) : 0)}%` }"
                />
              </div>
              <div class="text-xs muted" style="margin-top:4px">
                {{ t('target') }} {{ num(goals?.daily_protein, 100) }}g
              </div>
            </div>
          </div>
          <div class="report-macro-item">
            <div class="recap-block fat" style="width:48px; height:48px; border-radius:13px; font-size:0.82rem">
              {{ stats.avgFat }}g
            </div>
            <div class="report-macro-info">
              <div class="report-macro-name">{{ t('fat') }}</div>
              <div class="progress-dark" style="max-width:200px; margin-top:6px">
                <div
                  class="progress-dark-bar"
                  :style="{ width: `${Math.min(100, num(goals?.daily_fat) > 0 ? Math.round(stats.avgFat / num(goals?.daily_fat) * 100) : 0)}%` }"
                />
              </div>
              <div class="text-xs muted" style="margin-top:4px">
                {{ t('target') }} {{ num(goals?.daily_fat, 65) }}g
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Charts -->
    <div class="grid grid-2" style="align-items: start">
      <div class="card-dark" style="border-radius:20px; padding:20px">
        <div class="activity-title" style="margin-bottom:4px">{{ t('calorie_trend') }}</div>
        <div class="activity-kcal" style="margin-bottom:12px">
          {{ t('target') }} {{ calTarget.toLocaleString() }} kcal
        </div>
        <BarChart :points="caloriePoints" :target="calTarget" accent="rgba(167,218,186,0.85)" :height="110" />
      </div>

      <div class="card-dark" style="border-radius:20px; padding:20px">
        <div class="activity-title" style="margin-bottom:4px">{{ t('water_trend') }}</div>
        <div class="activity-kcal" style="margin-bottom:12px">
          {{ t('target') }} {{ waterTarget.toLocaleString() }} ml
        </div>
        <BarChart :points="waterPoints" :target="waterTarget" accent="rgba(90,172,224,0.85)" :height="110" />
      </div>
    </div>

    <!-- Summary table -->
    <section class="card">
      <div class="card-header">
        <span class="card-title">{{ t('daily_summary_table') }}</span>
      </div>
      <div class="table-scroll">
        <table class="table">
          <thead>
            <tr>
              <th>{{ t('date_label') }}</th>
              <th>{{ t('items') }}</th>
              <th>{{ t('calories') }}</th>
              <th>{{ t('protein') }}</th>
              <th>{{ t('carbohydrates') }}</th>
              <th>{{ t('fat') }}</th>
              <th>{{ t('water_intake') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in [...days].reverse()" :key="d.ymd">
              <td class="strong">{{ d.label }}</td>
              <td>{{ d.items }}</td>
              <td>{{ Math.round(d.calories) }}</td>
              <td>{{ Math.round(d.protein) }} g</td>
              <td>{{ Math.round(d.carbohydrates) }} g</td>
              <td>{{ Math.round(d.fat) }} g</td>
              <td>{{ Math.round(d.water) }} ml</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Stat cards */
.report-stat-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 18px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-shadow: var(--shadow-xs);
  transition: transform 0.2s;
}

.report-stat-card:hover { transform: translateY(-2px); }

.report-stat-icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  margin-bottom: 4px;
}

.report-stat-icon.calories { background: var(--danger-soft); color: var(--danger); }
.report-stat-icon.protein  { background: var(--pale); color: var(--navy); }
.report-stat-icon.water    { background: var(--info-soft); color: var(--info); }
.report-stat-icon.logged   { background: #f0eef9; color: #5a4ab5; }

[data-theme='dark'] .report-stat-icon.water  { background: #0e2535; color: #5aace0; }
[data-theme='dark'] .report-stat-icon.logged { background: #1e1a35; color: #9080e0; }

.report-stat-label {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.report-stat-value {
  font-family: var(--font-display);
  font-size: 1.7rem;
  font-weight: 800;
  color: var(--text);
  line-height: 1;
  letter-spacing: -0.02em;
}

.report-stat-unit {
  font-size: 0.75rem;
  color: var(--muted);
  font-weight: 500;
}

/* Macro grid */
.report-macro-grid {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.report-macro-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 0;
  border-bottom: 1px solid var(--border);
}

.report-macro-item:last-child { border-bottom: none; }

.report-macro-info { flex: 1; }

.report-macro-name {
  font-weight: 700;
  font-size: 0.88rem;
  color: var(--text);
}

/* Dark chart card overrides */
:deep(.chart-track) {
  background: rgba(255, 255, 255, 0.08);
  border-radius: 999px;
}

:deep(.chart-label) {
  color: rgba(255, 255, 255, 0.4);
}
</style>
