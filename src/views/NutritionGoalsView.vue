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

    <!-- Goal progress -->
    <section>
      <div class="grid grid-4">
        <div v-for="c in cards" :key="c.key" class="card goal-card">
          <div class="card-body ring-card">
            <DonutChart
              :segments="ring(c.value, c.target, c.color)"
              :size="122"
              :thickness="12"
              :center-value="`${percent(c.value, c.target)}%`"
            />
            <div class="goal-meta">
              <span class="nutri-icon" :class="c.key === 'carbs' ? 'carbs' : c.key">
                <AppIcon :name="c.icon" :size="16" />
              </span>
              <div>
                <div class="goal-label">{{ c.label }}</div>
                <div class="goal-value">
                  {{ Math.round(c.value) }}<span class="muted"> / {{ Math.round(num(c.target)) }} {{ c.unit }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Water goal -->
      <div class="card water-goal">
        <div class="card-body">
          <div class="spread" style="margin-bottom: 10px">
            <div class="goal-meta">
              <span class="nutri-icon water"><AppIcon name="droplet" :size="16" /></span>
              <div>
                <div class="goal-label">{{ t('nav_water') }}</div>
                <div class="goal-value">
                  {{ Math.round(consumed.water) }}<span class="muted"> / {{ Math.round(num(goals.daily_water_ml)) }} ml</span>
                </div>
              </div>
            </div>
            <strong class="goal-percent">{{ waterPercent }}%</strong>
          </div>
          <div class="progress" style="height: 12px">
            <div class="progress-bar" :style="{ width: `${Math.min(100, waterPercent)}%`, background: COLORS.water }" />
          </div>
        </div>
      </div>
    </section>

    <!-- Update goals -->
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
        <button type="button" class="btn btn-primary" style="align-self: flex-start" :disabled="saving" @click="save">
          <AppIcon name="check" :size="16" />
          {{ saving ? t('loading') : t('update_goals') }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.goal-card .ring-card {
  gap: 10px;
}

.goal-meta {
  display: flex;
  align-items: center;
  gap: 10px;
}

.goal-label {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text);
}

.goal-value {
  font-size: 0.88rem;
  font-weight: 800;
  color: var(--text);
}

.goal-value .muted {
  font-weight: 600;
  font-size: 0.78rem;
}

.goal-percent {
  font-size: 1.05rem;
  font-weight: 800;
  color: var(--green);
}

.water-goal {
  margin-top: 20px;
}

.nutri-icon.water {
  background: #e8f4fd;
  color: #3a8fc4;
}

:global([data-theme='dark']) .nutri-icon.water {
  background: #1a2a3a;
  color: #6ab4e0;
}
</style>
