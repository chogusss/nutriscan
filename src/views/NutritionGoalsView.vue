<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { foodTotalsByDay, getGoals, num, todayYmd, upsertGoals, waterTotalsByDay } from '@/services/data'
import { showError, showSuccess } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'
import DonutChart from '@/components/DonutChart.vue'

const { t } = useI18n()
const auth = useAuthStore()

const loading = ref(true)
const saving = ref(false)

const goals = ref({
  daily_calories: 2000,
  daily_protein: 100,
  daily_carbs: 250,
  daily_fat: 65,
  daily_water_ml: 2000,
})

const consumed = ref({ calories: 0, protein: 0, carbohydrates: 0, fat: 0, water: 0 })

const COLORS = {
  calories: '#315C4B',
  protein: '#5C9E86',
  carbs: '#A8C9B5',
  fat: '#E98578',
  water: '#7FB69B',
}

function percent(value, target) {
  const tgt = num(target)
  if (tgt <= 0) return 0
  return Math.round((num(value) / tgt) * 100)
}

function ring(value, target, color) {
  const tgt = num(target)
  const val = Math.max(0, num(value))
  const capped = tgt > 0 ? Math.min(val, tgt) : val
  const rest = tgt > 0 ? Math.max(0, tgt - val) : 0
  return [
    { label: 'value', value: capped, color },
    { label: 'rest', value: rest, color: 'var(--surface-2)' },
  ]
}

const cards = computed(() => [
  {
    key: 'calories',
    label: t('calories'),
    unit: 'kcal',
    value: consumed.value.calories,
    target: goals.value.daily_calories,
    color: COLORS.calories,
    icon: 'flame',
  },
  {
    key: 'protein',
    label: t('protein'),
    unit: 'g',
    value: consumed.value.protein,
    target: goals.value.daily_protein,
    color: COLORS.protein,
    icon: 'heart',
  },
  {
    key: 'carbs',
    label: t('carbohydrates'),
    unit: 'g',
    value: consumed.value.carbohydrates,
    target: goals.value.daily_carbs,
    color: COLORS.carbs,
    icon: 'apple',
  },
  {
    key: 'fat',
    label: t('fat'),
    unit: 'g',
    value: consumed.value.fat,
    target: goals.value.daily_fat,
    color: COLORS.fat,
    icon: 'droplet',
  },
])

const waterPercent = computed(() => percent(consumed.value.water, goals.value.daily_water_ml))

async function load() {
  if (!auth.user) return
  loading.value = true
  try {
    const today = todayYmd()
    const [g, totals, waterMap] = await Promise.all([
      getGoals(auth.user.id),
      foodTotalsByDay(auth.user.id, today, today),
      waterTotalsByDay(auth.user.id, today, today),
    ])
    if (g) goals.value = { ...goals.value, ...g }
    const day = totals[today] || {}
    consumed.value = {
      calories: num(day.calories),
      protein: num(day.protein),
      carbohydrates: num(day.carbohydrates),
      fat: num(day.fat),
      water: num(waterMap[today]),
    }
  } catch (err) {
    showError(err.message)
  } finally {
    loading.value = false
  }
}

async function save() {
  if (!auth.user) return
  saving.value = true
  try {
    await upsertGoals(auth.user.id, {
      daily_calories: num(goals.value.daily_calories, 2000),
      daily_protein: num(goals.value.daily_protein, 100),
      daily_carbs: num(goals.value.daily_carbs, 250),
      daily_fat: num(goals.value.daily_fat, 65),
      daily_water_ml: num(goals.value.daily_water_ml, 2000),
    })
    showSuccess(t('goals_saved'))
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
        <h1>{{ t('goals_title') }}</h1>
        <p class="page-sub">{{ t('goals_subtitle') }}</p>
      </div>
      <span class="badge badge-accent">
        <AppIcon name="target" :size="13" /> {{ t('goal_progress') }}
      </span>
    </div>

    <!-- Goal progress rings -->
    <div class="grid grid-4">
      <div v-for="c in cards" :key="c.key" class="goal-ring-card">
        <div class="goal-ring-top">
          <div class="nutri-icon" :class="c.key === 'carbs' ? 'carbs' : c.key">
            <AppIcon :name="c.icon" :size="17" />
          </div>
          <span class="goal-ring-pct" :style="{ color: c.color }">
            {{ percent(c.value, c.target) }}%
          </span>
        </div>
        <div class="goal-ring-chart">
          <DonutChart
            :segments="ring(c.value, c.target, c.color)"
            :size="100"
            :thickness="10"
            :center-value="`${percent(c.value, c.target)}%`"
          />
        </div>
        <div class="goal-ring-label">{{ c.label }}</div>
        <div class="goal-ring-val">
          {{ Math.round(c.value) }}<span class="muted"> / {{ Math.round(num(c.target)) }}{{ c.unit }}</span>
        </div>
      </div>
    </div>

    <!-- Water goal banner -->
    <div class="water-goal-banner">
      <div class="water-goal-left">
        <div class="water-goal-icon">
          <AppIcon name="droplet" :size="20" />
        </div>
        <div>
          <div class="water-goal-name">{{ t('nav_water') }}</div>
          <div class="water-goal-val">
            {{ Math.round(consumed.water).toLocaleString() }}
            <span class="muted"> / {{ Math.round(num(goals.daily_water_ml)).toLocaleString() }} ml</span>
          </div>
        </div>
      </div>
      <div class="water-goal-right">
        <span class="water-goal-pct">{{ waterPercent }}%</span>
        <div class="progress" style="width:140px; height:8px">
          <div
            class="progress-bar"
            :style="{ width: `${Math.min(100, waterPercent)}%`, background: '#2a7fa5' }"
          />
        </div>
      </div>
    </div>

    <!-- Edit goals form -->
    <section class="card">
      <div class="card-header">
        <span class="card-title">{{ t('update_goals') }}</span>
      </div>
      <div class="card-body stack">
        <div class="field" style="margin: 0">
          <label class="field-label">{{ t('goal_calories_daily') }} (kcal)</label>
          <input v-model.number="goals.daily_calories" type="number" min="0" class="input" />
        </div>
        <div class="form-row">
          <div class="field" style="margin: 0">
            <label class="field-label">{{ t('goal_protein_daily') }} (g)</label>
            <input v-model.number="goals.daily_protein" type="number" min="0" class="input" />
          </div>
          <div class="field" style="margin: 0">
            <label class="field-label">{{ t('goal_carbs_daily') }} (g)</label>
            <input v-model.number="goals.daily_carbs" type="number" min="0" class="input" />
          </div>
        </div>
        <div class="form-row">
          <div class="field" style="margin: 0">
            <label class="field-label">{{ t('goal_fat_daily') }} (g)</label>
            <input v-model.number="goals.daily_fat" type="number" min="0" class="input" />
          </div>
          <div class="field" style="margin: 0">
            <label class="field-label">{{ t('goal_water_daily') }} (ml)</label>
            <input v-model.number="goals.daily_water_ml" type="number" min="0" step="100" class="input" />
          </div>
        </div>
        <button
          type="button"
          class="btn btn-primary"
          style="align-self: flex-start"
          :disabled="saving"
          @click="save"
        >
          <AppIcon name="check" :size="15" />
          {{ saving ? t('loading') : t('update_goals') }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Goal ring cards */
.goal-ring-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 18px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  box-shadow: var(--shadow-xs);
  text-align: center;
  transition: transform 0.2s, box-shadow 0.2s;
}

.goal-ring-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-sm);
}

.goal-ring-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.goal-ring-pct {
  font-size: 0.8rem;
  font-weight: 800;
  background: var(--surface-2);
  padding: 2px 8px;
  border-radius: var(--radius-pill);
}

.goal-ring-chart { margin: 4px 0; }

.goal-ring-label {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--muted);
}

.goal-ring-val {
  font-family: var(--font-display);
  font-size: 1rem;
  font-weight: 800;
  color: var(--text);
  line-height: 1.2;
}

.goal-ring-val .muted {
  font-size: 0.75rem;
  font-weight: 600;
}

/* Water goal banner */
.water-goal-banner {
  background: linear-gradient(135deg, #d8eef9 0%, #e8f4fd 100%);
  border: 1px solid #b0d8ee;
  border-radius: 18px;
  padding: 18px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

[data-theme='dark'] .water-goal-banner {
  background: linear-gradient(135deg, #0e2535 0%, #142a40 100%);
  border-color: #1a3a50;
}

.water-goal-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.water-goal-icon {
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: #2a7fa5;
  color: white;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  box-shadow: 0 4px 12px rgba(42, 127, 165, 0.3);
}

.water-goal-name {
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--text);
  margin-bottom: 2px;
}

.water-goal-val {
  font-family: var(--font-display);
  font-size: 1.2rem;
  font-weight: 800;
  color: var(--text);
  line-height: 1;
}

.water-goal-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.water-goal-pct {
  font-weight: 800;
  font-size: 1.1rem;
  color: #2a7fa5;
  min-width: 44px;
  text-align: right;
}
/* Responsive feature layout */
@media screen and (max-width:767px){.water-goal-banner{flex-wrap:wrap;gap:12px}.water-goal-banner>*{min-width:0;max-width:100%}}
</style>
