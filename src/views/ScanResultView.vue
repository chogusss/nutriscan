<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { createFoodLog, getFoodScan, getGoals, num, publicUrl } from '@/services/data'
import { showError, showSuccess } from '@/lib/toast'
import { toLocalInputValue } from '@/lib/datetime'
import AppIcon from '@/components/AppIcon.vue'
import MacroBar from '@/components/MacroBar.vue'
import DonutChart from '@/components/DonutChart.vue'
import Mascot from '@/components/Mascot.vue'

const props = defineProps({ id: { type: [String, Number], required: true } })

const { t, lang } = useI18n()
const auth = useAuthStore()
const router = useRouter()

const loading = ref(true)
const scan = ref(null)
const foods = ref([])
const goals = ref(null)
const mealType = ref('lunch')
const loggedAt = ref(toLocalInputValue(new Date()))
const saving = ref(false)

const mealOptions = ['breakfast', 'lunch', 'dinner', 'snack']

const COLORS = { protein: '#315C4B', carbs: '#A8C9B5', fat: '#E98578', fiber: '#5C9E86' }

const imageUrl = computed(() => (scan.value?.image_path ? publicUrl(scan.value.image_path) : ''))
const primaryFood = computed(() => foods.value[0] || null)

const totals = computed(() => {
  const acc = { calories: 0, protein: 0, carbohydrates: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
  for (const f of foods.value) {
    for (const k of Object.keys(acc)) acc[k] += num(f[k])
  }
  return acc
})

const confidencePercent = computed(() => {
  if (primaryFood.value?.confidence == null) return null
  return Math.round(num(primaryFood.value.confidence) * 100)
})

const calTargetPercent = computed(() =>
  num(goals.value?.daily_calories) > 0 ? Math.round((totals.value.calories / num(goals.value.daily_calories)) * 100) : 0
)

const macroSegments = computed(() => [
  { label: t('protein'), value: num(totals.value.protein), color: COLORS.protein },
  { label: t('carbohydrates'), value: num(totals.value.carbohydrates), color: COLORS.carbs },
  { label: t('fat'), value: num(totals.value.fat), color: COLORS.fat },
])

const insights = computed(() => {
  const list = []
  if (totals.value.protein >= 20) list.push(lang.value === 'en' ? 'High protein content supports muscle recovery and satiety.' : 'Kandungan protein cukup tinggi, baik untuk rasa kenyang dan pemeliharaan otot.')
  if (totals.value.fiber >= 5) list.push(lang.value === 'en' ? 'Good source of dietary fiber for digestive health.' : 'Sumber serat yang baik untuk membantu kesehatan pencernaan.')
  if (totals.value.sugar > 20) list.push(lang.value === 'en' ? 'Relatively high sugar — review the ingredients and portion size.' : 'Kandungan gula cukup tinggi — periksa kembali bahan dan ukuran porsinya.')
  if (totals.value.sodium > 900) list.push(lang.value === 'en' ? 'Elevated sodium estimate — review the seasoning and portion size.' : 'Estimasi natrium agak tinggi — periksa kembali bumbu dan ukuran porsinya.')
  if (list.length === 0) list.push(lang.value === 'en' ? 'Review this meal alongside your overall daily nutrition intake.' : 'Evaluasi komposisi makanan ini bersama keseluruhan asupan nutrisi harian Anda.')
  return list
})

const nutrientKeys = ['calories', 'protein', 'carbohydrates', 'fat', 'fiber', 'sugar', 'sodium']

function changePortion(food, event) {
  const previous = Number(food.portion)
  const next = Number(event.target.value)
  if (!Number.isFinite(next) || next <= 0 || next > 5000) {
    event.target.value = previous
    showError(language('Enter a valid portion between 1 and 5000.', 'Masukkan porsi yang valid antara 1 dan 5000.'))
    return
  }
  if (Number.isFinite(previous) && previous > 0) {
    for (const key of nutrientKeys) food[key] = Number((num(food[key]) * next / previous).toFixed(2))
  }
  food.portion = next
}

function removeFood(index) {
  foods.value.splice(index, 1)
}

function addFood() {
  foods.value.push({
    name: language('Additional Food', 'Makanan Tambahan'),
    portion: 100,
    portion_unit: 'gram',
    calories: 0,
    protein: 0,
    carbohydrates: 0,
    fat: 0,
    fiber: 0,
    sugar: 0,
    sodium: 0,
    description: '',
    confidence: null,
  })
}

function language(en, id) {
  return lang.value === 'en' ? en : id
}

async function load() {
  if (!auth.user) return
  loading.value = true
  try {
    const [row, g] = await Promise.all([getFoodScan(props.id, auth.user.id), getGoals(auth.user.id)])
    if (!row || !row.parsed_result?.foods?.length) {
      router.replace({ name: 'scan' })
      return
    }
    scan.value = row
    foods.value = row.parsed_result.foods.map((f) => ({ ...f }))
    goals.value = g
  } catch (err) {
    showError(err.message)
    router.replace({ name: 'scan' })
  } finally {
    loading.value = false
  }
}

async function save() {
  if (saving.value) return
  if (!auth.user || !scan.value || foods.value.length === 0) {
    showError(t('no_result'))
    return
  }
  if (foods.value.some(f => !String(f.name || '').trim() || !Number.isFinite(Number(f.portion)) || Number(f.portion) <= 0 || nutrientKeys.some(key => f[key] === '' || !Number.isFinite(Number(f[key])) || Number(f[key]) < 0))) {
    showError(language('Review food names, portions and nutrition values before saving.', 'Periksa nama makanan, porsi, dan nilai nutrisi sebelum menyimpan.'))
    return
  }
  saving.value = true
  try {
    const loggedIso = loggedAt.value ? new Date(loggedAt.value).toISOString() : new Date().toISOString()
    for (const f of foods.value) {
      await createFoodLog(auth.user.id, {
        food_scan_id: scan.value.id,
        meal_type: mealType.value,
        food_name: f.name,
        portion: f.portion,
        portion_unit: f.portion_unit || 'gram',
        calories: num(f.calories),
        protein: num(f.protein),
        carbohydrates: num(f.carbohydrates),
        fat: num(f.fat),
        fiber: num(f.fiber),
        sugar: num(f.sugar),
        sodium: num(f.sodium),
        description: f.description || null,
        confidence: f.confidence ?? null,
        image_path: scan.value.image_path || null,
        is_ai_estimate: true,
        logged_at: loggedIso,
      })
    }
    showSuccess(t('save_success'))
    router.push({ name: 'diary' })
  } catch (err) {
    showError(err.message)
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div v-if="loading" class="page">
    <div class="skeleton" style="height: 200px" />
  </div>

  <div v-else class="page">
    <div class="page-header">
      <div class="inline">
        <button type="button" class="btn btn-soft btn-sm" @click="router.push({ name: 'scan' })">
          <AppIcon name="back" :size="15" />
        </button>
        <h1>{{ t('scan_result_title') }}</h1>
      </div>
      <div class="inline">
        <span class="badge badge-accent">
          <AppIcon name="sparkle" :size="12" /> {{ t('ai_estimate_badge') }}
        </span>
        <span v-if="scan?.is_mock" class="badge badge-warn">{{ t('mock_mode_badge') }}</span>
      </div>
    </div>

    <div class="grid grid-2" style="align-items: start">
      <!-- Main result card -->
      <section class="card">
        <div class="result-hero">
          <img v-if="imageUrl" :src="imageUrl" alt="food" class="result-photo" />
          <div v-else class="result-photo result-photo-empty">
            <AppIcon name="utensils" :size="42" />
          </div>
        </div>
        <div class="card-body">
          <h2 style="margin-bottom: 4px">{{ primaryFood?.name }}</h2>
          <p class="page-sub" style="margin-bottom: 16px">
            <span class="badge" style="margin-right: 6px">{{ t('estimated_portion') }}</span>
            {{ primaryFood?.portion }} {{ primaryFood?.portion_unit }}
            <template v-if="confidencePercent !== null">
              · {{ t('scan_confidence') }} {{ confidencePercent }}%
            </template>
            <template v-if="auth.isAdmin && scan?.model_used"> · {{ scan.model_used }}</template>
          </p>

          <div class="calorie-pill">
            <span class="text-xs strong muted" style="text-transform: uppercase">{{ t('calories') }}</span>
            <div class="calorie-big">{{ Math.round(totals.calories) }} <small>kcal</small></div>
            <span class="page-sub" style="margin: 0">{{ calTargetPercent }}% {{ t('calorie_target') }}</span>
          </div>

          <div class="divider" />

          <div class="stack">
            <MacroBar :label="t('protein')" :value="Math.round(totals.protein)" :target="num(goals?.daily_protein)" :color="COLORS.protein" />
            <MacroBar :label="t('carbohydrates')" :value="Math.round(totals.carbohydrates)" :target="num(goals?.daily_carbs)" :color="COLORS.carbs" />
            <MacroBar :label="t('fat')" :value="Math.round(totals.fat)" :target="num(goals?.daily_fat)" :color="COLORS.fat" />
            <MacroBar :label="t('fiber')" :value="Math.round(totals.fiber)" :target="25" :color="COLORS.fiber" />
          </div>
        </div>
      </section>

      <!-- Side stats -->
      <section class="stack">
        <div class="card">
          <div class="card-header"><span class="card-title">{{ t('nutrition_breakdown') }}</span></div>
          <div class="card-body">
            <div class="breakdown">
              <DonutChart
                :segments="macroSegments"
                :size="132"
                :center-value="Math.round(totals.calories)"
                center-label="kcal"
              />
              <div class="donut-legend">
                <div v-for="seg in macroSegments" :key="seg.label" class="legend-row">
                  <span class="legend-dot" :style="{ background: seg.color }" />
                  <span class="legend-name">{{ seg.label }}</span>
                  <strong class="legend-val">{{ Math.round(seg.value) }} g</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><span class="card-title">{{ t('nutrition_facts') }}</span></div>
          <div class="card-body stack-sm text-sm">
            <div class="spread"><span>{{ t('sugar') }}</span><strong>{{ Math.round(totals.sugar) }} g</strong></div>
            <div class="spread"><span>{{ t('sodium') }}</span><strong>{{ Math.round(totals.sodium) }} mg</strong></div>
            <div class="spread"><span>{{ t('fiber') }}</span><strong>{{ Math.round(totals.fiber) }} g</strong></div>
            <div class="spread"><span>% {{ t('calorie_target') }}</span><strong>{{ calTargetPercent }}%</strong></div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><span class="card-title">{{ t('health_insights') }}</span></div>
          <div class="card-body">
            <div class="insight-box">
              <Mascot mood="wink" :size="62" />
              <p v-if="primaryFood?.description" class="text-sm" style="margin: 0">{{ primaryFood.description }}</p>
            </div>
            <ul class="insights">
              <li v-for="(item, i) in insights" :key="i">{{ item }}</li>
            </ul>
          </div>
        </div>
      </section>
    </div>

    <section class="card">
      <div class="card-header">
        <span class="card-title">{{ t('adjust_portions') }}</span>
        <button type="button" class="btn btn-soft btn-sm" @click="addFood">
          <AppIcon name="plus" :size="14" /> {{ t('add_item') }}
        </button>
      </div>
      <div class="card-body stack">
        <div v-for="(f, idx) in foods" :key="idx" class="food-edit-card">
          <div class="spread" style="margin-bottom: 10px">
            <strong>
              Item #{{ idx + 1 }}
              <span v-if="f.confidence != null" class="badge badge-accent" style="margin-left: 4px">
                {{ t('scan_confidence') }} {{ Math.round(num(f.confidence) * 100) }}%
              </span>
            </strong>
            <button type="button" class="btn btn-danger btn-sm" @click="removeFood(idx)">
              <AppIcon name="trash" :size="13" /> {{ t('delete') }}
            </button>
          </div>
          <div class="form-row">
            <div class="field" style="margin: 0">
              <label class="field-label">{{ t('food_name') }}</label>
              <input v-model="f.name" class="input" />
            </div>
            <div class="form-row" style="gap: 10px">
              <div class="field" style="margin: 0">
                <label class="field-label">{{ t('edit_portion') }}</label>
                <input :value="f.portion" type="number" min="1" max="5000" step="0.1" class="input" @change="changePortion(f, $event)" />
              </div>
              <div class="field" style="margin: 0">
                <label class="field-label">{{ t('portion_unit') }}</label>
                <input v-model="f.portion_unit" class="input" />
              </div>
            </div>
          </div>
          <div class="macro-inputs">
            <div class="field" style="margin: 0">
              <label class="field-label">{{ t('calories') }}</label>
              <input v-model.number="f.calories" type="number" step="0.1" min="0" class="input" />
            </div>
            <div class="field" style="margin: 0">
              <label class="field-label">{{ t('protein') }}</label>
              <input v-model.number="f.protein" type="number" step="0.1" min="0" class="input" />
            </div>
            <div class="field" style="margin: 0">
              <label class="field-label">{{ t('carbohydrates') }}</label>
              <input v-model.number="f.carbohydrates" type="number" step="0.1" min="0" class="input" />
            </div>
            <div class="field" style="margin: 0">
              <label class="field-label">{{ t('fat') }}</label>
              <input v-model.number="f.fat" type="number" step="0.1" min="0" class="input" />
            </div>
            <div class="field" style="margin: 0">
              <label class="field-label">{{ t('fiber') }}</label>
              <input v-model.number="f.fiber" type="number" step="0.1" min="0" class="input" />
            </div>
            <div class="field" style="margin: 0">
              <label class="field-label">{{ t('sodium') }} (mg)</label>
              <input v-model.number="f.sodium" type="number" step="1" min="0" class="input" />
            </div>
            <div class="field" style="margin: 0">
              <label class="field-label">{{ t('sugar') }} (g)</label>
              <input v-model.number="f.sugar" type="number" step="0.1" min="0" class="input" />
            </div>
          </div>
        </div>

        <div class="form-row">
          <div class="field" style="margin: 0">
            <label class="field-label">{{ t('meal_time') }}</label>
            <select v-model="mealType" class="select">
              <option v-for="m in mealOptions" :key="m" :value="m">{{ t(`meal_${m}`) }}</option>
            </select>
          </div>
          <div class="field" style="margin: 0">
            <label class="field-label">{{ t('date_time') }}</label>
            <input v-model="loggedAt" type="datetime-local" class="input" />
          </div>
        </div>

        <div class="alert">
          <AppIcon name="info" :size="15" /> {{ t('scan_disclaimer') }}
        </div>

        <div class="inline">
          <button type="button" class="btn btn-primary" style="flex: 2; min-width: 220px" :disabled="saving" @click="save">
            <AppIcon name="check" :size="16" />
            {{ saving ? t('loading') : t('scan_save_to_diary') }}
          </button>
          <button type="button" class="btn btn-secondary" style="flex: 1" @click="router.push({ name: 'scan' })">
            <AppIcon name="refresh" :size="15" /> {{ t('analysis_another') }}
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.result-hero {
  border-radius: var(--radius) var(--radius) 0 0;
  overflow: hidden;
}

.result-photo {
  width: 100%;
  max-height: 280px;
  object-fit: cover;
  display: block;
}

.result-photo-empty {
  height: 200px;
  display: grid;
  place-items: center;
  background: var(--surface-2);
  color: var(--muted);
}

.calorie-pill {
  background: var(--pale);
  border: 1px solid var(--pale-2);
  border-radius: var(--radius);
  padding: 14px 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 14px 0;
}

.calorie-big {
  font-size: 2.2rem;
  font-weight: 800;
  color: var(--navy);
  line-height: 1.1;
  font-family: var(--font-display);
  letter-spacing: -0.02em;
}

.calorie-big small {
  font-size: 0.9rem;
  font-weight: 700;
}

.breakdown {
  display: flex;
  align-items: center;
  gap: 20px;
  color: var(--text);
}

.donut-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.legend-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.84rem;
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex: none;
}

.legend-name {
  color: var(--text-soft);
}

.legend-val {
  margin-left: auto;
  font-weight: 700;
}

.insight-box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--radius);
  background: var(--pale);
  border: 1px solid var(--pale-2);
  margin-bottom: 12px;
}

.insights {
  margin: 0;
  padding-left: 18px;
  font-size: 0.84rem;
  color: var(--text-soft);
  line-height: 1.65;
}

.food-edit-card {
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  background: var(--pale-2);
}

.macro-inputs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

@media (max-width: 560px) {
  .macro-inputs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .breakdown {
    flex-direction: column;
  }
}
/* Responsive feature layout */
@media screen and (max-width:767px){.macro-inputs{grid-template-columns:repeat(2,minmax(0,1fr))}.macro-inputs>*{min-width:0}}
</style>
