<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import {
  addWaterLog,
  createFoodLog,
  getGoals,
  listFoodLogsByDate,
  listWaterLogsByDate,
  num,
  recentFoodLogs,
  todayYmd,
} from '@/services/data'
import { showError, showSuccess } from '@/lib/toast'
import { formatTime } from '@/lib/datetime'
import AppIcon from '@/components/AppIcon.vue'
import DonutChart from '@/components/DonutChart.vue'
import MacroBar from '@/components/MacroBar.vue'
import AppModal from '@/components/AppModal.vue'

const { t, lang } = useI18n()
const auth = useAuthStore()
const router = useRouter()

const loading = ref(true)
const logs = ref([])
const waterMl = ref(0)
const goals = ref(null)
const recent = ref([])
const libraryOpen = ref(false)
const librarySearch = ref('')

const COLORS = { protein: '#36A879', carbs: '#0A2A4D', fat: '#F5A623', water: '#2F80ED' }

const healthyMeals = computed(() => {
  const en = lang.value === 'en'
  return [
    { name: en ? 'Grilled Salmon & Quinoa Bowl' : 'Salmon Panggang & Quinoa Bowl', cal: 460, pro: 36, carb: 42, fat: 16, portion: 320, tag: en ? 'High Protein' : 'Tinggi Protein' },
    { name: en ? 'Oatmeal, Egg & Avocado Toast' : 'Oatmeal, Telur Rebus & Alpukat', cal: 385, pro: 19, carb: 44, fat: 15, portion: 260, tag: en ? 'Balanced Breakfast' : 'Sarapan Seimbang' },
    { name: en ? 'Chicken Breast Gado-Gado Salad' : 'Salad Dada Ayam & Sayur Segar', cal: 340, pro: 31, carb: 24, fat: 12, portion: 300, tag: en ? 'Low Sugar' : 'Rendah Gula' },
  ]
})

const foodLibrary = [
  { name: 'Nasi Putih (1 porsi)', portion: 150, unit: 'gram', cal: 195, pro: 4, carb: 42, fat: 0.4 },
  { name: 'Dada Ayam Panggang', portion: 120, unit: 'gram', cal: 198, pro: 37, carb: 0, fat: 4.3 },
  { name: 'Telur Rebus (2 butir)', portion: 100, unit: 'gram', cal: 155, pro: 13, carb: 1.1, fat: 11 },
  { name: 'Tempe Goreng / Kukus', portion: 80, unit: 'gram', cal: 154, pro: 14, carb: 7.5, fat: 8.8 },
  { name: 'Greek Yogurt & Beri', portion: 170, unit: 'gram', cal: 135, pro: 14, carb: 12, fat: 2.8 },
  { name: 'Pisang Cavendish', portion: 120, unit: 'gram', cal: 107, pro: 1.3, carb: 27, fat: 0.4 },
]

const filteredLibrary = computed(() => {
  const q = librarySearch.value.trim().toLowerCase()
  if (!q) return foodLibrary
  return foodLibrary.filter((f) => f.name.toLowerCase().includes(q))
})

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

const calTarget = computed(() => num(goals.value?.daily_calories, 2000))
const calRemaining = computed(() => calTarget.value - totals.value.calories)
const calPercent = computed(() => (calTarget.value > 0 ? Math.min(100, Math.round((totals.value.calories / calTarget.value) * 100)) : 0))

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

const waterTarget = computed(() => Math.max(250, num(goals.value?.daily_water_ml, 2000)))
const waterPercent = computed(() => Math.min(100, Math.round((waterMl.value / waterTarget.value) * 100)))

const recentMeals = computed(() => recent.value.slice(0, 4))

function mealLabel(type) {
  return t(`meal_${type}`)
}

const today = new Date()
const todayLabel = computed(() =>
  today.toLocaleDateString(lang.value === 'en' ? 'en-GB' : 'id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
)

async function load() {
  if (!auth.user) return
  loading.value = true
  try {
    const [g, todayLogs, waterLogs, recentRows] = await Promise.all([
      getGoals(auth.user.id),
      listFoodLogsByDate(auth.user.id, todayYmd()),
      listWaterLogsByDate(auth.user.id, todayYmd()),
      recentFoodLogs(auth.user.id, 5),
    ])
    goals.value = g
    logs.value = todayLogs
    waterMl.value = waterLogs.reduce((sum, w) => sum + num(w.amount_ml), 0)
    recent.value = recentRows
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

async function quickLog(meal) {
  if (!auth.user) return
  try {
    await createFoodLog(auth.user.id, {
      meal_type: 'lunch',
      food_name: meal.name,
      portion: meal.portion || 250,
      portion_unit: 'gram',
      calories: meal.cal,
      protein: meal.pro,
      carbohydrates: meal.carb,
      fat: meal.fat,
    })
    showSuccess(`${meal.name} — ${t('log')}`)
    libraryOpen.value = false
    await load()
  } catch (err) {
    showError(err.message)
  }
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div class="inline">
        <div class="dash-avatar">{{ firstName.charAt(0).toUpperCase() }}</div>
        <div>
          <div class="text-xs muted strong">{{ greeting }},</div>
          <h1 style="font-size: 1.4rem">{{ firstName }}!</h1>
        </div>
      </div>
      <RouterLink :to="{ name: 'settings' }" class="btn btn-soft btn-sm">
        <AppIcon name="settings" :size="15" />
        {{ t('nav_settings') }}
      </RouterLink>
    </div>

    <div class="grid grid-2" style="align-items: stretch">
      <section class="hero-navy">
        <div class="spread" style="align-items: flex-start; gap: 14px">
          <div>
            <div class="hero-eyebrow">{{ todayLabel }}</div>
            <h2 style="color: #fff">{{ t('hero_track_title') }}</h2>
            <div class="hero-kpi">
              {{ Math.round(totals.calories) }} <small>/ {{ Math.round(calTarget) }} kcal</small>
            </div>
            <div class="hero-remaining">
              {{ calRemaining >= 0 ? `${t('calories_remaining')}: ${Math.round(calRemaining)} kcal` : `${t('calories_over')}: ${Math.round(Math.abs(calRemaining))} kcal` }}
            </div>
          </div>
          <DonutChart
            :segments="[{ label: 'kcal', value: calPercent, color: '#ffffff' }]"
            :size="88"
            :thickness="10"
            :center-value="`${calPercent}%`"
            track-color="rgba(255,255,255,0.18)"
          />
        </div>

        <div class="spread" style="margin-top: 18px; gap: 12px">
          <RouterLink :to="{ name: 'scan' }" class="hero-scan-cta">
            <span>{{ t('scan_your_food') }}</span>
            <span class="cta-circle"><AppIcon name="forward" :size="15" /></span>
          </RouterLink>
          <button type="button" class="hero-water-btn" @click="quickWater">
            +250 ml <span class="muted" style="color: #c7dbf0">{{ waterMl }}/{{ waterTarget }} ml</span>
          </button>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <span class="card-title">{{ t('today_summary') }}</span>
          <RouterLink :to="{ name: 'report' }" class="text-xs strong">{{ t('nav_statistics') }} &rsaquo;</RouterLink>
        </div>
        <div class="card-body">
          <div class="donut-wrap">
            <DonutChart
              :segments="macroSegments"
              :size="124"
              :center-value="Math.round(totals.calories)"
              center-label="kcal"
            />
            <div class="stack" style="flex: 1; min-width: 170px">
              <MacroBar :label="t('protein')" :value="Math.round(totals.protein)" :target="num(goals?.daily_protein)" :color="COLORS.protein" />
              <MacroBar :label="t('carbohydrates')" :value="Math.round(totals.carbohydrates)" :target="num(goals?.daily_carbs)" :color="COLORS.carbs" />
              <MacroBar :label="t('fat')" :value="Math.round(totals.fat)" :target="num(goals?.daily_fat)" :color="COLORS.fat" />
            </div>
          </div>

          <div class="water-mini">
            <AppIcon name="droplet" :size="18" />
            <div style="flex: 1">
              <div class="spread text-xs strong" style="margin-bottom: 4px">
                <span>{{ t('water_intake') }}</span>
                <span>{{ waterPercent }}% ({{ waterMl }} ml)</span>
              </div>
              <div class="progress">
                <div class="progress-bar" :style="{ width: `${waterPercent}%`, background: COLORS.water }" />
              </div>
            </div>
            <RouterLink :to="{ name: 'water' }" class="btn btn-secondary btn-sm">{{ t('nav_water') }}</RouterLink>
          </div>
        </div>
      </section>
    </div>

    <section>
      <h2 style="margin-bottom: 12px">{{ t('quick_actions') }}</h2>
      <div class="quick-grid">
        <RouterLink :to="{ name: 'scan' }" class="quick-bubble-item">
          <span class="quick-bubble-icon"><AppIcon name="scan" :size="22" /></span>
          <span>{{ t('nav_scan') }}</span>
        </RouterLink>
        <RouterLink :to="{ name: 'diary' }" class="quick-bubble-item">
          <span class="quick-bubble-icon"><AppIcon name="calendar" :size="22" /></span>
          <span>{{ t('food_history') }}</span>
        </RouterLink>
        <RouterLink :to="{ name: 'report' }" class="quick-bubble-item">
          <span class="quick-bubble-icon"><AppIcon name="chart" :size="22" /></span>
          <span>{{ t('nutrition_goals') }}</span>
        </RouterLink>
        <button type="button" class="quick-bubble-item" @click="libraryOpen = true">
          <span class="quick-bubble-icon"><AppIcon name="book" :size="22" /></span>
          <span>{{ t('food_library') }}</span>
        </button>
      </div>
    </section>

    <div class="grid grid-2" style="align-items: start">
      <section class="card">
        <div class="card-header">
          <span class="card-title">{{ t('recent_meals') }}</span>
          <RouterLink :to="{ name: 'diary' }" class="text-xs strong">{{ t('food_history') }} &rarr;</RouterLink>
        </div>
        <div v-if="recentMeals.length === 0" class="empty">
          <p style="margin-bottom: 12px">{{ t('no_meals_today') }}</p>
          <RouterLink :to="{ name: 'scan' }" class="btn btn-primary btn-sm">{{ t('scan_your_food') }}</RouterLink>
        </div>
        <div v-else class="row-list">
          <RouterLink
            v-for="meal in recentMeals"
            :key="meal.id"
            :to="{ name: 'diary' }"
            class="row"
          >
            <div class="row-thumb"><AppIcon name="utensils" :size="18" /></div>
            <div class="row-main">
              <div class="row-title">
                {{ meal.food_name }}
                <span v-if="meal.is_ai_estimate" class="badge badge-accent" style="margin-left: 5px">{{ t('ai_estimate_badge') }}</span>
              </div>
              <div class="row-sub">
                {{ mealLabel(meal.meal_type) }} · {{ formatTime(meal.logged_at, lang) }} · P {{ Math.round(num(meal.protein)) }}g · C {{ Math.round(num(meal.carbohydrates)) }}g · F {{ Math.round(num(meal.fat)) }}g
              </div>
            </div>
            <div class="row-meta">{{ Math.round(num(meal.calories)) }} <small class="muted">kcal</small></div>
          </RouterLink>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <span class="card-title">{{ t('healthy_recommendations') }}</span>
          <span class="badge badge-accent">{{ t('smart_picks') }}</span>
        </div>
        <div class="row-list">
          <div v-for="hm in healthyMeals" :key="hm.name" class="row">
            <div class="row-thumb" style="background: var(--accent-soft); color: var(--accent)">
              <AppIcon name="leaf" :size="18" />
            </div>
            <div class="row-main">
              <div class="row-title">
                {{ hm.name }}
                <span class="badge badge-accent" style="margin-left: 5px">{{ hm.tag }}</span>
              </div>
              <div class="row-sub">{{ hm.cal }} kcal · P {{ hm.pro }}g · C {{ hm.carb }}g · F {{ hm.fat }}g</div>
            </div>
            <button type="button" class="btn btn-soft btn-sm" @click="quickLog(hm)">+ {{ t('log') }}</button>
          </div>
        </div>
      </section>
    </div>

    <AppModal v-model="libraryOpen" :title="t('food_library')">
      <div class="field" style="margin-bottom: 12px">
        <div class="search-pill">
          <AppIcon name="search" :size="16" />
          <input v-model="librarySearch" type="text" :placeholder="t('search_food_placeholder')" />
        </div>
      </div>
      <div class="row-list">
        <div v-for="item in filteredLibrary" :key="item.name" class="row" style="padding-left: 0; padding-right: 0">
          <div class="row-thumb"><AppIcon name="utensils" :size="18" /></div>
          <div class="row-main">
            <div class="row-title">{{ item.name }}</div>
            <div class="row-sub">{{ item.cal }} kcal · {{ item.portion }} {{ item.unit }} · P {{ item.pro }}g · C {{ item.carb }}g · F {{ item.fat }}g</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" @click="quickLog(item)">+ {{ t('log') }}</button>
        </div>
      </div>
    </AppModal>
  </div>
</template>

<style scoped>
.dash-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent);
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 1.05rem;
}
.hero-navy {
  background: linear-gradient(150deg, var(--primary), var(--primary-hover));
  border-radius: var(--radius-lg);
  padding: 24px;
  color: #fff;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 18px;
}
.hero-eyebrow {
  font-size: 0.72rem;
  font-weight: 700;
  color: #c7dbf0;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.hero-kpi {
  font-size: 2rem;
  font-weight: 800;
  line-height: 1.1;
  margin-top: 8px;
  letter-spacing: -0.03em;
}
.hero-kpi small {
  font-size: 0.82rem;
  font-weight: 600;
  color: #c7dbf0;
}
.hero-remaining {
  font-size: 0.8rem;
  font-weight: 600;
  color: #c7dbf0;
  margin-top: 4px;
}
.hero-scan-cta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: #fff;
  color: var(--primary);
  padding: 11px 16px;
  border-radius: 999px;
  font-weight: 800;
  font-size: 0.88rem;
}
.hero-scan-cta:hover {
  text-decoration: none;
}
.cta-circle {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--primary);
  color: #fff;
  display: grid;
  place-items: center;
}
.hero-water-btn {
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  border: none;
  border-radius: var(--radius-sm);
  padding: 10px 14px;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
  font-family: inherit;
}
.water-mini {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--surface-2);
  padding: 12px 14px;
  border-radius: var(--radius);
  margin-top: 16px;
  color: var(--primary);
}
.row-thumb {
  width: 42px;
  height: 42px;
  border-radius: 11px;
  background: var(--surface-2);
  color: var(--muted);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.quick-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.quick-bubble-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px 10px;
  font-weight: 700;
  font-size: 0.82rem;
  color: var(--text);
  box-shadow: var(--shadow-sm);
  cursor: pointer;
  font-family: inherit;
  text-align: center;
}
.quick-bubble-item:hover {
  text-decoration: none;
  border-color: var(--accent);
}
.quick-bubble-icon {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--accent-soft);
  color: var(--accent);
  display: grid;
  place-items: center;
}
.search-pill {
  display: flex;
  align-items: center;
  gap: 9px;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  padding: 9px 14px;
  color: var(--muted);
}
.search-pill input {
  border: none;
  outline: none;
  background: transparent;
  font-family: inherit;
  font-size: 0.9rem;
  color: var(--text);
  width: 100%;
}
@media (max-width: 560px) {
  .quick-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
