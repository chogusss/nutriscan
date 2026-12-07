<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { todayYmd } from '@/services/data'
import { listHabitLogs, toggleHabit, listAchievements, unlockAchievement } from '@/services/wellness'
import { showError, showSuccess } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'

const { lang,t }=useI18n()
const tr=(id,en)=>lang.value==='en'?en:id
const today=todayYmd()
const selected=ref(today),logs=ref([]),achievements=ref([]),loading=ref(true),saving=ref(false),error=ref('')
const habits=computed(()=>[
 {key:'food_diary',icon:'calendar',color:'green',title:tr('Catat makanan','Log meals'),desc:tr('Luangkan waktu untuk mencatat makanan yang dikonsumsi.','Take time to record the meals you eat.')},
 {key:'hydration',icon:'droplet',color:'blue',title:tr('Jaga hidrasi','Stay hydrated'),desc:tr('Minum air sesuai kebutuhan tubuh.','Drink water according to your needs.')},
 {key:'movement',icon:'activity',color:'orange',title:tr('Aktif bergerak','Stay active'),desc:tr('Lakukan aktivitas fisik sesuai kemampuan.','Move in a way that suits your abilities.')},
 {key:'mindful_meal',icon:'bowl',color:'purple',title:tr('Makan dengan sadar','Mindful eating'),desc:tr('Perhatikan rasa, rasa lapar, dan kenyamanan saat makan.','Pay attention to taste, hunger, and comfort while eating.')},
 {key:'sleep_routine',icon:'moon',color:'purple',title:tr('Rutinitas tidur','Sleep routine'),desc:tr('Luangkan waktu untuk beristirahat secara teratur.','Make time for a consistent rest routine.')},
])
function shift(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
const dates=computed(()=>Array.from({length:7},(_,i)=>shift(today,i-6)))
const lookup=computed(()=>new Set(logs.value.map(r=>r.completed_on+':'+r.habit_key)))
const count=day=>habits.value.filter(h=>lookup.value.has(day+':'+h.key)).length
const checked=key=>lookup.value.has(selected.value+':'+key)
const dailyCount=computed(()=>count(selected.value))
const weeklyCount=computed(()=>dates.value.reduce((sum,d)=>sum+count(d),0))
const weeklyPercent=computed(()=>Math.round(weeklyCount.value/(habits.value.length*7)*100))
const activeDays=computed(()=>new Set(logs.value.map(r=>r.completed_on)).size)
const streak=computed(()=>{let n=0;let day=count(today)>0?today:shift(today,-1);while(n<90&&count(day)>0){n++;day=shift(day,-1)}return n})
const fullDays=computed(()=>[...new Set(logs.value.map(r=>r.completed_on))].filter(day=>count(day)===habits.value.length).length)
const awards=computed(()=>[
 {key:'first_habit',icon:'check',title:tr('Langkah pertama','First step'),desc:tr('Catat satu kebiasaan.','Complete one habit.'),value:logs.value.length,target:1},
 {key:'three_day_streak',icon:'flame',title:tr('Mulai konsisten','Building consistency'),desc:tr('Catat kebiasaan selama tiga hari berturut-turut.','Log habits for three consecutive days.'),value:streak.value,target:3},
 {key:'seven_active_days',icon:'calendar',title:tr('Tujuh hari aktif','Seven active days'),desc:tr('Catat kebiasaan pada tujuh hari berbeda.','Log habits on seven different days.'),value:activeDays.value,target:7},
 {key:'complete_day',icon:'target',title:tr('Rutinitas lengkap','Complete routine'),desc:tr('Selesaikan semua kebiasaan dalam satu hari.','Complete all habits in a single day.'),value:fullDays.value,target:1},
 {key:'habit_fifty',icon:'heart',title:tr('Kebiasaan berkelanjutan','Sustainable habits'),desc:tr('Catat 50 aktivitas kebiasaan.','Record 50 habit activities.'),value:logs.value.length,target:50},
])
const unlocked=key=>achievements.value.some(a=>a.achievement_key===key)
const dateLabel=(day,opts)=>new Date(day+'T12:00:00Z').toLocaleDateString(lang.value==='en'?'en-US':'id-ID',{...opts,timeZone:'UTC'})
async function syncAwards(){
 const pending=awards.value.filter(a=>a.value>=a.target&&!unlocked(a.key))
 if(!pending.length)return
 for(const award of pending)await unlockAchievement(award.key)
 achievements.value=await listAchievements()
 showSuccess(tr('Pencapaian baru berhasil dibuka!','New achievement unlocked!'))
}
async function load(){loading.value=true;error.value='';try{const [habitRows,awardRows]=await Promise.all([listHabitLogs(shift(today,-89),today),listAchievements()]);logs.value=habitRows;achievements.value=awardRows;await syncAwards()}catch(err){error.value=err.message}finally{loading.value=false}}
async function change(key){if(saving.value||loading.value||error.value)return;saving.value=true;const day=selected.value;const next=!lookup.value.has(day+':'+key);try{await toggleHabit(key,day,next);if(next)logs.value.push({habit_key:key,completed_on:day});else logs.value=logs.value.filter(r=>r.habit_key!==key||r.completed_on!==day);await syncAwards()}catch(err){showError(err.message)}finally{saving.value=false}}
onMounted(load)
</script>

<template>
<div class="page habits-page">
 <div class="page-header"><div><span class="eyebrow">NUTRISCAN / WELLNESS</span><h1>{{tr('Kebiasaan sehat','Healthy habits')}}</h1><p class="page-sub">{{tr('Bangun rutinitas yang realistis dan pantau konsistensi Anda.','Build a realistic routine and track your consistency.')}}</p></div></div>
 <div v-if="loading" class="card card-body" role="status">{{t('loading')}}</div>
 <div v-else-if="error" class="card card-body stack"><div class="alert alert-danger">{{error}}</div><button class="btn btn-secondary" @click="load">{{tr('Coba lagi','Retry')}}</button></div>
 <template v-else>
  <div class="grid grid-3"><article class="stat habit-stat"><span class="habit-icon green"><AppIcon name="check" :size="23" /></span><span class="stat-label">{{tr('Aktivitas hari terpilih','Selected day activities')}}</span><strong class="stat-value">{{dailyCount}} / {{habits.length}}</strong><div class="progress"><div class="progress-bar" :style="{width:dailyCount/habits.length*100+'%'}" /></div></article><article class="stat habit-stat"><span class="habit-icon orange"><AppIcon name="flame" :size="23" /></span><span class="stat-label">{{tr('Hari berturut-turut','Current streak')}}</span><strong class="stat-value">{{streak}} <small>{{tr('hari','days')}}</small></strong><span class="note">{{tr('Minimal satu aktivitas per hari','At least one activity each day')}}</span></article><article class="stat habit-stat"><span class="habit-icon blue"><AppIcon name="chart" :size="23" /></span><span class="stat-label">{{tr('Konsistensi mingguan','Weekly consistency')}}</span><strong class="stat-value">{{weeklyPercent}}%</strong><span class="note">{{weeklyCount}} / {{habits.length*7}} {{tr('aktivitas','activities')}}</span></article></div>
  <section class="card"><div class="card-header"><div><h2 class="card-title">{{tr('Aktivitas tujuh hari terakhir','Last seven days')}}</h2><span class="note">{{tr('Pilih tanggal untuk mengelola kebiasaan.','Select a date to manage habits.')}}</span></div><button class="btn btn-secondary btn-sm" :disabled="saving" @click="selected=today">{{t('today')}}</button></div><div class="card-body habit-calendar"><button v-for="day in dates" :key="day" type="button" class="habit-day" :class="{selected:day===selected}" :aria-pressed="day===selected" :disabled="saving" @click="selected=day"><span>{{dateLabel(day,{weekday:'short'})}}</span><strong>{{dateLabel(day,{day:'numeric'})}}</strong><span class="day-indicator"><span :style="{width:count(day)/habits.length*100+'%'}" /></span><small>{{count(day)}}/{{habits.length}}</small></button></div></section>
  <div class="habits-layout"><section class="card"><div class="card-header"><div><h2 class="card-title">{{tr('Daftar kebiasaan','Habit checklist')}}</h2><span class="note">{{dateLabel(selected,{weekday:'long',day:'numeric',month:'long'})}}</span></div><span class="badge">{{dailyCount}}/{{habits.length}}</span></div><label v-for="habit in habits" :key="habit.key" class="habit-row" :class="{completed:checked(habit.key)}"><span class="habit-icon" :class="habit.color"><AppIcon :name="habit.icon" :size="21" /></span><span class="habit-text"><strong>{{habit.title}}</strong><small>{{habit.desc}}</small></span><input type="checkbox" :checked="checked(habit.key)" :disabled="saving" @change="change(habit.key)" /></label><div class="card-body note">{{tr('Kebiasaan dicentang secara mandiri dan tidak otomatis mengubah catatan nutrisi atau air minum.','Habits are self-reported and do not automatically change nutrition or water records.')}}</div></section><aside class="card card-body stack"><span class="habit-icon green"><AppIcon name="heart" :size="24" /></span><h2>{{tr('Fokus pada konsistensi','Focus on consistency')}}</h2><p class="muted">{{tr('Anda tidak harus menyelesaikan semua kebiasaan setiap hari. Sesuaikan aktivitas dengan kondisi tubuh, waktu, dan kebutuhan pribadi.','You do not need to complete every habit every day. Adapt activities to your health, schedule, and personal needs.')}}</p><RouterLink :to="{name:'diary'}" class="btn btn-secondary btn-block">{{t('diary_title')}}</RouterLink><RouterLink :to="{name:'water'}" class="btn btn-secondary btn-block">{{t('water_title')}}</RouterLink></aside></div>
  <section class="stack"><div class="page-header"><div><h2>{{tr('Pencapaian','Achievements')}}</h2><p class="page-sub">{{tr('Apresiasi untuk rutinitas yang telah Anda bangun.','Recognition for the routines you have built.')}}</p></div><span class="badge">{{awards.filter(a=>unlocked(a.key)).length}} / {{awards.length}}</span></div><div class="award-grid"><article v-for="award in awards" :key="award.key" class="card award-card" :class="{unlocked:unlocked(award.key)}"><span class="award-icon"><AppIcon :name="unlocked(award.key)?award.icon:'lock'" :size="26" /></span><span class="badge" :class="{'badge-success':unlocked(award.key)}">{{unlocked(award.key)?tr('Tercapai','Unlocked'):tr('Dalam proses','In progress')}}</span><h3>{{award.title}}</h3><p class="note">{{award.desc}}</p><div class="progress"><div class="progress-bar" :style="{width:Math.min(100,award.value/award.target*100)+'%'}" /></div><span class="note">{{unlocked(award.key)?award.target:Math.min(award.value,award.target)}} / {{award.target}}</span></article></div></section>
  <p class="note">{{tr('Statistik kebiasaan menggunakan data 90 hari terakhir. Pencapaian yang sudah terbuka tetap tersimpan.','Habit statistics use the last 90 days of data. Previously unlocked achievements remain saved.')}}</p>
 </template>
</div>
</template>

<style scoped>
.habit-stat{display:flex;flex-direction:column;gap:10px;padding:22px}.habit-icon{display:grid;place-items:center;width:46px;height:46px;flex-shrink:0;border-radius:13px}.habit-icon.green{background:var(--pale);color:var(--navy)}.habit-icon.blue{background:var(--info-soft);color:var(--info)}.habit-icon.orange{background:var(--warning-soft);color:var(--warning)}.habit-icon.purple{background:#6366f11a;color:#818cf8}.habit-calendar{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px}.habit-day{display:flex;flex-direction:column;align-items:center;gap:6px;border:1px solid var(--border);border-radius:13px;background:var(--surface);color:var(--muted);cursor:pointer;padding:12px 6px;font-size:.76rem}.habit-day strong{font-size:1.3rem;color:var(--text)}.habit-day.selected{background:var(--pale);border-color:var(--accent);color:var(--navy)}.day-indicator{display:block;width:70%;height:5px;border-radius:10px;overflow:hidden;background:var(--border)}.day-indicator>span{display:block;height:100%;background:var(--accent);border-radius:10px}.habits-layout{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(240px,1fr);gap:20px;align-items:start}.habit-row{display:flex;align-items:center;gap:14px;padding:16px 20px;border-bottom:1px solid var(--border);cursor:pointer}.habit-row.completed{background:var(--pale-2)}.habit-text{flex:1;display:flex;flex-direction:column;gap:4px;min-width:0}.habit-text small{color:var(--muted);font-size:.76rem}.habit-row input{width:20px;height:20px;accent-color:var(--charcoal);flex-shrink:0;cursor:pointer}.award-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px}.award-card{padding:20px;display:flex;flex-direction:column;align-items:flex-start;gap:12px}.award-card .progress{margin-top:auto}.award-icon{width:56px;height:56px;display:grid;place-items:center;border-radius:16px;background:var(--surface-2);color:var(--muted)}.award-card.unlocked .award-icon{background:var(--pale);color:var(--navy)}.award-card p{margin:0;min-height:36px}@media(max-width:1000px){.habits-layout{grid-template-columns:1fr}}@media(max-width:600px){.habit-calendar{gap:4px;padding:10px}.habit-day{padding:9px 2px;font-size:.65rem}.habit-day strong{font-size:1rem}.habit-row{padding:14px 12px;gap:9px}.award-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.award-card{padding:14px}.award-card h3{font-size:.9rem}}@media(max-width:360px){.award-grid{grid-template-columns:1fr}}
/* Responsive feature layout */
@media screen and (max-width:767px){.habits-layout{grid-template-columns:minmax(0,1fr)}.habit-calendar{grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}.habit-calendar>*{min-width:0}.award-grid{grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr))}}
</style>
