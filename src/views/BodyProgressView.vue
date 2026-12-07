<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { listBodyMeasurements, saveBodyMeasurement, removeBodyMeasurement, getWellnessPreferences } from '@/services/wellness'
import { todayYmd } from '@/services/data'
import { showError, showSuccess } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'

const { lang, t } = useI18n()
const tr = (id,en) => lang.value === 'en' ? en : id
const rows = ref([])
const target = ref(null)
const loading = ref(true)
const saving = ref(false)
const loadError = ref('')
const period = ref(30)
const today = todayYmd()
const emptyForm = () => ({ measured_on:today, weight_kg:'', waist_cm:'', note:'' })
const form = ref(emptyForm())
const latest = computed(() => rows.value[0] || null)
const previous = computed(() => rows.value[1] || null)
const change = computed(() => latest.value && previous.value ? Number(latest.value.weight_kg)-Number(previous.value.weight_kg) : null)
const goalDifference = computed(() => latest.value && target.value ? Math.abs(Number(latest.value.weight_kg)-Number(target.value)) : null)
const number = n => n == null ? '—' : Number(n).toLocaleString(lang.value === 'en'?'en-US':'id-ID',{maximumFractionDigits:2})
const signed = n => n == null ? '—' : `${n>0?'+':''}${number(n)} kg`
const dateLabel = day => new Date(`${day}T12:00:00`).toLocaleDateString(lang.value === 'en'?'en-US':'id-ID',{day:'numeric',month:'short',year:'numeric'})
const chart = computed(() => {
  const end = new Date(`${today}T00:00:00Z`).getTime()
  const start = end-(period.value-1)*86400000
  const points = rows.value.filter(r=>{const time=new Date(`${r.measured_on}T00:00:00Z`).getTime();return time>=start&&time<=end}).slice().reverse()
  if (!points.length) return {points:[],line:'',ticks:[]}
  const weights=points.map(r=>Number(r.weight_kg))
  const min=Math.min(...weights)-1
  const max=Math.max(...weights)+1
  const y=value=>24+(max-value)/(max-min)*180
  const mapped=points.map(r=>({id:r.id,x:48+(new Date(`${r.measured_on}T00:00:00Z`).getTime()-start)/Math.max(end-start,1)*552,y:y(Number(r.weight_kg)),label:`${dateLabel(r.measured_on)}: ${number(r.weight_kg)} kg`}))
  return {points:mapped,line:mapped.map(p=>`${p.x},${p.y}`).join(' '),ticks:Array.from({length:5},(_,i)=>({y:24+i*45,value:max-(max-min)*i/4})),start:new Date(start).toISOString().slice(0,10)}
})
async function load(){
  loading.value=true;loadError.value=''
  try{const [measurements,prefs]=await Promise.all([listBodyMeasurements(),getWellnessPreferences()]);rows.value=measurements;target.value=prefs.target_weight_kg}
  catch(err){loadError.value=err.message}
  finally{loading.value=false}
}
async function save(){
  if(saving.value||loading.value||loadError.value)return
  if(form.value.measured_on>today){showError(tr('Tanggal tidak boleh di masa depan.','Measurement date cannot be in the future.'));return}
  const existing=rows.value.find(r=>r.measured_on===form.value.measured_on)
  if(existing&&!window.confirm(tr('Perbarui pengukuran pada tanggal ini?','Update the measurement for this date?')))return
  saving.value=true
  try{await saveBodyMeasurement(form.value);form.value=emptyForm();showSuccess(t('save_success'));await load()}
  catch(err){showError(err.message)}finally{saving.value=false}
}
function edit(row){form.value={measured_on:row.measured_on,weight_kg:Number(row.weight_kg),waist_cm:row.waist_cm==null?'':Number(row.waist_cm),note:row.note||''};document.getElementById('measurement-form')?.scrollIntoView({behavior:'smooth',block:'center'})}
async function remove(row){
  if(saving.value||!window.confirm(tr('Hapus pengukuran ini?','Delete this measurement?')))return
  saving.value=true
  try{await removeBodyMeasurement(row.id);showSuccess(t('delete_success'));await load()}catch(err){showError(err.message)}finally{saving.value=false}
}
onMounted(load)
</script>

<template>
<div class="page body-page">
  <div class="page-header"><div><span class="eyebrow">NUTRISCAN / PROGRESS</span><h1>{{tr('Perkembangan tubuh','Body progress')}}</h1><p class="page-sub">{{tr('Pantau perubahan tubuh dari waktu ke waktu.','Track your measurements over time.')}}</p></div><RouterLink :to="{name:'onboarding'}" class="btn btn-secondary"><AppIcon name="target" :size="17" />{{tr('Atur target','Edit target')}}</RouterLink></div>
  <div v-if="loading" class="card card-body" role="status">{{t('loading')}}</div>
  <div v-else-if="loadError" class="card card-body stack"><div class="alert alert-danger">{{loadError}}</div><button class="btn btn-secondary" @click="load">{{tr('Coba lagi','Retry')}}</button></div>
  <template v-else>
    <div class="grid grid-3">
      <div class="stat body-stat"><div class="metric-icon"><AppIcon name="activity" :size="22" /></div><div class="stat-label">{{tr('Berat terakhir','Latest weight')}}</div><div class="stat-value">{{number(latest?.weight_kg)}} <small>kg</small></div><p class="stat-hint">{{latest?dateLabel(latest.measured_on):tr('Belum ada pengukuran','No measurements yet')}}</p></div>
      <div class="stat body-stat"><div class="metric-icon purple"><AppIcon name="chart" :size="22" /></div><div class="stat-label">{{tr('Perubahan terakhir','Latest change')}}</div><div class="stat-value">{{signed(change)}}</div><p class="stat-hint">{{tr('Dibandingkan pengukuran sebelumnya','Compared with previous measurement')}}</p></div>
      <div class="stat body-stat"><div class="metric-icon amber"><AppIcon name="target" :size="22" /></div><div class="stat-label">{{tr('Target pribadi','Personal target')}}</div><div class="stat-value">{{number(target)}} <small>kg</small></div><p class="stat-hint">{{goalDifference===null?tr('Target bersifat opsional','Target is optional'):`${number(goalDifference)} kg ${tr('dari target','from target')}`}}</p></div>
    </div>
    <div class="body-layout">
      <section class="card trend-card"><div class="card-header"><div><h2 class="card-title">{{tr('Tren berat badan','Weight trend')}}</h2><p class="note">{{tr('Berdasarkan pengukuran yang dicatat','Based on recorded measurements')}}</p></div><div class="segmented"><button v-for="n in [7,30,90]" :key="n" :class="{active:period===n}" :aria-pressed="period===n" @click="period=n">{{n}} {{tr('hr','d')}}</button></div></div><div class="card-body"><div v-if="!chart.points.length" class="body-empty"><AppIcon name="chart" :size="40" /><strong>{{tr('Belum ada data pada periode ini','No data in this period')}}</strong><span class="note">{{tr('Tambahkan pengukuran untuk melihat grafik.','Add a measurement to see your trend.')}}</span></div><template v-else><svg class="weight-chart" viewBox="0 0 620 240" role="img" :aria-label="tr('Grafik berat badan dalam kilogram','Weight chart in kilograms')"><g v-for="tick in chart.ticks" :key="tick.y"><line x1="48" x2="600" :y1="tick.y" :y2="tick.y" stroke="var(--border)" stroke-dasharray="4 4"/><text x="39" :y="tick.y+4" text-anchor="end" fill="var(--muted)" font-size="11">{{number(tick.value)}}</text></g><polyline v-if="chart.points.length>1" :points="chart.line" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle v-for="p in chart.points" :key="p.id" :cx="p.x" :cy="p.y" r="4.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.5"><title>{{p.label}}</title></circle></svg><div class="spread note"><span>{{dateLabel(chart.start)}}</span><span>{{dateLabel(today)}}</span></div></template></div></section>
      <section id="measurement-form" class="card"><div class="card-header"><h2 class="card-title">{{tr('Catat pengukuran','Log measurement')}}</h2><AppIcon name="plus" :size="18" /></div><form class="card-body stack" @submit.prevent="save"><label class="field"><span class="field-label">{{t('date_label')}}</span><input v-model="form.measured_on" class="input" type="date" :max="today" required /></label><label class="field"><span class="field-label">{{t('weight_kg')}}</span><input v-model.number="form.weight_kg" class="input" type="number" min="1" max="500" step="0.01" required placeholder="0.00" /></label><label class="field"><span class="field-label">{{tr('Lingkar pinggang (cm, opsional)','Waist (cm, optional)')}}</span><input v-model.number="form.waist_cm" class="input" type="number" min="1" max="400" step="0.01" placeholder="0.00" /></label><label class="field"><span class="field-label">{{tr('Catatan (opsional)','Note (optional)')}}</span><textarea v-model="form.note" class="textarea" maxlength="500" /></label><button type="submit" class="btn btn-primary btn-block" :disabled="saving"><AppIcon name="check" :size="16" />{{saving?t('loading'):t('save')}}</button><button type="button" class="btn btn-secondary btn-block" @click="form=emptyForm()">{{t('reset')}}</button></form></section>
    </div>
    <section class="card"><div class="card-header"><h2 class="card-title">{{tr('Riwayat pengukuran','Measurement history')}}</h2><span class="badge">{{rows.length}}</span></div><div v-if="!rows.length" class="card-body note">{{tr('Belum ada pengukuran.','No measurements yet.')}}</div><div v-else class="table-scroll"><table class="table"><thead><tr><th>{{t('date_label')}}</th><th>{{t('weight_kg')}}</th><th>{{tr('Pinggang (cm)','Waist (cm)')}}</th><th>{{tr('Catatan','Note')}}</th><th>{{t('actions')}}</th></tr></thead><tbody><tr v-for="row in rows" :key="row.id"><td>{{dateLabel(row.measured_on)}}</td><td class="strong">{{number(row.weight_kg)}}</td><td>{{number(row.waist_cm)}}</td><td class="measurement-note">{{row.note||'—'}}</td><td><div class="inline"><button class="btn btn-secondary btn-sm" :disabled="saving" @click="edit(row)">{{t('edit')}}</button><button class="btn btn-danger btn-sm" :disabled="saving" @click="remove(row)">{{t('delete')}}</button></div></td></tr></tbody></table></div></section>
    <div class="alert"><AppIcon name="heart" :size="18" />{{tr('Berat badan dapat berubah akibat hidrasi dan faktor lainnya. Angka ini bukan diagnosis kesehatan atau satu-satunya indikator kesehatan.','Weight can fluctuate due to hydration and other factors. These measurements are not a diagnosis or the sole indicator of health.')}}</div>
  </template>
</div>
</template>

<style scoped>
.body-layout{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(290px,1fr);gap:20px;align-items:start}.body-stat{display:flex;flex-direction:column;gap:8px;padding:22px}.metric-icon{width:46px;height:46px;display:grid;place-items:center;background:var(--pale);color:var(--navy);border-radius:13px;margin-bottom:5px}.metric-icon.purple{background:#6366f11a;color:#818cf8}.metric-icon.amber{background:var(--warning-soft);color:var(--warning)}.body-stat .stat-hint{margin:0}.body-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:250px;gap:10px;text-align:center;color:var(--muted)}.body-empty svg{color:var(--navy)}.weight-chart{display:block;width:100%;height:auto;overflow:visible}.trend-card .card-header{flex-wrap:wrap}.trend-card .note{margin:5px 0 0}.body-layout form .field{margin:0}.measurement-note{min-width:120px;max-width:320px;overflow-wrap:anywhere}@media(max-width:1100px){.body-layout{grid-template-columns:1fr}}@media(max-width:600px){.body-stat{padding:16px}.segmented button{padding:7px 10px}}
/* Responsive feature layout */
@media screen and (max-width:767px){.body-layout{grid-template-columns:minmax(0,1fr)}.body-layout>*{min-width:0;max-width:100%}}
</style>
