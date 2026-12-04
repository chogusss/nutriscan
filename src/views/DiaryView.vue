<script setup>
import { computed, onMounted, ref, watch } from 'vue'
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

const { t, lang } = useI18n()
const auth = useAuthStore()

const date = ref(todayYmd())
const logs = ref([])
const loading = ref(true)
const modalOpen = ref(false)
const saving = ref(false)
const editing = ref(null)

const search = ref('')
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
  if (!auth.user || !form.value.food_name.trim()) return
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

    <!-- Daily summary -->
    <div class="grid grid-4">
      <div class="stat">
        <div class="stat-label">{{ t('calories') }}</div>
        <div class="stat-value">{{ Math.round(totals.calories) }} <small>kcal</small></div>
      </div>
      <div class="stat">
        <div class="stat-label">{{ t('protein') }}</div>
        <div class="stat-value">{{ Math.round(totals.protein) }} <small>g</small></div>
      </div>
      <div class="stat">
        <div class="stat-label">{{ t('carbohydrates') }}</div>
        <div class="stat-value">{{ Math.round(totals.carbohydrates) }} <small>g</small></div>
      </div>
      <div class="stat">
        <div class="stat-label">{{ t('fat') }}</div>
        <div class="stat-value">{{ Math.round(totals.fat) }} <small>g</small></div>
      </div>
    </div>

    <!-- Filters -->
    <section class="card">
      <div class="card-body history-toolbar">
        <div class="search-pill">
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
    </section>

    <div v-if="loading" class="card"><div class="empty">{{ t('loading') }}</div></div>

    <section v-else-if="filtered.length === 0" class="card">
      <div class="empty">
        <Mascot mood="wink" :size="140" />
        <p>{{ logs.length === 0 ? t('no_entries') : t('history_empty') }}</p>
      </div>
    </section>

    <template v-else>
      <section v-for="group in grouped" :key="group.type" class="card">
        <div class="card-header">
          <span class="card-title">{{ t(`meal_${group.type}`) }}</span>
          <span class="badge">{{ mealCalories(group.items) }} kcal</span>
        </div>
        <div class="row-list">
          <div v-for="row in group.items" :key="row.id" class="row">
            <div class="thumb">
              <img v-if="thumb(row)" :src="thumb(row)" :alt="row.food_name" class="thumb-img" />
              <AppIcon v-else name="utensils" :size="17" />
            </div>
            <div class="row-main">
              <div class="row-title">
                {{ row.food_name }}
                <span v-if="row.is_ai_estimate" class="badge badge-accent" style="margin-left: 5px">{{ t('ai_estimate_badge') }}</span>
              </div>
              <div class="row-sub">
                {{ formatTime(row.logged_at, lang) }} · {{ row.portion }} {{ row.portion_unit }} · P {{ Math.round(num(row.protein)) }}g · C {{ Math.round(num(row.carbohydrates)) }}g · F {{ Math.round(num(row.fat)) }}g
              </div>
            </div>
            <div class="row-meta">{{ Math.round(num(row.calories)) }} <small class="muted">kcal</small></div>
            <div class="row-actions">
              <button type="button" class="btn btn-soft btn-sm" @click="openEdit(row)"><AppIcon name="edit" :size="14" /></button>
              <button type="button" class="btn btn-danger btn-sm" @click="remove(row)"><AppIcon name="trash" :size="14" /></button>
            </div>
          </div>
        </div>
      </section>
    </template>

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
        <label class="field-label">{{ t('description') }} <span class="muted">({{ t('optional') }})</span></label>
        <textarea v-model="form.description" class="textarea" />
      </div>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="modalOpen = false">{{ t('cancel') }}</button>
        <button type="button" class="btn btn-primary" :disabled="saving" @click="save">{{ saving ? t('loading') : t('save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<style scoped>
.history-toolbar {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.chip-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.thumb img,
.thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: inherit;
  display: block;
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
}
</style>
