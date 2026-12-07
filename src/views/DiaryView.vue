<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import {
  createFoodLog,
  deleteFoodLog,
  listFoodLogsByDate,
  num,
  publicUrl,
  todayYmd,
  updateFoodLog,
} from '@/services/data'
import { showError, showSuccess } from '@/lib/toast'
import { formatDateLong, formatTime, toLocalInputValue } from '@/lib/datetime'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import Mascot from '@/components/Mascot.vue'
import { RouterLink } from 'vue-router'

const { t, lang } = useI18n()
const auth = useAuthStore()

const date = ref(todayYmd())
const logs = ref([])
const loading = ref(true)
const modalOpen = ref(false)
const saving = ref(false)
const editing = ref(null)

const route = useRoute()
const search = ref(typeof route.query.q === 'string' ? route.query.q : '')
watch(() => route.query.q, value => { search.value = typeof value === 'string' ? value : '' })
const mealFilter = ref('all')

const mealOptions = ['breakfast', 'lunch', 'dinner', 'snack']

function emptyForm() {
  return {
    food_name: '',
    meal_type: 'lunch',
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
    logged_at: toLocalInputValue(new Date()),
  }
}

const form = ref(emptyForm())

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

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return logs.value.filter((l) => {
    if (mealFilter.value !== 'all' && l.meal_type !== mealFilter.value) return false
    if (q && !String(l.food_name || '').toLowerCase().includes(q)) return false
    return true
  })
})

const grouped = computed(() =>
  mealOptions
    .map((m) => ({ type: m, items: filtered.value.filter((l) => l.meal_type === m) }))
    .filter((g) => g.items.length > 0)
)

function mealCalories(items) {
  return Math.round(items.reduce((sum, i) => sum + num(i.calories), 0))
}

function thumb(row) {
  return row.image_path ? publicUrl(row.image_path) : ''
}

async function load() {
  if (!auth.user) return
  loading.value = true
  try {
    logs.value = await listFoodLogsByDate(auth.user.id, date.value)
  } catch (err) {
    showError(err.message)
  } finally {
    loading.value = false
  }
}

function openAdd() {
  editing.value = null
  form.value = emptyForm()
  form.value.logged_at = `${date.value}T${toLocalInputValue(new Date()).split('T')[1]}`
  modalOpen.value = true
}

function openEdit(row) {
  editing.value = row
  form.value = {
    food_name: row.food_name,
    meal_type: row.meal_type,
    portion: num(row.portion),
    portion_unit: row.portion_unit,
    calories: num(row.calories),
    protein: num(row.protein),
    carbohydrates: num(row.carbohydrates),
    fat: num(row.fat),
    fiber: num(row.fiber),
    sugar: num(row.sugar),
    sodium: num(row.sodium),
    description: row.description || '',
    logged_at: toLocalInputValue(new Date(row.logged_at)),
  }
  modalOpen.value = true
}

async function save() {
  if (!auth.user || saving.value) return
  if (!form.value.food_name.trim()) {
    showError(lang.value === 'en' ? 'Enter a food name.' : 'Masukkan nama makanan.')
    return
  }
  const nutrientKeys = ['calories', 'protein', 'carbohydrates', 'fat', 'fiber', 'sugar', 'sodium']
  if (!Number.isFinite(Number(form.value.portion)) || Number(form.value.portion) <= 0 || nutrientKeys.some(key => form.value[key] === '' || !Number.isFinite(Number(form.value[key])) || Number(form.value[key]) < 0)) {
    showError(lang.value === 'en' ? 'Enter a valid portion and non-negative nutrient values.' : 'Masukkan porsi yang valid dan nilai nutrisi yang tidak negatif.')
    return
  }
  saving.value = true
  try {
    const payload = {
      ...form.value,
      food_name: form.value.food_name.trim(),
      logged_at: form.value.logged_at ? new Date(form.value.logged_at).toISOString() : new Date().toISOString(),
    }
    delete payload.id
    if (editing.value) {
      await updateFoodLog(editing.value.id, auth.user.id, payload)
    } else {
      await createFoodLog(auth.user.id, payload)
    }
    showSuccess(t('save_success'))
    modalOpen.value = false
    await load()
  } catch (err) {
    showError(err.message)
  } finally {
    saving.value = false
  }
}

async function duplicate(row) {
  editing.value = null
  form.value = {
    ...emptyForm(),
    food_name: row.food_name,
    meal_type: row.meal_type,
    portion: num(row.portion),
    portion_unit: row.portion_unit,
    calories: num(row.calories),
    protein: num(row.protein),
    carbohydrates: num(row.carbohydrates),
    fat: num(row.fat),
    fiber: num(row.fiber),
    sugar: num(row.sugar),
    sodium: num(row.sodium),
    description: row.description || '',
    logged_at: `${date.value}T${toLocalInputValue(new Date()).split('T')[1]}`,
  }
  modalOpen.value = true
}

async function remove(row) {
  if (!auth.user) return
  if (!window.confirm(t('confirm_delete'))) return
  try {
    await deleteFoodLog(row.id, auth.user.id)
    showSuccess(t('delete_success'))
    await load()
  } catch (err) {
    showError(err.message)
  }
}

watch(date, load)
onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1>{{ t('diary_title') }}</h1>
        <p class="page-sub">{{ formatDateLong(date, lang) }}</p>
      </div>
      <div class="inline">
        <input v-model="date" type="date" class="input" style="width: auto" />
        <button type="button" class="btn btn-primary" @click="openAdd">
          <AppIcon name="plus" :size="15" />
          {{ t('diary_add_manual') }}
        </button>
      </div>
    </div>

    <!-- Daily totals — colored blocks like ref 1 -->
    <div class="diary-totals-row">
      <div class="diary-total-card calories">
        <div class="diary-total-icon"><AppIcon name="flame" :size="18" /></div>
        <div class="diary-total-val">{{ Math.round(totals.calories) }}</div>
        <div class="diary-total-unit">kcal</div>
      </div>
      <div class="diary-total-card protein">
        <div class="diary-total-icon"><AppIcon name="heart" :size="18" /></div>
        <div class="diary-total-val">{{ Math.round(totals.protein) }}</div>
        <div class="diary-total-unit">{{ t('protein') }}</div>
      </div>
      <div class="diary-total-card carbs">
        <div class="diary-total-icon"><AppIcon name="apple" :size="18" /></div>
        <div class="diary-total-val">{{ Math.round(totals.carbohydrates) }}</div>
        <div class="diary-total-unit">{{ t('carbohydrates') }}</div>
      </div>
      <div class="diary-total-card fat">
        <div class="diary-total-icon"><AppIcon name="droplet" :size="18" /></div>
        <div class="diary-total-val">{{ Math.round(totals.fat) }}</div>
        <div class="diary-total-unit">{{ t('fat') }}</div>
      </div>
    </div>

    <!-- Filters -->
    <section class="card">
      <div class="card-body" style="padding: 14px 16px">
        <div class="diary-toolbar">
          <div class="search-pill" style="flex:1">
            <AppIcon name="search" :size="16" />
            <input v-model="search" type="search" :placeholder="t('search_meal')" />
          </div>
          <div class="chip-row">
            <button type="button" class="chip" :class="{ active: mealFilter === 'all' }" @click="mealFilter = 'all'">
              {{ t('all') }}
            </button>
            <button
              v-for="m in mealOptions"
              :key="m"
              type="button"
              class="chip"
              :class="{ active: mealFilter === m }"
              @click="mealFilter = m"
            >
              {{ t(`meal_${m}`) }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Loading -->
    <div v-if="loading" class="card">
      <div class="card-body stack-sm">
        <div class="skeleton" style="height:60px; border-radius:14px" />
        <div class="skeleton" style="height:60px; border-radius:14px" />
        <div class="skeleton" style="height:60px; border-radius:14px" />
      </div>
    </div>

    <!-- Empty -->
    <section v-else-if="filtered.length === 0" class="card">
      <div class="empty" style="padding: 48px 20px">
        <Mascot mood="wink" :size="120" />
        <p>{{ logs.length === 0 ? t('no_entries') : t('history_empty') }}</p>
        <RouterLink :to="{ name: 'scan' }" class="btn btn-primary btn-sm">
          <AppIcon name="scan" :size="14" /> {{ t('scan_your_food') }}
        </RouterLink>
      </div>
    </section>

    <!-- Meal groups -->
    <template v-else>
      <section v-for="group in grouped" :key="group.type" class="card">
        <div class="card-header">
          <div class="inline" style="gap:10px">
            <div class="diary-meal-badge" :class="group.type">
              <AppIcon name="utensils" :size="14" />
            </div>
            <span class="card-title">{{ t(`meal_${group.type}`) }}</span>
          </div>
          <span class="badge badge-accent">{{ mealCalories(group.items) }} kcal</span>
        </div>
        <div class="row-list">
          <div v-for="row in group.items" :key="row.id" class="row">
            <div class="diary-thumb">
              <img v-if="thumb(row)" :src="thumb(row)" :alt="row.food_name" />
              <AppIcon v-else name="utensils" :size="16" />
            </div>
            <div class="row-main">
              <div class="row-title">
                {{ row.food_name }}
                <span v-if="row.is_ai_estimate" class="badge badge-accent" style="margin-left:5px; font-size:0.62rem">AI</span>
              </div>
              <div class="row-sub">
                {{ formatTime(row.logged_at, lang) }} · {{ row.portion }} {{ row.portion_unit }}
                · P {{ Math.round(num(row.protein)) }}g
                · C {{ Math.round(num(row.carbohydrates)) }}g
                · F {{ Math.round(num(row.fat)) }}g
              </div>
            </div>
            <div class="row-meta">
              {{ Math.round(num(row.calories)) }}
              <small class="muted"> kcal</small>
            </div>
            <div class="row-actions">
              <button type="button" class="btn btn-secondary btn-sm" @click="duplicate(row)" :aria-label="lang === 'en' ? 'Duplicate meal' : 'Salin makanan'" :title="lang === 'en' ? 'Duplicate meal' : 'Salin makanan'">
                <AppIcon name="plus" :size="13" />
              </button>
              <button type="button" class="btn btn-soft btn-sm" @click="openEdit(row)" :aria-label="t('edit')">
                <AppIcon name="edit" :size="13" />
              </button>
              <button type="button" class="btn btn-danger btn-sm" @click="remove(row)">
                <AppIcon name="trash" :size="13" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </template>

    <!-- Modal -->
    <AppModal v-model="modalOpen" :title="editing ? t('edit') : t('diary_add_manual')" max-width="560px">
      <div class="field">
        <label class="field-label">{{ t('food_name') }}</label>
        <input v-model="form.food_name" class="input" />
      </div>
      <div class="form-row">
        <div class="field">
          <label class="field-label">{{ t('meal_time') }}</label>
          <select v-model="form.meal_type" class="select">
            <option v-for="m in mealOptions" :key="m" :value="m">{{ t(`meal_${m}`) }}</option>
          </select>
        </div>
        <div class="field">
          <label class="field-label">{{ t('date_time') }}</label>
          <input v-model="form.logged_at" type="datetime-local" class="input" />
        </div>
      </div>
      <div class="form-row">
        <div class="field">
          <label class="field-label">{{ t('portion') }}</label>
          <input v-model.number="form.portion" type="number" min="1" class="input" />
        </div>
        <div class="field">
          <label class="field-label">{{ t('portion_unit') }}</label>
          <input v-model="form.portion_unit" class="input" />
        </div>
      </div>
      <div class="macro-inputs">
        <div class="field" style="margin: 0">
          <label class="field-label">{{ t('calories') }}</label>
          <input v-model.number="form.calories" type="number" step="0.1" min="0" class="input" />
        </div>
        <div class="field" style="margin: 0">
          <label class="field-label">{{ t('protein') }}</label>
          <input v-model.number="form.protein" type="number" step="0.1" min="0" class="input" />
        </div>
        <div class="field" style="margin: 0">
          <label class="field-label">{{ t('carbohydrates') }}</label>
          <input v-model.number="form.carbohydrates" type="number" step="0.1" min="0" class="input" />
        </div>
        <div class="field" style="margin: 0">
          <label class="field-label">{{ t('fat') }}</label>
          <input v-model.number="form.fat" type="number" step="0.1" min="0" class="input" />
        </div>
        <div class="field" style="margin: 0">
          <label class="field-label">{{ t('fiber') }}</label>
          <input v-model.number="form.fiber" type="number" step="0.1" min="0" class="input" />
        </div>
        <div class="field" style="margin: 0">
          <label class="field-label">{{ t('sugar') }}</label>
          <input v-model.number="form.sugar" type="number" step="0.1" min="0" class="input" />
        </div>
        <div class="field" style="margin: 0">
          <label class="field-label">{{ t('sodium') }}</label>
          <input v-model.number="form.sodium" type="number" step="1" min="0" class="input" />
        </div>
      </div>
      <div class="field" style="margin-top: 14px; margin-bottom: 0">
        <label class="field-label">
          {{ t('description') }} <span class="muted">({{ t('optional') }})</span>
        </label>
        <textarea v-model="form.description" class="textarea" />
      </div>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="modalOpen = false">{{ t('cancel') }}</button>
        <button type="button" class="btn btn-primary" :disabled="saving" @click="save">
          {{ saving ? t('loading') : t('save') }}
        </button>
      </template>
    </AppModal>
  </div>
</template>

<style scoped>
/* Daily totals row */
.diary-totals-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.diary-total-card {
  border-radius: 16px;
  padding: 16px 14px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  border: 1px solid transparent;
  transition: transform 0.2s;
}

.diary-total-card:hover { transform: translateY(-2px); }

.diary-total-card.calories { background: var(--danger-soft); border-color: #ffd8d4; }
.diary-total-card.protein  { background: var(--pale); border-color: var(--border); }
.diary-total-card.carbs    { background: var(--info-soft); border-color: #b0daea; }
.diary-total-card.fat      { background: #FFE8D6; border-color: #f0c8a8; }

[data-theme='dark'] .diary-total-card.calories { background: #3a1e1b; border-color: #5a2a26; }
[data-theme='dark'] .diary-total-card.carbs    { background: #0e2535; border-color: #1a3a50; }
[data-theme='dark'] .diary-total-card.fat      { background: #2a1508; border-color: #3a2010; }

.diary-total-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  margin-bottom: 2px;
}

.diary-total-card.calories .diary-total-icon { background: #ffd8d4; color: #d95a4a; }
.diary-total-card.protein  .diary-total-icon { background: var(--pale-2); color: var(--navy); }
.diary-total-card.carbs    .diary-total-icon { background: #b0daea; color: #2a7fa5; }
.diary-total-card.fat      .diary-total-icon { background: #f0c8a8; color: #C0531A; }

.diary-total-val {
  font-family: var(--font-display);
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--text);
  letter-spacing: -0.02em;
  line-height: 1;
}

.diary-total-unit {
  font-size: 0.72rem;
  color: var(--muted);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

/* Meal badge icons */
.diary-meal-badge {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.diary-meal-badge.breakfast { background: #fef4d7; color: #c78a1a; }
.diary-meal-badge.lunch     { background: var(--pale); color: var(--navy); }
.diary-meal-badge.dinner    { background: #f0eef9; color: #5a4ab5; }
.diary-meal-badge.snack     { background: var(--danger-soft); color: var(--danger); }

/* Food thumbnail */
.diary-thumb {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  overflow: hidden;
  background: var(--pale);
  color: var(--muted);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.diary-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Toolbar */
.diary-toolbar {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.chip-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

/* Macro inputs grid */
.macro-inputs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

@media (max-width: 820px) {
  .diary-totals-row { grid-template-columns: repeat(2, 1fr); }
}

@media (max-width: 560px) {
  .macro-inputs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
/* Responsive feature layout */
@media screen and (max-width:767px){.diary-totals-row,.macro-inputs{grid-template-columns:repeat(2,minmax(0,1fr))}.diary-totals-row>*,.macro-inputs>*{min-width:0}.chip-row{flex-wrap:wrap;gap:6px}}
</style>
