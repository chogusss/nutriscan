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

    <div class="grid grid-4">
      <div class="stat">
        <div class="stat-label">{{ t('avg_calories') }}</div>
        <div class="stat-value">{{ stats.avgCalories.toLocaleString() }} <small>kcal</small></div>
      </div>
      <div class="stat">
        <div class="stat-label">{{ t('avg_protein') }}</div>
        <div class="stat-value">{{ stats.avgProtein }} <small>g</small></div>
      </div>
      <div class="stat">
        <div class="stat-label">{{ t('avg_water') }}</div>
        <div class="stat-value">{{ stats.avgWater.toLocaleString() }} <small>ml</small></div>
      </div>
      <div class="stat">
        <div class="stat-label">{{ t('days_logged') }}</div>
        <div class="stat-value">{{ stats.loggedDays }} <small>/ {{ range }}</small></div>
      </div>
    </div>

    <section class="card">
      <div class="card-header">
        <span class="card-title">{{ t('nutrition_trends') }}</span>
      </div>
      <div class="card-body stack">
        <MacroBar
          :label="t('protein_progress')"
          :value="stats.avgProtein"
          :target="num(goals?.daily_protein)"
          color="#315C4B"
        />
        <MacroBar
          :label="t('carbs_progress')"
          :value="stats.avgCarbs"
          :target="num(goals?.daily_carbs)"
          color="#A8C9B5"
        />
        <MacroBar
          :label="t('fat_progress')"
          :value="stats.avgFat"
          :target="num(goals?.daily_fat)"
          color="#E98578"
        />
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <span class="card-title">{{ t('calorie_trend') }}</span>
        <span class="badge">{{ t('target') }} {{ calTarget.toLocaleString() }} kcal</span>
      </div>
      <div class="card-body">
        <BarChart :points="caloriePoints" :target="calTarget" />
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <span class="card-title">{{ t('water_trend') }}</span>
        <span class="badge">{{ t('target') }} {{ waterTarget.toLocaleString() }} ml</span>
      </div>
      <div class="card-body">
        <BarChart :points="waterPoints" :target="waterTarget" accent="var(--accent)" />
      </div>
    </section>

    <section class="card">
      <div class="card-header"><span class="card-title">{{ t('daily_summary_table') }}</span></div>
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
