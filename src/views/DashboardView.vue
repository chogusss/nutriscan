<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { addWaterLog, foodTotalsByDay, getGoals, listFoodLogsByDate, listWaterLogsByDate, localYmd, num, publicUrl, todayYmd } from '@/services/data'
import { getWellnessPreferences, listMealPlans, listHabitLogs } from '@/services/wellness'
import { showError, showSuccess } from '@/lib/toast'
import { addDays, formatDayLabel, formatTime, ymdToDate } from '@/lib/datetime'
import AppIcon from '@/components/AppIcon.vue'
import DonutChart from '@/components/DonutChart.vue'

const {t,lang}=useI18n()
const auth=useAuthStore()
const tr=(id,en)=>lang.value==='en'?en:id
const today=todayYmd()
const loading=ref(true),waterSaving=ref(false),error=ref(''),logs=ref([]),goals=ref(null),waterMl=ref(0),weekMap=ref({}),preferences=ref(null),plans=ref(null),habits=ref(null)
const mealTypes=['breakfast','lunch','dinner','snack']
const firstName=computed(()=>(auth.displayName||'').trim().split(' ')[0])
const greeting=computed(()=>{const hour=new Date().getHours();return hour<11?t('greeting_morning'):hour<15?t('greeting_afternoon'):hour<19?t('greeting_evening'):lang.value==='en'?t('greeting_evening'):t('greeting_night')})
const todayLabel=computed(()=>new Date().toLocaleDateString(lang.value==='en'?'en-GB':'id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))
const format=n=>Math.round(Number(n)||0).toLocaleString(lang.value==='en'?'en-US':'id-ID')
const totals=computed(()=>logs.value.reduce((acc,row)=>{for(const key of Object.keys(acc))acc[key]+=num(row[key]);return acc},{calories:0,protein:0,carbohydrates:0,fat:0,fiber:0,sugar:0,sodium:0}))
const targets=computed(()=>({calories:num(goals.value?.daily_calories,2000),protein:num(goals.value?.daily_protein,100),carbohydrates:num(goals.value?.daily_carbs,250),fat:num(goals.value?.daily_fat,65),water:num(goals.value?.daily_water_ml,2000)}))
const percentage=(value,target)=>target>0?Math.round(value/target*100):0
const progress=(value,target)=>Math.max(0,Math.min(100,percentage(value,target)))
const calPercent=computed(()=>percentage(totals.value.calories,targets.value.calories))
const calorieSegments=computed(()=>{const target=targets.value.calories;const value=totals.value.calories;return target>0?[{label:'consumed',value:Math.min(value,target),color:'#91BD88'},{label:'remaining',value:Math.max(0,target-value),color:'var(--border)'}]:[{label:'empty',value:1,color:'var(--border)'}]})
const macroCards=computed(()=>[{key:'protein',label:t('protein'),icon:'heart',color:'var(--warning)',tint:'amber'},{key:'carbohydrates',label:t('carbohydrates'),icon:'apple',color:'var(--info)',tint:'blue'},{key:'fat',label:t('fat'),icon:'droplet',color:'var(--success)',tint:'green'}])
const caloriePoints=computed(()=>Array.from({length:7},(_,i)=>{const date=localYmd(addDays(ymdToDate(today),i-6));return {label:formatDayLabel(date,lang.value),value:Math.round(weekMap.value[date]?.calories||0)}}))
const weekOffset=ref(0)
const calendarDays=computed(()=>{const base=ymdToDate(today);const start=addDays(base,-base.getDay()+weekOffset.value*7);return Array.from({length:7},(_,i)=>{const date=addDays(start,i);return {key:localYmd(date),label:date.toLocaleDateString(lang.value==='en'?'en-GB':'id-ID',{weekday:'short'}),date:date.getDate()}})})
const calendarMonth=computed(()=>ymdToDate(calendarDays.value[3].key).toLocaleDateString(lang.value==='en'?'en-GB':'id-ID',{month:'long',year:'numeric'}))
const recapMacros=computed(()=>['carbohydrates','protein','fat'].map(key=>macroCards.value.find(m=>m.key===key)))
const chartMaximum=computed(()=>Math.max(1,targets.value.calories,...caloriePoints.value.map(p=>p.value))*1.12)
const chartY=value=>104-Math.max(0,value)/chartMaximum.value*90
const chartCoordinates=computed(()=>caloriePoints.value.map((p,i)=>(14+i*292/6)+','+chartY(p.value)).join(' '))
const recordedDays=computed(()=>Object.values(weekMap.value).filter(day=>Number(day.calories)>0).length)
const mealGroups=computed(()=>mealTypes.map(type=>({type,items:logs.value.filter(row=>row.meal_type===type)})).filter(group=>group.items.length))
const completedMeals=computed(()=>plans.value?.filter(row=>row.is_completed).length||0)
const habitCount=computed(()=>new Set((habits.value||[]).map(row=>row.habit_key)).size)
const actions=computed(()=>[
 {route:'scan',icon:'scan',tint:'green',title:tr('Scan makanan','Scan food'),desc:tr('Analisis foto atau teks','Photo or text analysis')},
 {route:'diary',icon:'calendar',tint:'blue',title:tr('Catat makanan','Food diary'),desc:tr('Kelola asupan harian','Manage daily intake')},
 {route:'food-library',icon:'utensils',tint:'amber',title:tr('Pustaka makanan','Food library'),desc:tr('Barcode dan favorit','Barcodes and favorites')},
 {route:'meal-planner',icon:'calendar',tint:'purple',title:tr('Rencana makan','Meal planner'),desc:tr('Susun menu mingguan','Plan weekly meals')},
 {route:'health-calculator',icon:'activity',tint:'blue',title:tr('Kalkulator kesehatan','Health calculator'),desc:'BMI, BMR & TDEE'},
 {route:'body-progress',icon:'chart',tint:'green',title:tr('Perkembangan tubuh','Body progress'),desc:tr('Riwayat pengukuran','Measurement history')},
 {route:'habits',icon:'heart',tint:'purple',title:tr('Kebiasaan sehat','Healthy habits'),desc:tr('Pantau rutinitas','Track your routines')},
 {route:'nutrition-goals',icon:'target',tint:'amber',title:tr('Target nutrisi','Nutrition goals'),desc:tr('Sesuaikan kebutuhan','Adjust your goals')}
])
async function load(){if(!auth.user)return;loading.value=true;error.value='';try{const start=localYmd(addDays(ymdToDate(today),-6));const [g,food,water,week]=await Promise.all([getGoals(auth.user.id),listFoodLogsByDate(auth.user.id,today),listWaterLogsByDate(auth.user.id,today),foodTotalsByDay(auth.user.id,start,today)]);goals.value=g;logs.value=food;waterMl.value=water.reduce((sum,row)=>sum+num(row.amount_ml),0);weekMap.value=week;const extra=await Promise.allSettled([getWellnessPreferences(),listMealPlans(today,today),listHabitLogs(today,today)]);preferences.value=extra[0].status==='fulfilled'?extra[0].value:null;plans.value=extra[1].status==='fulfilled'?extra[1].value:null;habits.value=extra[2].status==='fulfilled'?extra[2].value:null}catch(err){error.value=tr('Data dashboard belum dapat dimuat. Periksa koneksi dan coba kembali.','Dashboard data could not be loaded. Check your connection and retry.');showError(err.message)}finally{loading.value=false}}
async function quickWater(){if(!auth.user||waterSaving.value||loading.value||error.value)return;waterSaving.value=true;try{await addWaterLog(auth.user.id,250,'Dashboard quick add');waterMl.value+=250;showSuccess('+250 ml')}catch(err){showError(err.message)}finally{waterSaving.value=false}}
async function refreshHydration(){
 if(!auth.user)return
 const userId=auth.user.id
 try{
  const records=await listWaterLogsByDate(userId,todayYmd())
  if(auth.user?.id===userId)waterMl.value=records.reduce((sum,row)=>sum+num(row.amount_ml),0)
 }catch(err){showError(err.message)}
}
onMounted(()=>{
 load()
 window.addEventListener('nutriscan:water-updated',refreshHydration)
})
onUnmounted(()=>window.removeEventListener('nutriscan:water-updated',refreshHydration))
</script>

<template>
<div class="page modern-dashboard">
 <header class="dashboard-heading"><div><span class="eyebrow">{{todayLabel}}</span><h1>{{greeting}}, {{firstName}}</h1><p>{{tr('Pantau nutrisi dan kebiasaan sehat Anda dalam satu tempat.','Track your nutrition and healthy habits in one place.')}}</p></div><RouterLink :to="{name:'scan'}" class="btn btn-primary"><AppIcon name="scan" :size="19" />{{tr('Scan makanan','Scan food')}}</RouterLink></header>
 <div v-if="error" class="card card-body stack" role="alert"><p>{{error}}</p><button class="btn btn-secondary" @click="load">{{tr('Coba lagi','Retry')}}</button></div>
 <div v-else-if="loading" class="dashboard-loading" role="status"><div class="skeleton" /><div class="skeleton" /><span class="note">{{t('loading')}}</span></div>
 <template v-else>
  <section v-if="preferences&&!preferences.onboarding_completed" class="setup-banner"><span class="dashboard-icon green"><AppIcon name="target" :size="23" /></span><div><strong>{{tr('Personalisasikan pengalaman Anda','Personalize your experience')}}</strong><p>{{tr('Atur tujuan, preferensi makanan, dan kebiasaan harian.','Set your goals, food preferences and daily routines.')}}</p></div><RouterLink :to="{name:'onboarding'}" class="btn btn-secondary btn-sm">{{tr('Mulai pengaturan','Get started')}}<AppIcon name="chevron-right" :size="15" /></RouterLink></section>
  <div class="wellness-bento"><div class="wellness-bento-main"><div class="wellness-bento-top"><section class="assistant-feature"><div class="wellness-hero-art" aria-hidden="true"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="91" fill="#F7FAEF"/><circle cx="100" cy="100" r="77" fill="#E7EBD9"/><circle cx="100" cy="100" r="68" fill="#FAFCF3"/><g v-for="i in 12" :key="i" :transform="'rotate('+i*30+' 100 100)'"><ellipse cx="100" cy="55" rx="15" ry="27" :fill="i%2?'#719657':'#A4BD72'"/><path d="M100 35V75" stroke="#DCE8BE" stroke-width="1.5"/></g><g v-for="i in 7" :key="'food'+i" :transform="'rotate('+i*51+' 100 100)'"><circle cx="100" cy="66" r="10" fill="#DE8C65"/><circle cx="100" cy="66" r="6" fill="#F0AA7E"/><ellipse cx="83" cy="79" rx="9" ry="6" fill="#E8CB76"/></g><circle cx="100" cy="100" r="19" fill="#F0E2B4"/><path d="M84 100Q100 81 116 100Q100 119 84 100" fill="#739B5A"/></svg></div><div class="spread"><span class="assistant-feature-icon"><AppIcon name="sparkles" :size="25" /></span><span class="assistant-tag">AI ASSISTANT</span></div><h2>{{tr('Ada pertanyaan tentang nutrisi?','Questions about nutrition?')}}</h2><p>{{tr('Temukan ide menu, pahami label gizi, dan pelajari kebiasaan makan seimbang bersama asisten AI.','Explore meal ideas, understand food labels and learn about balanced eating with your AI assistant.')}}</p><RouterLink :to="{name:'nutrition-assistant'}" class="assistant-link">{{tr('Tanya asisten AI','Ask AI assistant')}}<AppIcon name="chevron-right" :size="17" /></RouterLink></section><section class="card trend-card"><div class="card-header"><div><h2 class="card-title">{{tr('Tren asupan energi','Energy intake trend')}}</h2><p class="note">{{tr('Catatan makanan selama tujuh hari terakhir','Food records from the past seven days')}}</p></div><RouterLink :to="{name:'report'}" class="btn btn-secondary btn-sm">{{tr('Laporan','Reports')}}<AppIcon name="chevron-right" :size="14" /></RouterLink></div><div class="card-body stack"><div class="trend-summary"><span class="dashboard-icon green"><AppIcon name="chart" :size="23" /></span><div><strong>{{recordedDays}} / 7</strong><span class="note">{{tr('hari dengan energi tercatat','days with recorded energy')}}</span></div></div><div class="dashboard-chart"><svg class="wellness-line-chart" viewBox="0 0 340 155" role="img" :aria-label="caloriePoints.map(p=>p.label+': '+p.value+' kcal').join(', ')"><defs><linearGradient id="intake-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#D8EFA7" stop-opacity=".22"/><stop offset="100%" stop-color="#D8EFA7" stop-opacity="0"/></linearGradient></defs><g transform="translate(10,10)"><path v-for="y in [24,64,104]" :key="y" :d="'M14 '+y+'H306'" stroke="#FFFFFF20" fill="none"/><polygon :points="'14,104 '+chartCoordinates+' 306,104'" fill="url(#intake-area)"/><path v-if="targets.calories>0" :d="'M14 '+chartY(targets.calories)+'H306'" stroke="#F4CB65" stroke-width="1.4" stroke-dasharray="5 5" fill="none"/><polyline :points="chartCoordinates" stroke="#D8EFA7" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle v-for="(point,i) in caloriePoints" :key="i" :cx="14+i*292/6" :cy="chartY(point.value)" r="3.5" fill="#B9DFC9" stroke="#252C34" stroke-width="1.2"><title>{{point.label}}: {{point.value}} kcal</title></circle><text v-for="(point,i) in caloriePoints" :key="'label'+i" :x="14+i*292/6" y="128" fill="#D5DFD8" font-size="9" text-anchor="middle">{{point.label}}</text></g></svg><div class="chart-legend"><span><i class="intake-dot"/>{{tr('Asupan energi','Energy intake')}}</span><span><i class="target-dot"/>{{tr('Target','Goal')}}</span></div></div><p class="note">{{tr('Nilai nol dapat berarti belum ada catatan makanan, bukan tidak makan.','Zero may indicate missing food records rather than no food intake.')}}</p></div></section></div><div class="wellness-bento-bottom"><section class="recap-section"><h2 class="bento-heading">{{tr('Ringkasan harian','Daily recap')}}</h2><div class="card recap-card"><div v-for="macro in recapMacros" :key="macro.key" class="recap-row"><span class="recap-amount" :class="macro.tint">{{format(totals[macro.key])}} g</span><div class="recap-detail"><div class="spread"><span>{{macro.label}}</span><strong>{{percentage(totals[macro.key],targets[macro.key])}}%</strong></div><div class="dashboard-progress"><i :style="{width:progress(totals[macro.key],targets[macro.key])+'%'}" /></div><small>{{tr('Target','Goal')}} {{format(targets[macro.key])}} g</small></div></div></div></section><div class="bento-meals"><h2 class="bento-heading">{{tr('Kalori harian','Daily calories')}}</h2><section class="card meals-card"><div class="card-header"><div><h2 class="card-title">{{tr('Makanan hari ini','Today’s meals')}}</h2><p class="note">{{logs.length}} {{tr('catatan makanan','food records')}}</p></div><RouterLink :to="{name:'diary'}" class="btn btn-secondary btn-sm">{{tr('Lihat semua','View all')}}</RouterLink></div><div v-if="!mealGroups.length" class="dashboard-empty"><span class="dashboard-icon green"><AppIcon name="utensils" :size="27" /></span><h3>{{tr('Belum ada makanan tercatat','No meals logged yet')}}</h3><p class="note">{{tr('Mulai dengan memindai makanan atau menambahkan catatan secara manual.','Start by scanning food or adding a manual record.')}}</p><RouterLink :to="{name:'diary'}" class="btn btn-primary btn-sm"><AppIcon name="plus" :size="15" />{{tr('Catat makanan','Log food')}}</RouterLink></div><div v-else class="card-body"><div v-for="group in mealGroups" :key="group.type" class="meal-group"><div class="meal-group-heading"><span>{{t('meal_'+group.type)}}</span><strong>{{format(group.items.reduce((sum,row)=>sum+num(row.calories),0))}} kcal</strong></div><div v-for="row in group.items" :key="row.id" class="dashboard-meal-row"><div class="meal-thumbnail"><img v-if="row.image_path" :src="publicUrl(row.image_path)" alt="" loading="lazy" /><AppIcon v-else name="utensils" :size="18" /></div><div class="dashboard-meal-info"><strong>{{row.food_name}}</strong><small>{{row.portion}} {{row.portion_unit}} · {{formatTime(row.logged_at,lang)}}</small></div><strong>{{format(row.calories)}} <small>kcal</small></strong></div></div></div></section></div></div></div><aside class="wellness-bento-side"><section class="card wellness-calendar"><div class="spread"><h2 class="card-title">{{calendarMonth}}</h2><div class="calendar-controls"><button type="button" :aria-label="tr('Minggu sebelumnya','Previous week')" @click="weekOffset--"><AppIcon name="chevron-left" :size="18" /></button><button type="button" :aria-label="tr('Minggu berikutnya','Next week')" @click="weekOffset++"><AppIcon name="chevron-right" :size="18" /></button></div></div><div class="calendar-days"><div v-for="day in calendarDays" :key="day.key" class="calendar-day" :class="{current:day.key===today}" :aria-current="day.key===today?'date':undefined"><span>{{day.label}}</span><strong>{{day.date}}</strong><i v-if="day.key===today" /></div></div></section><section class="energy-card"><div class="energy-main"><div class="energy-text"><span class="energy-tag"><AppIcon name="flame" :size="16" />{{tr('Target kalori','Calories budget')}}</span><div class="energy-value">{{format(totals.calories)}} <small>kcal</small></div><p>{{tr('Target harian','Daily target')}}: {{format(targets.calories)}} kcal</p><RouterLink :to="{name:'nutrition-goals'}" class="energy-link">{{tr('Kelola target','Manage goals')}}<AppIcon name="chevron-right" :size="15" /></RouterLink></div><div class="energy-ring"><DonutChart :segments="calorieSegments" :size="200" :thickness="20" :center-value="calPercent+'%'" :center-label="tr('dari target','of goal')" /></div></div><div class="energy-bottom"><div><span>{{tr('Tercatat','Logged')}}</span><strong>{{logs.length}} {{tr('makanan','foods')}}</strong></div><div><span>{{totals.calories>targets.calories?tr('Di atas target','Above goal'):tr('Selisih target','Goal difference')}}</span><strong>{{format(Math.abs(targets.calories-totals.calories))}} kcal</strong></div></div></section><section class="card card-body hydration-card"><div class="spread"><span class="dashboard-icon blue"><AppIcon name="droplet" :size="24" /></span><RouterLink :to="{name:'water'}" class="note">{{tr('Detail','Details')}} →</RouterLink></div><h2 class="card-title">{{tr('Hidrasi harian','Daily hydration')}}</h2><div class="hydration-number">{{format(waterMl)}} <small>/ {{format(targets.water)}} ml</small></div><div class="dashboard-progress water-progress"><i :style="{width:progress(waterMl,targets.water)+'%',background:'#78B9C7'}" /></div><div class="spread"><span class="note">{{percentage(waterMl,targets.water)}}% {{tr('dari target','of goal')}}</span><span class="note">{{tr('Hari ini','Today')}}</span></div><button class="btn btn-primary btn-block hydration-button" :disabled="waterSaving" @click="quickWater"><AppIcon name="plus" :size="17" />{{waterSaving?t('loading'):'+250 ml'}}</button></section></aside></div><section class="quick-section"><div class="section-heading"><div><h2>{{tr('Akses cepat','Quick actions')}}</h2><p>{{tr('Semua yang Anda perlukan untuk mengelola nutrisi.','Everything you need to manage your nutrition.')}}</p></div></div><div class="actions-grid"><RouterLink v-for="action in actions" :key="action.route" :to="{name:action.route}" class="card action-card"><span class="dashboard-icon" :class="action.tint"><AppIcon :name="action.icon" :size="21" /></span><div><strong>{{action.title}}</strong><small>{{action.desc}}</small></div><AppIcon class="action-chevron" name="chevron-right" :size="16" /></RouterLink></div></section><div class="wellness-extras"><section class="card card-body stack"><div class="spread"><h2 class="card-title">{{tr('Informasi nutrisi tambahan','Additional nutrients')}}</h2><RouterLink :to="{name:'report'}" class="note">{{tr('Lihat laporan','View report')}}</RouterLink></div><div class="additional-nutrients"><div v-for="item in [{key:'fiber',label:tr('Serat','Fiber'),unit:'g'},{key:'sugar',label:tr('Gula','Sugar'),unit:'g'},{key:'sodium',label:tr('Natrium','Sodium'),unit:'mg'}]" :key="item.key"><span>{{item.label}}</span><strong>{{format(totals[item.key])}} <small>{{item.unit}}</small></strong></div></div><p class="note">{{tr('Ringkasan berdasarkan informasi nutrisi yang tercatat. Nilai dari AI merupakan estimasi.','Summary based on logged nutrition information. AI-derived values are estimates.')}}</p></section><section class="card card-body stack"><div class="spread"><span class="dashboard-icon amber"><AppIcon name="calendar" :size="22" /></span><RouterLink :to="{name:'meal-planner'}" class="note">{{tr('Buka planner','Open planner')}} →</RouterLink></div><h2 class="card-title">{{tr('Rencana makan hari ini','Today’s meal plan')}}</h2><template v-if="plans!==null"><strong class="side-number">{{completedMeals}} / {{plans.length}} <small>{{tr('selesai','completed')}}</small></strong><div class="dashboard-progress"><i :style="{width:progress(completedMeals,plans.length)+'%',background:'#C5A447'}" /></div><p class="note">{{plans.length?tr('Status berdasarkan rencana makan yang Anda tandai.','Status reflects meal plans you mark as completed.'):tr('Belum ada menu yang direncanakan.','No meals planned yet.')}}</p></template><p v-else class="note">{{tr('Ringkasan rencana makan belum tersedia.','Meal plan summary is unavailable.')}}</p><RouterLink :to="{name:'meal-planner'}" class="btn btn-secondary btn-block">{{tr('Atur rencana makan','Manage meal plan')}}</RouterLink></section><section class="card card-body stack"><div class="spread"><span class="dashboard-icon purple"><AppIcon name="heart" :size="22" /></span><RouterLink :to="{name:'habits'}" class="note">{{tr('Detail','Details')}} →</RouterLink></div><h2 class="card-title">{{tr('Kebiasaan sehat','Healthy habits')}}</h2><template v-if="habits!==null"><strong class="side-number">{{habitCount}} / 5 <small>{{tr('aktivitas','activities')}}</small></strong><div class="habit-indicators"><i v-for="index in 5" :key="index" :class="{checked:index<=habitCount}" /></div><p class="note">{{tr('Pantau rutinitas sesuai kebutuhan dan kemampuan Anda.','Track routines at your own pace and according to your needs.')}}</p></template><p v-else class="note">{{tr('Ringkasan kebiasaan belum tersedia.','Habit summary is unavailable.')}}</p><RouterLink :to="{name:'habits'}" class="btn btn-secondary btn-block">{{tr('Kelola kebiasaan','Manage habits')}}</RouterLink></section></div>
  <footer class="dashboard-footer"><span>NutriScan AI</span><span>{{tr('Informasi nutrisi untuk edukasi dan pemantauan mandiri.','Nutrition information for education and self-monitoring.')}}</span></footer>
 </template>
</div>
</template>

<style scoped>
.modern-dashboard{gap:26px}.dashboard-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}.dashboard-heading .eyebrow{font-size:.73rem;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--muted)}.dashboard-heading h1{font-size:clamp(1.65rem,2.4vw,2.15rem);letter-spacing:-.045em;margin:7px 0}.dashboard-heading p,.section-heading p{color:var(--muted);font-size:.83rem;margin:0}.dashboard-icon{width:44px;height:44px;border-radius:13px;display:grid;place-items:center;flex-shrink:0}.dashboard-icon.green{background:#10b9811c;color:#059669}.dashboard-icon.blue{background:#0ea5e91c;color:#0284c7}.dashboard-icon.amber{background:#f59e0b1c;color:#d97706}.dashboard-icon.purple{background:#8b5cf61c;color:#8b5cf6}.setup-banner{display:flex;align-items:center;gap:14px;padding:16px 18px;border-radius:15px;background:var(--pale-2);border:1px solid var(--border)}.setup-banner>div{flex:1}.setup-banner p{font-size:.76rem;color:var(--muted);margin:4px 0 0}.overview-grid{display:grid;grid-template-columns:minmax(300px,1.65fr) repeat(3,minmax(135px,1fr));gap:15px}.energy-card{display:flex;flex-direction:column;justify-content:space-between;border:1px solid var(--border);border-radius:18px;background:var(--surface);padding:20px;box-shadow:var(--shadow-xs);gap:16px}.energy-main{display:flex;align-items:center;gap:10px;justify-content:space-between}.energy-text{min-width:0}.energy-tag{display:flex;align-items:center;gap:7px;font-size:.76rem;color:var(--muted);font-weight:700}.energy-value{font-size:clamp(1.6rem,2.6vw,2.6rem);letter-spacing:-.065em;font-weight:800;line-height:1.3;margin-top:8px;white-space:nowrap}.energy-value small,.macro-value small{font-size:.8rem;color:var(--muted);font-weight:500;letter-spacing:0}.energy-text p{font-size:.72rem;color:var(--muted);margin:2px 0 12px}.energy-link{color:var(--navy);font-size:.72rem;font-weight:700;display:inline-flex;align-items:center;gap:4px}.energy-ring{flex-shrink:0}.energy-bottom{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--border);padding-top:14px;gap:12px}.energy-bottom>div{display:flex;flex-direction:column;gap:6px}.energy-bottom>div+div{border-left:1px solid var(--border);padding-left:14px}.energy-bottom span{font-size:.69rem;color:var(--muted)}.energy-bottom strong{font-size:.85rem}.macro-card{padding:18px;display:flex;flex-direction:column;gap:13px;justify-content:space-between;min-width:0}.macro-title{font-size:.8rem;color:var(--muted);font-weight:600}.macro-percent{font-size:.7rem;font-weight:800}.macro-value{font-size:1.8rem;font-weight:800;letter-spacing:-.05em;line-height:1.2}.dashboard-progress{height:7px;border-radius:20px;background:var(--surface-2);overflow:hidden}.dashboard-progress i{display:block;height:100%;border-radius:20px;transition:width .3s ease}.quick-section{display:flex;flex-direction:column;gap:14px}.section-heading h2{font-size:1.15rem;margin:0 0 5px}.actions-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.action-card{display:flex;align-items:center;gap:11px;min-height:86px;padding:13px;color:var(--text);text-decoration:none;transition:transform .15s,border-color .15s}.action-card:hover{transform:translateY(-2px);border-color:var(--accent);text-decoration:none;color:var(--text)}.action-card .dashboard-icon{width:40px;height:40px;border-radius:11px}.action-card>div{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}.action-card strong{font-size:.79rem;line-height:1.35;overflow-wrap:anywhere}.action-card small{font-size:.66rem;color:var(--muted);line-height:1.4}.action-chevron{color:var(--muted);flex-shrink:0}.dashboard-content-grid{display:grid;grid-template-columns:minmax(0,1.9fr) minmax(250px,1fr);gap:20px;align-items:start}.dashboard-column{display:flex;flex-direction:column;gap:18px;min-width:0}.trend-card .card-header,.meals-card .card-header{align-items:center;gap:12px;flex-wrap:wrap}.trend-card .note,.meals-card .note{margin:4px 0 0}.trend-summary{display:flex;align-items:center;gap:12px}.trend-summary>div{display:flex;flex-direction:column;gap:3px}.trend-summary strong{font-size:1.3rem;letter-spacing:-.025em}.dashboard-chart{min-height:180px;display:flex;align-items:flex-end}.dashboard-chart>*{width:100%}.assistant-feature{padding:23px;display:flex;flex-direction:column;gap:14px;border-radius:18px;background:var(--charcoal);color:white;position:relative;overflow:hidden}.assistant-feature:after{content:'';width:180px;height:180px;position:absolute;right:-95px;top:-90px;border-radius:50%;border:35px solid #ffffff0a;pointer-events:none}.assistant-feature-icon{display:grid;place-items:center;width:48px;height:48px;background:#ffffff1c;border-radius:14px}.assistant-tag{font-size:.6rem;font-weight:700;letter-spacing:.12em;color:#a7f3d0}.assistant-feature h2{font-size:1.35rem;letter-spacing:-.025em;line-height:1.3;color:white;margin:0}.assistant-feature p{font-size:.8rem;line-height:1.65;color:#d1fae5;margin:0}.assistant-link{display:flex;justify-content:space-between;align-items:center;border-radius:11px;padding:11px 14px;background:white;color:#39434D;font-weight:700;font-size:.79rem;text-decoration:none}.assistant-link:hover{background:#ecfdf5;color:var(--charcoal);text-decoration:none}.hydration-card{display:flex;flex-direction:column;gap:13px}.hydration-number,.side-number{font-size:1.85rem;font-weight:800;letter-spacing:-.05em}.hydration-number small,.side-number small{font-size:.75rem;color:var(--muted);font-weight:500;letter-spacing:0}.water-progress{height:9px}.hydration-button{background:#0369a1;border-color:#0369a1;color:white}.hydration-button:hover{background:#075985;color:white}.dashboard-empty{padding:32px 20px;display:flex;align-items:center;flex-direction:column;text-align:center;gap:11px}.dashboard-empty h3{font-size:1rem}.dashboard-empty .note{max-width:340px;line-height:1.6}.meal-group+.meal-group{margin-top:18px}.meal-group-heading{display:flex;align-items:center;justify-content:space-between;color:var(--muted);font-size:.72rem;background:var(--surface-2);padding:10px 12px;border-radius:8px}.meal-group-heading strong{color:var(--text)}.dashboard-meal-row{display:flex;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid var(--border)}.dashboard-meal-row:last-child{border-bottom:0}.meal-thumbnail{width:44px;height:44px;border-radius:11px;background:var(--pale);color:var(--navy);display:grid;place-items:center;overflow:hidden;flex-shrink:0}.meal-thumbnail img{width:100%;height:100%;object-fit:cover}.dashboard-meal-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}.dashboard-meal-info strong{font-size:.83rem;overflow-wrap:anywhere}.dashboard-meal-info small,.dashboard-meal-row>strong small{color:var(--muted);font-size:.69rem;font-weight:500}.dashboard-meal-row>strong{white-space:nowrap;font-size:.8rem}.additional-nutrients{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.additional-nutrients>div{display:flex;flex-direction:column;gap:9px;background:var(--surface-2);padding:15px 12px;border-radius:12px}.additional-nutrients span{font-size:.73rem;color:var(--muted)}.additional-nutrients strong{font-size:1.2rem}.additional-nutrients small{font-size:.72rem;color:var(--muted);font-weight:500}.habit-indicators{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}.habit-indicators i{height:8px;border-radius:8px;background:var(--surface-2)}.habit-indicators .checked{background:#8b5cf6}.dashboard-footer{border-top:1px solid var(--border);padding-top:18px;display:flex;gap:12px;justify-content:space-between;flex-wrap:wrap;font-size:.69rem;color:var(--muted)}.dashboard-footer>span:first-child{font-weight:700}.dashboard-loading{display:grid;gap:16px}.dashboard-loading .skeleton{height:210px;border-radius:18px}.dashboard-loading .skeleton:nth-child(2){height:350px}@media(max-width:1450px){.overview-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.energy-card{grid-column:1/-1}.energy-main{justify-content:space-between}.actions-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:1100px){.actions-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.dashboard-content-grid{grid-template-columns:minmax(0,1fr)}}@media(max-width:600px){.modern-dashboard{gap:20px}.dashboard-heading{align-items:flex-start}.dashboard-heading>.btn{width:100%;justify-content:center}.overview-grid{gap:8px}.energy-card{padding:16px}.energy-ring{transform:scale(.9);transform-origin:right center}.energy-value{font-size:2rem}.macro-card{padding:11px;gap:10px}.macro-card .dashboard-icon{width:30px;height:30px;border-radius:8px}.macro-card .dashboard-icon svg{width:17px;height:17px}.macro-title{font-size:.66rem;overflow-wrap:anywhere}.macro-percent{font-size:.59rem}.macro-value{font-size:1.25rem}.macro-card .note{font-size:.62rem}.actions-grid{gap:9px}.action-card{padding:10px;min-height:82px;gap:8px}.action-card .dashboard-icon{width:33px;height:33px}.action-card .dashboard-icon svg{width:17px;height:17px}.action-card strong{font-size:.73rem}.action-card small{font-size:.62rem}.action-chevron{display:none}.setup-banner{flex-wrap:wrap}.setup-banner .btn{width:100%;justify-content:center}.additional-nutrients>div{padding:11px 8px}.additional-nutrients strong{font-size:1rem}}@media(prefers-reduced-motion:reduce){.action-card,.dashboard-progress i{transition:none}}
/* Charcoal & Pastel Wellness dashboard colors */
.dashboard-icon.green{background:#D8EFA7;color:#35452E}
.dashboard-icon.blue{background:#CDECF1;color:#295965}
.dashboard-icon.amber{background:#F4CB65;color:#634B1F}
.dashboard-icon.purple{background:#E5DFF2;color:#5E526F}
.energy-card{background:linear-gradient(125deg,#EDF5DB,#D8EBC5 65%,#C7E4D8);color:#252C34;border-color:#D4E4C8}
.energy-card .energy-tag,.energy-card .energy-text p,.energy-card .energy-value small,.energy-card .energy-bottom span{color:#50604D}
.energy-card .energy-link{color:#35452E}
.energy-card .energy-bottom,.energy-card .energy-bottom>div+div{border-color:#A8BBA67A}
.energy-ring{--text:#252C34;--muted:#50604D;--border:#F4F8E9;--surface:#EDF5DB}
.macro-card{background:var(--surface)}
.macro-card .dashboard-progress{background:var(--border)}
.trend-card{background:#252C34;border-color:#303841;color:#F5F7F2;--text:#F5F7F2;--text-soft:#E1E8DF;--muted:#BCC9C0;--border:#46515A;--pale:#39434D;--surface:#303841;--surface-2:#39434D;--navy:#D8EFA7}
.trend-card .card-title{color:#FFFFFF}
.trend-card .card-header{border-color:#46515A}
.trend-card .btn-secondary{background:#39434D;color:#F5F7F2;border-color:#58636C}
.trend-card .btn-secondary:hover{background:#46515A}
.assistant-feature{background:linear-gradient(130deg,#D8EFA7,#B9DFC9);color:#252C34}
.assistant-feature-icon{background:#FFFFFF70;color:#35452E}
.assistant-tag{color:#405841}
.assistant-feature h2{color:#252C34}
.assistant-feature p{color:#405841}
.assistant-link{background:#252C34;color:#FFFFFF}
.assistant-link:hover{background:#39434D;color:#FFFFFF}
.hydration-card{background:linear-gradient(135deg,#E6F4F3,#CDECF1);color:#252C34;--text:#252C34;--muted:#42616A;--border:#AACDD4;--surface-2:#F2FAFA}
.hydration-card .card-title{color:#252C34}
.hydration-button,.hydration-button:hover{background:#252C34;border-color:#252C34;color:#FFFFFF}
.meal-group:nth-child(3n+1) .meal-group-heading{background:#DDF0F3;color:#365963}
.meal-group:nth-child(3n+2) .meal-group-heading{background:#E8F4CF;color:#46583B}
.meal-group:nth-child(3n+3) .meal-group-heading{background:#F8ECCD;color:#6C572E}
.meal-group-heading strong{color:#252C34}
.habit-indicators .checked{background:#91BD88}
[data-theme='dark'] .energy-card{background:linear-gradient(135deg,#35463A,#2E403B);color:#F2F5EF;border-color:#506157}
[data-theme='dark'] .energy-card .energy-tag,[data-theme='dark'] .energy-card .energy-text p,[data-theme='dark'] .energy-card .energy-value small,[data-theme='dark'] .energy-card .energy-bottom span{color:#BECDBE}
[data-theme='dark'] .energy-card .energy-link{color:#D8EFA7}
[data-theme='dark'] .energy-ring{--text:#F2F5EF;--muted:#BECDBE;--border:#506157;--surface:#35463A}
[data-theme='dark'] .hydration-card{background:linear-gradient(135deg,#293C43,#314B51);color:#F2F5EF;--text:#F2F5EF;--muted:#BDD5D9;--border:#49676D;--surface-2:#405A60}
[data-theme='dark'] .hydration-card .card-title{color:#F2F5EF}
/* Wellness bento dashboard */
.modern-dashboard{gap:26px;padding-top:8px!important}
.modern-dashboard .dashboard-heading{justify-content:flex-end;gap:12px}
.modern-dashboard .dashboard-heading>div{margin-right:auto}
.modern-dashboard .dashboard-heading h1,.modern-dashboard .dashboard-heading p{display:none}
.modern-dashboard .dashboard-heading .eyebrow{text-transform:none;font-size:.83rem;letter-spacing:0;font-weight:500}
.wellness-bento{display:grid;grid-template-columns:minmax(0,2.25fr) minmax(270px,1fr);gap:18px;align-items:start}
.wellness-bento-main,.wellness-bento-side{display:flex;flex-direction:column;gap:18px;min-width:0}
.wellness-bento-top{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:16px;align-items:stretch}
.wellness-bento-bottom{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.35fr);gap:16px;align-items:stretch}
.wellness-bento .card,.wellness-bento .energy-card,.wellness-bento .assistant-feature{border-radius:28px;box-shadow:none}
.wellness-bento-top .assistant-feature{min-height:300px;justify-content:flex-end;padding:22px;gap:12px;background:linear-gradient(135deg,#D8EFA7,#B9DFC9)}
.wellness-bento-top .assistant-feature h2{font-size:clamp(1.4rem,2.1vw,2rem);max-width:260px;font-weight:600;letter-spacing:-.045em}
.wellness-bento-top .assistant-feature p{max-width:280px}
.wellness-bento-top .assistant-link{border-radius:999px;padding:12px 16px}
.wellness-bento .trend-card{min-height:300px;border:0;display:flex;flex-direction:column;overflow:hidden}
.wellness-bento .trend-card .card-header{border:0;padding:22px 20px 8px;align-items:flex-start}
.wellness-bento .trend-card .card-title{font-size:1.25rem;font-weight:600;letter-spacing:-.035em}
.wellness-bento .trend-card .card-body{padding:12px 20px 20px;flex:1;gap:10px}
.wellness-bento .trend-summary{gap:8px}
.wellness-bento .trend-summary .dashboard-icon{display:none}
.wellness-bento .trend-summary strong{font-weight:600;font-size:1.45rem}
.wellness-bento .dashboard-chart{min-height:112px;margin-inline:-4px;align-items:center}
.bento-heading{font-size:clamp(1.1rem,1.7vw,1.65rem);font-weight:500;letter-spacing:-.04em;margin:3px 0 15px}
.recap-section,.bento-meals{display:flex;flex-direction:column;min-width:0}
.recap-card{flex:1;padding:22px 16px;display:flex;flex-direction:column;justify-content:space-evenly;gap:22px;min-height:280px}
.recap-row{display:flex;align-items:center;gap:13px}
.recap-amount{flex-shrink:0;min-width:55px;min-height:55px;display:grid;place-items:center;border-radius:11px;padding:5px;font-size:.78rem;font-weight:600;color:#252C34}
.recap-amount.blue{background:#CDECF1}.recap-amount.amber{background:#F4CB65}.recap-amount.green{background:#D8EFA7}
.recap-detail{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;font-size:.76rem;color:var(--muted)}
.recap-detail .spread{gap:5px;flex-wrap:wrap}.recap-detail strong{color:var(--text);font-size:.74rem}.recap-detail small{font-size:.66rem}
.recap-detail .dashboard-progress{background:var(--border);height:6px}.recap-detail .dashboard-progress i{background:var(--primary)}
.bento-meals .meals-card{flex:1;min-height:280px}.bento-meals .meals-card .card-header{padding:16px 18px}.bento-meals .meals-card .card-title{font-size:.95rem;font-weight:600}
.bento-meals .meals-card .card-body{padding:12px 16px}.bento-meals .meal-group-heading{border-radius:14px;padding:13px;font-size:.85rem;font-weight:600}
.wellness-calendar{padding:20px 17px;gap:15px;display:flex;flex-direction:column}
.wellness-calendar .card-title{font-weight:600;font-size:1rem}.calendar-controls{display:flex;gap:5px}
.calendar-controls button{display:grid;place-items:center;background:transparent;color:var(--text);border:0;border-radius:9px;width:30px;height:32px;cursor:pointer}
.calendar-controls button:hover{background:var(--pale)}
.calendar-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}
.calendar-day{display:flex;flex-direction:column;align-items:center;gap:9px;padding:8px 2px;min-height:66px;border-radius:11px;font-size:.65rem;color:var(--muted)}
.calendar-day strong{font-size:.85rem;font-weight:600;color:var(--text)}
.calendar-day.current{background:#252C34;color:#D8EFA7}.calendar-day.current strong{color:#FFFFFF}.calendar-day i{width:5px;height:5px;background:#D8EFA7;border-radius:50%}
.wellness-bento-side .energy-card{background:var(--surface);color:var(--text);border-color:var(--border);padding:24px 18px}
.wellness-bento-side .energy-main{flex-direction:column;align-items:center;text-align:center;gap:18px}
.wellness-bento-side .energy-text{width:100%}.wellness-bento-side .energy-tag{justify-content:center;font-size:1.25rem;color:var(--text);font-weight:500;letter-spacing:-.035em}
.wellness-bento-side .energy-value{font-size:1.6rem;color:var(--text)}
.wellness-bento-side .energy-value small,.wellness-bento-side .energy-text p,.wellness-bento-side .energy-bottom span{color:var(--muted)}
.wellness-bento-side .energy-ring{padding:12px;background:linear-gradient(150deg,#DAE8AA,#B9DFC9);border-radius:50%;--text:#252C34;--muted:#50604D;--border:#F2F7DE;--surface:#E2EFD6}
.wellness-bento-side .energy-bottom{border-color:var(--border)}.wellness-bento-side .energy-link{color:var(--navy)}
.wellness-bento-side .hydration-card{min-height:210px;position:relative;overflow:hidden;background:linear-gradient(135deg,#E6F4F3,#B9DFC9);border:0}
.wellness-bento-side .hydration-card .card-title{font-size:1.3rem;font-weight:600;letter-spacing:-.035em}
.wellness-extras{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start}.wellness-extras .card{border-radius:24px;box-shadow:none}
.modern-dashboard .action-card{border-radius:20px;box-shadow:none}
@media(min-width:1024px) and (max-width:1250px){.wellness-bento{grid-template-columns:minmax(0,1fr) minmax(245px,.48fr)}.wellness-bento-top,.wellness-bento-bottom{grid-template-columns:1fr}.wellness-bento-side .energy-ring{padding:5px}.wellness-extras{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:1023px){.wellness-bento{grid-template-columns:minmax(0,1fr)}.wellness-bento-side{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}.wellness-calendar{grid-column:1/-1}.wellness-extras{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.wellness-bento-top,.wellness-bento-bottom,.wellness-bento-side,.wellness-extras{grid-template-columns:minmax(0,1fr)}.wellness-bento .card,.wellness-bento .energy-card,.wellness-bento .assistant-feature{border-radius:23px}.wellness-bento-top .assistant-feature{min-height:250px}.recap-card{min-height:240px}.modern-dashboard .dashboard-heading{flex-wrap:nowrap}.modern-dashboard .dashboard-heading>.btn{width:auto;white-space:nowrap;font-size:.75rem}.modern-dashboard .dashboard-heading .eyebrow{font-size:.68rem}.wellness-bento-side .energy-ring{transform:none}.wellness-calendar{grid-column:auto}}
[data-theme='dark'] .wellness-bento-side .hydration-card{background:linear-gradient(135deg,#293C43,#314B51)}
[data-theme='dark'] .calendar-day.current{background:#D8EFA7;color:#252C34}[data-theme='dark'] .calendar-day.current strong{color:#252C34}[data-theme='dark'] .calendar-day.current i{background:#252C34}
.wellness-line-chart{display:block;width:100%;height:auto;overflow:visible}
.wellness-bento .dashboard-chart{display:flex;flex-direction:column;align-items:stretch;gap:10px}
.chart-legend{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;font-size:.68rem;color:#D5DFD8}
.chart-legend span{display:flex;align-items:center;gap:6px}
.chart-legend i{display:inline-block;width:8px;height:8px;border-radius:50%}
.intake-dot{background:#D8EFA7}.target-dot{background:#F4CB65}
.wellness-bento-top .assistant-feature{isolation:isolate;position:relative;justify-content:flex-end;min-height:330px}
.wellness-hero-art{position:absolute;top:-34px;right:-30px;width:190px;pointer-events:none;z-index:-1;transform:rotate(-18deg);filter:drop-shadow(0 10px 16px #35452E25)}
.wellness-hero-art svg{display:block;width:100%;height:auto}
.wellness-bento-top .assistant-feature>.spread{margin-bottom:12px;justify-content:flex-start;gap:10px}
.wellness-bento-top .assistant-feature h2{max-width:85%;font-weight:600}
.wellness-bento-top .assistant-feature .assistant-link{width:fit-content;min-height:44px;gap:16px}
.wellness-bento-top .assistant-feature-icon{width:40px;height:40px;border-radius:12px}
@media(max-width:640px){.wellness-hero-art{width:155px}.wellness-bento-top .assistant-feature{min-height:290px}}
/* Responsive dashboard */
@media(max-width:1023px){
.modern-dashboard .dashboard-heading{flex-wrap:wrap;gap:12px}
.wellness-bento,.wellness-bento-top,.wellness-bento-bottom{grid-template-columns:minmax(0,1fr)}
.wellness-bento-side,.wellness-extras{grid-template-columns:repeat(2,minmax(0,1fr))}
.wellness-bento>*,.wellness-bento-top>*,.wellness-bento-bottom>*,.wellness-bento-side>*,.wellness-extras>*{min-width:0;max-width:100%}
}
@media(max-width:767px){
.wellness-bento-side,.wellness-extras,.dashboard-content-grid{grid-template-columns:minmax(0,1fr)}
.overview-grid,.actions-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.modern-dashboard .dashboard-heading>.btn{max-width:100%;white-space:normal}
.wellness-hero-art{width:clamp(100px,30vw,155px);max-width:40%}
.dashboard-meal-row>strong{white-space:normal;overflow-wrap:anywhere}
.chart-legend{flex-wrap:wrap}
}
@media(max-width:480px){
.overview-grid{grid-template-columns:minmax(0,1fr)}
.energy-value{white-space:normal;overflow-wrap:anywhere}
.calendar-days{grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}
.calendar-days>*{min-width:0;padding-inline:0}
.additional-nutrients{grid-template-columns:repeat(2,minmax(0,1fr))}
.actions-grid{gap:8px}
.wellness-bento,.wellness-bento-top,.wellness-bento-bottom,.wellness-bento-side{gap:12px}
}
</style>
