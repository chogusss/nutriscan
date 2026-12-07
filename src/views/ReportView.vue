<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { foodTotalsByDay, getGoals, localYmd, num, todayYmd, waterTotalsByDay } from '@/services/data'
import { showError } from '@/lib/toast'
import { addDays, formatDayLabel, ymdToDate } from '@/lib/datetime'
import BarChart from '@/components/BarChart.vue'
import AppIcon from '@/components/AppIcon.vue'

const {t,lang}=useI18n()
const auth=useAuthStore()
const tr=(id,en)=>lang.value==='en'?en:id
const range=ref(7),loading=ref(true),error=ref(''),goals=ref(null),foodMap=ref({}),waterMap=ref({}),metric=ref('calories')
const rangeOptions=[7,14,30]
const today=todayYmd()
let requestId=0
const format=(value,digits=0)=>value===null||value===undefined?'—':Number(value).toLocaleString(lang.value==='en'?'en-US':'id-ID',{maximumFractionDigits:digits})
const startDate=computed(()=>localYmd(addDays(ymdToDate(today),1-range.value)))
const days=computed(()=>Array.from({length:range.value},(_,i)=>{
 const ymd=localYmd(addDays(ymdToDate(today),i-range.value+1))
 const food=foodMap.value[ymd]
 const hasFood=Number(food?.items)>0
 const hasWater=Object.prototype.hasOwnProperty.call(waterMap.value,ymd)
 return {ymd,label:formatDayLabel(ymd,lang.value),hasFood,hasWater,items:Number(food?.items)||0,calories:hasFood?num(food.calories):null,protein:hasFood?num(food.protein):null,carbohydrates:hasFood?num(food.carbohydrates):null,fat:hasFood?num(food.fat):null,water:hasWater?num(waterMap.value[ymd]):null}
}))
const foodDays=computed(()=>days.value.filter(d=>d.hasFood))
const waterDays=computed(()=>days.value.filter(d=>d.hasWater))
const average=(rows,key)=>rows.length?rows.reduce((sum,row)=>sum+num(row[key]),0)/rows.length:null
const stats=computed(()=>({calories:average(foodDays.value,'calories'),protein:average(foodDays.value,'protein'),carbohydrates:average(foodDays.value,'carbohydrates'),fat:average(foodDays.value,'fat'),water:average(waterDays.value,'water'),foodDays:foodDays.value.length,waterDays:waterDays.value.length,items:foodDays.value.reduce((sum,d)=>sum+d.items,0)}))
const targets=computed(()=>({calories:num(goals.value?.daily_calories,2000),protein:num(goals.value?.daily_protein,100),carbohydrates:num(goals.value?.daily_carbs,250),fat:num(goals.value?.daily_fat,65),water:num(goals.value?.daily_water_ml,2000)}))
const metrics=computed(()=>[
 {key:'calories',label:tr('Energi','Energy'),unit:'kcal',icon:'flame',color:'var(--charcoal)',tint:'green'},
 {key:'protein',label:tr('Protein','Protein'),unit:'g',icon:'heart',color:'#059669',tint:'green'},
 {key:'carbohydrates',label:tr('Karbohidrat','Carbohydrates'),unit:'g',icon:'apple',color:'#0284c7',tint:'blue'},
 {key:'fat',label:tr('Lemak','Fat'),unit:'g',icon:'droplet',color:'#d97706',tint:'amber'},
 {key:'water',label:tr('Air minum','Water'),unit:'ml',icon:'droplet',color:'#0369a1',tint:'blue'}
])
const activeMetric=computed(()=>metrics.value.find(m=>m.key===metric.value)||metrics.value[0])
const chartPoints=computed(()=>days.value.map((d,i)=>({label:range.value===30&&i%3!==0&&i!==days.value.length-1?'':d.label,value:Math.round(d[metric.value]??0)})))
const percent=(value,target)=>value!==null&&target>0?Math.round(value/target*100):null
const progress=(value,target)=>Math.max(0,Math.min(100,percent(value,target)??0))
const ready=computed(()=>!loading.value&&!error.value)
async function load(){
 if(!auth.user)return
 const id=++requestId,start=startDate.value
 loading.value=true;error.value=''
 try{const [food,water,g]=await Promise.all([foodTotalsByDay(auth.user.id,start,today),waterTotalsByDay(auth.user.id,start,today),getGoals(auth.user.id)]);if(id!==requestId)return;foodMap.value=food;waterMap.value=water;goals.value=g}
 catch(err){if(id===requestId){error.value=tr('Laporan belum dapat dimuat. Silakan coba kembali.','The report could not be loaded. Please try again.');foodMap.value={};waterMap.value={};showError(err.message)}}
 finally{if(id===requestId)loading.value=false}
}
function exportCsv(){
 if(!ready.value)return
 const header=['date','food_recorded','food_items','energy_kcal','protein_g','carbohydrates_g','fat_g','water_recorded','water_ml']
 const rows=days.value.map(d=>[d.ymd,d.hasFood?'yes':'no',d.items,d.calories??'',d.protein??'',d.carbohydrates??'',d.fat??'',d.hasWater?'yes':'no',d.water??''])
 const csv=[header,...rows].map(row=>row.join(',')).join('\r\n')
 const blob=new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'})
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download=`nutriscan-report-${startDate.value}-${today}.csv`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function printReport(){if(ready.value)window.print()}
watch(range,load)
onMounted(load)
</script>

<template>
<div class="page nutrition-report">
 <header class="page-header report-heading"><div><span class="eyebrow">NUTRISCAN / ANALYTICS</span><h1>{{tr('Laporan nutrisi','Nutrition reports')}}</h1><p class="page-sub">{{tr('Analisis asupan dan konsistensi pencatatan berdasarkan data Anda.','Analyze intake and logging consistency using your own records.')}}</p></div><div class="inline report-controls"><button class="btn btn-secondary" :disabled="!ready" @click="exportCsv"><AppIcon name="download" :size="17" /> CSV</button><button class="btn btn-primary" :disabled="!ready" @click="printReport"><AppIcon name="file" :size="17" />{{tr('Cetak / PDF','Print / PDF')}}</button></div></header>
 <section class="card card-body report-filter"><div><span class="note">{{tr('Periode laporan','Report period')}}</span><strong>{{startDate}} - {{today}}</strong></div><div class="segmented report-controls" :aria-label="tr('Periode laporan','Report period')"><button v-for="n in rangeOptions" :key="n" type="button" :class="{active:range===n}" :aria-pressed="range===n" @click="range=n">{{n}} {{tr('hari','days')}}</button></div></section>
 <div v-if="loading" class="card card-body stack" role="status"><div class="skeleton" style="height:160px" /><span class="note">{{t('loading')}}</span></div>
 <div v-else-if="error" class="card card-body stack" role="alert"><p>{{error}}</p><button class="btn btn-secondary" @click="load">{{tr('Coba lagi','Retry')}}</button></div>
 <template v-else>
  <div class="report-stats"><article v-for="m in metrics" :key="m.key" class="card report-stat"><span class="report-icon" :class="m.tint"><AppIcon :name="m.icon" :size="22" /></span><span class="report-stat-label">{{tr('Rata-rata','Average')}} {{m.label.toLowerCase()}}</span><strong class="report-stat-number">{{format(stats[m.key])}} <small>{{m.unit}}</small></strong><div class="report-progress"><i :style="{width:progress(stats[m.key],targets[m.key])+'%',background:m.color}" /></div><span class="note">{{stats[m.key]===null?tr('Belum ada catatan','No records yet'):tr('Per hari tercatat','Per recorded day')}}</span></article></div>
  <div class="report-layout"><section class="card trend-report"><div class="card-header"><div><h2 class="card-title">{{tr('Tren asupan harian','Daily intake trend')}}</h2><p class="note">{{tr('Pilih indikator untuk melihat perubahan selama periode laporan.','Select a metric to view changes during the report period.')}}</p></div><label class="report-controls"><select v-model="metric" class="select" :aria-label="tr('Indikator grafik','Chart metric')"><option v-for="m in metrics" :key="m.key" :value="m.key">{{m.label}}</option></select></label></div><div class="card-body stack"><div class="spread"><div><span class="note">{{activeMetric.label}} · {{tr('Rata-rata','Average')}}</span><div class="chart-value">{{format(stats[metric])}} <small>{{activeMetric.unit}}</small></div></div><div class="chart-target"><span class="note">{{tr('Target saat ini','Current goal')}}</span><strong>{{format(targets[metric])}} {{activeMetric.unit}}</strong></div></div><div class="report-chart"><BarChart :points="chartPoints" :target="targets[metric]" :accent="activeMetric.color" :height="190" /></div><p class="note">{{tr('Batang nol dapat menunjukkan hari tanpa pencatatan. Target yang ditampilkan adalah target saat ini, bukan riwayat perubahan target.','Zero bars may represent days without records. The displayed target is your current goal, not historical goal changes.')}}</p></div></section>
  <section class="card card-body stack coverage-card"><span class="report-icon purple"><AppIcon name="calendar" :size="24" /></span><h2 class="card-title">{{tr('Kelengkapan pencatatan','Logging coverage')}}</h2><div class="coverage-block"><div class="spread"><span>{{tr('Hari dengan catatan makanan','Food logging days')}}</span><strong>{{stats.foodDays}}/{{range}}</strong></div><div class="report-progress"><i :style="{width:stats.foodDays/range*100+'%',background:'var(--charcoal)'}" /></div></div><div class="coverage-block"><div class="spread"><span>{{tr('Hari dengan catatan air','Water logging days')}}</span><strong>{{stats.waterDays}}/{{range}}</strong></div><div class="report-progress"><i :style="{width:stats.waterDays/range*100+'%',background:'#0284c7'}" /></div></div><div class="coverage-total"><strong>{{stats.items}}</strong><span>{{tr('Total catatan makanan','Total food records')}}</span></div><p class="note">{{tr('Rata-rata makanan dan air dihitung terpisah berdasarkan hari yang memiliki catatan masing-masing.','Food and water averages are calculated separately using their respective recorded days.')}}</p></section></div>
  <section class="card card-body stack"><h2 class="card-title">{{tr('Perbandingan dengan target nutrisi','Comparison with nutrition goals')}}</h2><div class="goal-comparisons"><div v-for="m in metrics" :key="m.key" class="goal-comparison"><div class="spread"><strong>{{m.label}}</strong><span class="note">{{percent(stats[m.key],targets[m.key])===null?'—':percent(stats[m.key],targets[m.key])+'%'}}</span></div><div class="report-progress"><i :style="{width:progress(stats[m.key],targets[m.key])+'%',background:m.color}" /></div><span class="note">{{format(stats[m.key])}} / {{format(targets[m.key])}} {{m.unit}}</span></div></div><p class="note">{{tr('Perbandingan ini menggambarkan catatan yang tersedia dan tidak menilai kecukupan gizi secara klinis.','These comparisons describe available records and do not clinically assess nutritional adequacy.')}}</p></section>
  <section class="card report-table-card"><div class="card-header"><div><h2 class="card-title">{{tr('Rincian harian','Daily breakdown')}}</h2><span class="note">{{tr('Tanda — menunjukkan tidak ada catatan pada hari tersebut.','A dash indicates no record for that day.')}}</span></div><button class="btn btn-secondary btn-sm report-controls" @click="exportCsv"><AppIcon name="download" :size="15" /> CSV</button></div><div class="table-scroll"><table class="table report-table"><thead><tr><th>{{tr('Tanggal','Date')}}</th><th>{{tr('Makanan','Foods')}}</th><th>{{tr('Energi','Energy')}} (kcal)</th><th>{{tr('Protein','Protein')}} (g)</th><th>{{tr('Karbohidrat','Carbs')}} (g)</th><th>{{tr('Lemak','Fat')}} (g)</th><th>{{tr('Air','Water')}} (ml)</th></tr></thead><tbody><tr v-for="d in [...days].reverse()" :key="d.ymd"><td><strong>{{d.ymd}}</strong></td><td>{{d.items}}</td><td>{{format(d.calories,1)}}</td><td>{{format(d.protein,1)}}</td><td>{{format(d.carbohydrates,1)}}</td><td>{{format(d.fat,1)}}</td><td>{{format(d.water,1)}}</td></tr></tbody></table></div></section>
  <footer class="report-footer"><strong>NutriScan AI</strong><p>{{tr('Laporan bersumber dari catatan pengguna. Informasi dari pemindaian AI bersifat estimasi. Dokumen ini bukan hasil pemeriksaan klinis.','Reports are based on user records. AI scan values are estimates. This document is not a clinical assessment.')}}</p></footer>
 </template>
</div>
</template>

<style scoped>
.nutrition-report{gap:22px}.report-heading{align-items:center}.report-filter{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px}.report-filter>div:first-child{display:flex;flex-direction:column;gap:5px}.report-filter strong{font-size:.85rem}.report-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}.report-stat{padding:18px;display:flex;flex-direction:column;gap:12px;min-width:0}.report-icon{width:43px;height:43px;border-radius:12px;display:grid;place-items:center;flex-shrink:0}.report-icon.green{color:#059669;background:#10b9811a}.report-icon.blue{color:#0284c7;background:#0ea5e91a}.report-icon.amber{color:#d97706;background:#f59e0b1a}.report-icon.purple{color:#8b5cf6;background:#8b5cf61a}.report-stat-label{font-size:.75rem;color:var(--muted);line-height:1.4}.report-stat-number,.chart-value{font-size:1.8rem;letter-spacing:-.05em;line-height:1.2}.report-stat-number small,.chart-value small{font-size:.72rem;letter-spacing:0;color:var(--muted);font-weight:500}.report-progress{height:7px;border-radius:12px;background:var(--surface-2);overflow:hidden}.report-progress i{display:block;height:100%;border-radius:12px}.report-layout{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(230px,1fr);gap:18px;align-items:start}.trend-report .card-header{flex-wrap:wrap;gap:12px}.trend-report .card-header p{margin:4px 0 0}.chart-value{font-size:2.3rem;font-weight:800;margin-top:5px}.chart-target{display:flex;flex-direction:column;gap:5px;text-align:right}.chart-target strong{font-size:.86rem}.report-chart{min-height:190px;display:flex;align-items:flex-end;overflow:hidden}.report-chart>*{width:100%}.coverage-card{gap:19px}.coverage-block{display:flex;flex-direction:column;gap:9px}.coverage-block .spread{font-size:.76rem;gap:12px}.coverage-total{background:var(--surface-2);border-radius:13px;padding:15px;display:flex;flex-direction:column;gap:5px}.coverage-total strong{font-size:1.8rem;letter-spacing:-.04em}.coverage-total span{font-size:.75rem;color:var(--muted)}.goal-comparisons{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:18px}.goal-comparison{display:flex;flex-direction:column;gap:9px;min-width:0}.goal-comparison strong{font-size:.8rem;overflow-wrap:anywhere}.report-table{width:100%;font-variant-numeric:tabular-nums}.report-table th:not(:first-child),.report-table td:not(:first-child){text-align:right}.report-footer{border-top:1px solid var(--border);padding-top:15px;color:var(--muted);font-size:.72rem}.report-footer p{margin:5px 0 0;line-height:1.6}@media(max-width:1300px){.report-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.goal-comparisons{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:1000px){.report-layout{grid-template-columns:1fr}}@media(max-width:600px){.report-stats,.goal-comparisons{grid-template-columns:repeat(2,minmax(0,1fr))}.report-stat{padding:13px;gap:9px}.report-stat-number{font-size:1.45rem}.report-heading .report-controls{width:100%}.report-heading .report-controls>*{flex:1;justify-content:center}.report-filter .segmented{width:100%}.report-filter .segmented button{flex:1}.report-chart{overflow-x:auto}.report-chart>*{min-width:280px}.chart-value{font-size:1.8rem}}
</style>

<style>
@media screen and (max-width:1023px){
.nutrition-report .report-layout{grid-template-columns:minmax(0,1fr)}
.nutrition-report .report-stats,.nutrition-report .goal-comparisons{grid-template-columns:repeat(3,minmax(0,1fr))}
.nutrition-report .report-layout>*,.nutrition-report .report-stats>*,.nutrition-report .goal-comparisons>*{min-width:0;max-width:100%}
.nutrition-report .report-chart,.nutrition-report .table-scroll{min-width:0;max-width:100%;overflow-x:auto}
}
@media screen and (max-width:767px){
.nutrition-report .report-stats,.nutrition-report .goal-comparisons{grid-template-columns:repeat(2,minmax(0,1fr))}
.nutrition-report .report-filter{gap:8px;flex-wrap:wrap}
.nutrition-report .report-filter>*{min-width:0;max-width:100%}
.nutrition-report .report-chart>*{min-width:0;max-width:100%}
}
@media screen and (max-width:360px){
.nutrition-report .report-stats,.nutrition-report .goal-comparisons{grid-template-columns:minmax(0,1fr)}
}
@media print{
 @page{size:A4 landscape;margin:10mm}
 body:has(.nutrition-report){background:white!important;color:#111827!important}
 .app-shell:has(.nutrition-report){display:block!important;background:white!important;min-height:0!important;height:auto!important;overflow:visible!important}
 .app-shell:has(.nutrition-report) .sidebar,.app-shell:has(.nutrition-report) .topbar,.app-shell:has(.nutrition-report) .bottom-nav,.app-shell:has(.nutrition-report) .water-banner,.nutrition-report .report-controls{display:none!important}
 .app-shell:has(.nutrition-report) .main-content{margin:0!important;padding:0!important;width:100%!important;max-width:none!important;height:auto!important;overflow:visible!important}
 .nutrition-report{--surface:#fff;--surface-2:#f1f5f9;--text:#111827;--muted:#475569;--border:#dbe2ea;--navy:#39434D;width:100%!important;max-width:none!important;margin:0!important;padding:0!important;gap:12px!important;background:white!important;color:#111827!important;font-size:10pt;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 .nutrition-report .card{background:white!important;border:1px solid #dbe2ea!important;box-shadow:none!important;break-inside:avoid}
 .nutrition-report .report-stats,.nutrition-report .goal-comparisons{grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:8px!important}
 .nutrition-report .report-layout{grid-template-columns:1.8fr 1fr!important;gap:12px!important}
 .nutrition-report .report-stat{padding:11px!important;gap:6px!important}
 .nutrition-report .report-stat-number{font-size:16pt!important}
 .nutrition-report .report-table-card{break-inside:auto!important}
 .nutrition-report .table-scroll{overflow:visible!important;max-height:none!important}
 .nutrition-report .report-table{min-width:0!important;width:100%!important;font-size:9pt!important}
 .nutrition-report .report-table thead{display:table-header-group}
 .nutrition-report .report-table tr{break-inside:avoid}
 .nutrition-report .report-table th,.nutrition-report .report-table td{padding:6px!important;color:#111827!important;white-space:normal!important}
 .nutrition-report .report-footer{break-inside:avoid}
}
</style>
