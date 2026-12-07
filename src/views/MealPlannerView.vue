<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { todayYmd } from '@/services/data'
import { listMealPlans, saveMealPlan, removeMealPlan, setMealCompleted } from '@/services/wellness'
import { showError, showSuccess } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'

const { lang, t } = useI18n()
const tr = (id,en) => lang.value === 'en' ? en : id
const today = todayYmd()
const selected = ref(today)
const plans = ref([])
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const mealTypes = ['breakfast','lunch','dinner','snack']
const icons = {breakfast:'sun',lunch:'bowl',dinner:'moon',snack:'apple'}
const nutrients = ['calories','protein','carbohydrates','fat','fiber','sugar','sodium']
const blank = () => ({id:null,planned_on:selected.value,meal_type:'breakfast',food_name:'',portion:100,portion_unit:'gram',calories:'',protein:'',carbohydrates:'',fat:'',fiber:'',sugar:'',sodium:'',note:'',is_completed:false})
const form = ref(blank())
const editor = ref(false)
let requestId = 0
function shift(day, offset){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)}
const start = computed(()=>shift(selected.value,-((new Date(selected.value+'T12:00:00Z').getUTCDay()+6)%7)))
const days = computed(()=>Array.from({length:7},(_,i)=>shift(start.value,i)))
const dayPlans = computed(()=>plans.value.filter(p=>p.planned_on===selected.value))
const completed = computed(()=>dayPlans.value.filter(p=>p.is_completed).length)
const dailyTotals = computed(()=>Object.fromEntries(nutrients.map(key=>[key,dayPlans.value.reduce((sum,p)=>sum+(Number(p[key])||0),0)])))
const missing = computed(()=>dayPlans.value.some(p=>nutrients.slice(0,4).some(k=>p[k]==null)))
const number = n=>Number(n).toLocaleString(lang.value==='en'?'en-US':'id-ID',{maximumFractionDigits:1})
const dayLabel=(day,options)=>new Date(day+'T12:00:00Z').toLocaleDateString(lang.value==='en'?'en-US':'id-ID',{...options,timeZone:'UTC'})
const periodLabel = computed(()=>`${dayLabel(days.value[0],{day:'numeric',month:'short'})} – ${dayLabel(days.value[6],{day:'numeric',month:'short',year:'numeric'})}`)
function group(type){return dayPlans.value.filter(p=>p.meal_type===type)}
async function load(){
  const id=++requestId;loading.value=true;error.value=''
  try{const result=await listMealPlans(days.value[0],days.value[6]);if(id===requestId)plans.value=result}
  catch(err){if(id===requestId){error.value=err.message;plans.value=[]}}
  finally{if(id===requestId)loading.value=false}
}
function selectDay(day){selected.value=day;editor.value=false}
async function moveWeek(offset){if(saving.value)return;selected.value=shift(selected.value,offset*7);editor.value=false;await load()}
async function goToday(){if(saving.value)return;selected.value=today;editor.value=false;await load()}
function openEditor(type,row=null){form.value=row?{...row,...Object.fromEntries(nutrients.map(k=>[k,row[k]??'']))}: {...blank(),meal_type:type};editor.value=true}
async function save(){
  if(saving.value||loading.value||error.value)return
  saving.value=true
  try{await saveMealPlan(form.value);editor.value=false;showSuccess(t('save_success'));await load()}
  catch(err){showError(err.message)}finally{saving.value=false}
}
async function toggle(row){
  if(saving.value)return;saving.value=true
  try{const updated=await setMealCompleted(row.id,!row.is_completed);plans.value=plans.value.map(p=>p.id===row.id?updated:p)}
  catch(err){showError(err.message)}finally{saving.value=false}
}
async function remove(row){
  if(saving.value||!window.confirm(tr('Hapus rencana makanan ini?','Delete this meal plan?')))return;saving.value=true
  try{await removeMealPlan(row.id);plans.value=plans.value.filter(p=>p.id!==row.id);showSuccess(t('delete_success'))}
  catch(err){showError(err.message)}finally{saving.value=false}
}
onMounted(load)
</script>

<template>
  <div class="page planner-page">
    <div class="page-header"><div><span class="eyebrow">NUTRISCAN / PLANNING</span><h1>{{tr('Rencana makan','Meal planner')}}</h1><p class="page-sub">{{tr('Susun menu sesuai rutinitas dan kebutuhan nutrisi Anda.','Plan meals around your routine and nutrition needs.')}}</p></div><button class="btn btn-primary" :disabled="loading||saving||!!error" @click="openEditor('breakfast')"><AppIcon name="plus" :size="18" />{{tr('Tambah rencana','Add meal plan')}}</button></div>
    <section class="card"><div class="card-header planner-calendar-header"><div><h2 class="card-title">{{periodLabel}}</h2><span class="note">{{tr('Kalender mingguan','Weekly calendar')}}</span></div><div class="inline"><button class="btn btn-secondary btn-sm" :disabled="saving" @click="moveWeek(-1)" :aria-label="tr('Minggu sebelumnya','Previous week')">‹</button><button class="btn btn-secondary btn-sm" :disabled="saving" @click="goToday">{{t('today')}}</button><button class="btn btn-secondary btn-sm" :disabled="saving" @click="moveWeek(1)" :aria-label="tr('Minggu berikutnya','Next week')">›</button></div></div><div class="card-body week-grid"><button v-for="day in days" :key="day" class="week-day" :class="{selected:day===selected,current:day===today}" :disabled="saving" :aria-pressed="day===selected" @click="selectDay(day)"><span>{{dayLabel(day,{weekday:'short'})}}</span><strong>{{dayLabel(day,{day:'numeric'})}}</strong><span class="week-count">{{plans.filter(p=>p.planned_on===day).length}}</span></button></div></section>
    <div v-if="loading" class="card card-body" role="status">{{t('loading')}}</div>
    <div v-else-if="error" class="card card-body stack"><div class="alert alert-danger">{{error}}</div><button class="btn btn-secondary" @click="load">{{tr('Coba lagi','Retry')}}</button></div>
    <template v-else>
      <div class="grid grid-4"><div v-for="key in nutrients.slice(0,4)" :key="key" class="stat"><div class="stat-label">{{t(key)}}</div><div class="stat-value">{{number(dailyTotals[key])}} <small>{{key==='calories'?'kcal':'g'}}</small></div><span class="stat-hint">{{tr('Total rencana','Planned total')}}</span></div></div>
      <div v-if="missing" class="alert"><AppIcon name="chart" :size="18" />{{tr('Sebagian informasi nutrisi belum diisi. Total hanya menghitung nilai yang tersedia.','Some nutrition values are missing. Totals include available values only.')}}</div>
      <div class="planner-layout"><div class="stack"><div class="spread"><h2>{{dayLabel(selected,{weekday:'long',day:'numeric',month:'long'})}}</h2><span class="badge">{{completed}} / {{dayPlans.length}} {{tr('selesai','completed')}}</span></div><section v-for="type in mealTypes" :key="type" class="card"><div class="card-header"><div class="inline"><span class="meal-symbol"><AppIcon :name="icons[type]" :size="20" /></span><div><h3 class="card-title">{{t('meal_'+type)}}</h3><span class="note">{{number(group(type).reduce((sum,p)=>sum+(Number(p.calories)||0),0))}} kcal</span></div></div><button class="btn btn-secondary btn-sm" :disabled="saving" @click="openEditor(type)"><AppIcon name="plus" :size="14" />{{t('add')}}</button></div><div v-if="!group(type).length" class="card-body note">{{tr('Belum ada menu yang direncanakan.','No meals planned yet.')}}</div><div v-for="row in group(type)" :key="row.id" class="planned-row"><input type="checkbox" :checked="row.is_completed" :disabled="saving" :aria-label="tr('Tandai selesai','Mark completed')+' '+row.food_name" @change="toggle(row)" /><div class="planned-name"><strong :class="{done:row.is_completed}">{{row.food_name}}</strong><small>{{row.portion}} {{row.portion_unit}} · {{row.calories==null?'—':number(row.calories)+' kcal'}}</small><small v-if="row.note">{{row.note}}</small></div><button class="btn btn-secondary btn-sm" :disabled="saving" @click="openEditor(type,row)" :aria-label="t('edit')"><AppIcon name="edit" :size="14" /></button><button class="btn btn-danger btn-sm" :disabled="saving" @click="remove(row)" :aria-label="t('delete')"><AppIcon name="trash" :size="14" /></button></div></section></div><aside class="card card-body stack planner-summary"><div class="summary-icon"><AppIcon name="calendar" :size="24" /></div><h2>{{tr('Ringkasan hari ini','Selected day summary')}}</h2><div class="spread"><span class="muted">{{tr('Menu selesai','Meals completed')}}</span><strong>{{completed}}/{{dayPlans.length}}</strong></div><div class="progress"><div class="progress-bar" :style="{width:(dayPlans.length?completed/dayPlans.length*100:0)+'%'}" /></div><div v-for="key in ['fiber','sugar','sodium']" :key="key" class="spread"><span class="muted">{{t(key)}}</span><strong>{{number(dailyTotals[key])}} {{key==='sodium'?'mg':'g'}}</strong></div><div class="divider" /><p class="note">{{tr('Rencana makan tidak otomatis menambah asupan ke Food Diary. Catat makanan yang benar-benar dikonsumsi melalui diary atau AI Scanner.','Meal plans do not automatically add intake to your Food Diary. Record actual consumption using the diary or AI Scanner.')}}</p><RouterLink :to="{name:'diary'}" class="btn btn-secondary btn-block">{{t('diary_title')}}</RouterLink><RouterLink :to="{name:'scan'}" class="btn btn-primary btn-block"><AppIcon name="scan" :size="17" />{{t('scan_your_food')}}</RouterLink></aside></div>
    </template>
    <Teleport to="body"><div v-if="editor" class="modal-overlay" @click.self="!saving&&(editor=false)"><section class="modal-box" role="dialog" aria-modal="true" aria-labelledby="meal-editor-title"><div class="modal-header"><h2 id="meal-editor-title">{{form.id?tr('Edit rencana','Edit plan'):tr('Tambah rencana','Add meal plan')}}</h2><button class="icon-bubble" :disabled="saving" @click="editor=false" :aria-label="t('cancel')"><AppIcon name="x" :size="18" /></button></div><form class="stack" @submit.prevent="save"><label class="field"><span class="field-label">{{t('food_name')}}</span><input v-model="form.food_name" class="input" maxlength="180" required /></label><div class="form-row"><label class="field"><span class="field-label">{{t('date_label')}}</span><input v-model="form.planned_on" class="input" type="date" required /></label><label class="field"><span class="field-label">{{t('meal_time')}}</span><select v-model="form.meal_type" class="select"><option v-for="type in mealTypes" :key="type" :value="type">{{t('meal_'+type)}}</option></select></label></div><div class="form-row"><label class="field"><span class="field-label">{{t('portion')}}</span><input v-model.number="form.portion" type="number" min="0.01" max="5000" step="0.01" class="input" required /></label><label class="field"><span class="field-label">{{t('portion_unit')}}</span><select v-model="form.portion_unit" class="select"><option value="gram">g</option><option value="ml">ml</option><option value="serving">{{tr('Porsi','Serving')}}</option><option value="piece">{{tr('Buah','Piece')}}</option></select></label></div><p class="note">{{tr('Nilai nutrisi opsional untuk seluruh porsi. Kosongkan jika belum diketahui.','Nutrition values are optional and refer to the entire portion. Leave unknown values blank.')}}</p><div class="form-row"><label v-for="key in nutrients" :key="key" class="field"><span class="field-label">{{t(key)}} ({{key==='calories'?'kcal':key==='sodium'?'mg':'g'}})</span><input v-model.number="form[key]" type="number" min="0" max="1000000" step="0.01" class="input" /></label></div><label class="field"><span class="field-label">{{tr('Catatan','Note')}}</span><textarea v-model="form.note" class="textarea" maxlength="500" /></label><button type="submit" class="btn btn-primary btn-block" :disabled="saving">{{saving?t('loading'):t('save')}}</button></form></section></div></Teleport>
  </div>
</template>

<style scoped>
.week-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px}.week-day{display:flex;align-items:center;flex-direction:column;gap:4px;border:1px solid var(--border);background:var(--surface);color:var(--muted);padding:13px 4px;border-radius:13px;cursor:pointer;font-size:.78rem}.week-day strong{font-size:1.3rem;color:var(--text)}.week-day.current{border-color:var(--accent)}.week-day.selected{background:var(--charcoal);color:#fff;border-color:var(--charcoal)}.week-day.selected strong{color:#fff}.week-count{font-size:.68rem;min-width:20px;padding:1px 5px;background:var(--surface-2);border-radius:20px;color:var(--muted)}.selected .week-count{background:#ffffff25;color:#fff}.planner-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(250px,320px);gap:20px;align-items:start}.meal-symbol,.summary-icon{display:grid;place-items:center;width:42px;height:42px;border-radius:12px;background:var(--pale);color:var(--navy)}.summary-icon{width:50px;height:50px}.planned-row{display:flex;align-items:center;gap:10px;padding:14px 20px;border-bottom:1px solid var(--border)}.planned-row:last-child{border-bottom:none}.planned-row input{width:18px;height:18px;accent-color:var(--charcoal);cursor:pointer;flex-shrink:0}.planned-name{flex:1;min-width:0;display:flex;flex-direction:column;overflow-wrap:anywhere}.planned-name small{color:var(--muted);font-size:.75rem}.planned-name .done{text-decoration:line-through;color:var(--muted)}.planner-calendar-header{flex-wrap:wrap}.modal-box .field{margin:0}@media(max-width:1050px){.planner-layout{grid-template-columns:1fr}}@media(max-width:600px){.week-grid{gap:4px;padding:10px}.week-day{padding:9px 2px;font-size:.66rem}.week-day strong{font-size:1.05rem}.planned-row{padding:12px;gap:6px}.planned-row .btn{padding:6px 9px}}
/* Responsive feature layout */
@media screen and (max-width:767px){.planner-layout{grid-template-columns:minmax(0,1fr)}.week-grid{grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}.week-grid>*{min-width:0;padding-inline:2px}.planner-calendar-header{flex-wrap:wrap}}
</style>
