<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { apiRequest } from '@/lib/api'
import { showError, showSuccess } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'

const {lang}=useI18n()
const tr=(id,en)=>lang.value==='en'?en:id
const campaigns=ref([])
const loading=ref(false)
const saving=ref(false)
const loadError=ref(false)
const reviewing=ref(false)
const cancelTarget=ref(null)
const form=ref({title:'',body:'',route:'/app',scheduledAt:''})
const routes=computed(()=>[{value:'/app',label:'Dashboard'},{value:'/app/water',label:tr('Hidrasi','Hydration')},{value:'/app/diary',label:'Food Diary'},{value:'/app/meal-planner',label:tr('Rencana makan','Meal planner')},{value:'/app/report',label:tr('Laporan','Reports')},{value:'/app/body-progress',label:tr('Perkembangan tubuh','Body progress')},{value:'/app/goals',label:tr('Target nutrisi','Nutrition goals')},{value:'/app/settings',label:tr('Pengaturan','Settings')}])
const valid=computed(()=>form.value.title.trim().length>0&&form.value.title.length<=100&&form.value.body.trim().length>0&&form.value.body.length<=300)
const metrics=computed(()=>[{label:tr('Kampanye terbaru','Recent campaigns'),value:campaigns.value.length,icon:'bell'},{label:tr('Dalam antrean','Queued'),value:campaigns.value.filter(c=>c.status==='queued').length,icon:'clock'},{label:tr('Sedang diproses','Processing'),value:campaigns.value.filter(c=>c.status==='processing').length,icon:'activity'},{label:tr('Selesai diproses','Completed'),value:campaigns.value.filter(c=>c.status==='completed').length,icon:'check'}])
function statusLabel(status){return ({draft:tr('Draf','Draft'),queued:tr('Antrean','Queued'),processing:tr('Diproses','Processing'),completed:tr('Selesai','Completed'),cancelled:tr('Dibatalkan','Cancelled'),failed:tr('Gagal','Failed')})[status]||status}
function formatDate(value){return value?new Date(value).toLocaleString(lang.value==='en'?'en-US':'id-ID',{dateStyle:'medium',timeStyle:'short'}):''}
async function load(){if(loading.value)return;loading.value=true;loadError.value=false;try{const response=await apiRequest('/api/admin-push');campaigns.value=response.data||[]}catch(err){loadError.value=true;showError(err.message)}finally{loading.value=false}}
async function submit(){if(!valid.value||saving.value||!reviewing.value)return;saving.value=true;try{const scheduled=form.value.scheduledAt?new Date(form.value.scheduledAt):null;if(scheduled&&!Number.isFinite(scheduled.getTime()))throw new Error(tr('Jadwal tidak valid.','Invalid schedule.'));await apiRequest('/api/admin-push',{method:'POST',body:{action:'create',title:form.value.title.trim(),body:form.value.body.trim(),route:form.value.route,scheduledAt:scheduled?scheduled.toISOString():null}});showSuccess(tr('Pengumuman masuk antrean.','Announcement queued.'));form.value={title:'',body:'',route:'/app',scheduledAt:''};reviewing.value=false;await load()}catch(err){showError(err.message)}finally{saving.value=false}}
async function cancel(){if(!cancelTarget.value||saving.value)return;saving.value=true;try{await apiRequest('/api/admin-push',{method:'POST',body:{action:'cancel',id:cancelTarget.value.id}});cancelTarget.value=null;showSuccess(tr('Kampanye dibatalkan.','Campaign cancelled.'));await load()}catch(err){showError(err.message)}finally{saving.value=false}}
onMounted(()=>void load())
</script>

<template>
<div class="page admin-notifications-page">
  <header class="page-header"><div><span class="eyebrow">NUTRISCAN / ADMINISTRATION</span><h1>{{tr('Pusat notifikasi','Notification center')}}</h1><p class="page-sub">{{tr('Kelola pengumuman dan notifikasi pengguna.','Manage announcements and user notifications.')}}</p></div><button type="button" class="btn btn-secondary" :disabled="loading" @click="load">{{tr('Perbarui','Refresh')}}</button></header>
  <div class="notification-metrics"><article v-for="item in metrics" :key="item.label" class="card card-body stack"><span class="notification-icon"><AppIcon :name="item.icon" :size="23" /></span><span class="note">{{item.label}}</span><strong class="notification-number">{{item.value}}</strong></article></div>
  <div class="notification-layout">
    <section class="card card-body stack"><h2>{{tr('Buat pengumuman','Create announcement')}}</h2><p class="note">{{tr('Hanya pengguna yang menyetujui pengumuman dan mengaktifkan notifikasi yang dapat menerima pesan.','Only users who opted in and enabled notifications can receive announcements.')}}</p>
      <form class="stack" @submit.prevent="reviewing=true">
        <label class="field"><span class="field-label">{{tr('Judul','Title')}}</span><input v-model="form.title" class="input" maxlength="100" required :disabled="reviewing||saving"/><small class="note">{{form.title.length}} / 100</small></label>
        <label class="field"><span class="field-label">{{tr('Isi pengumuman','Announcement message')}}</span><textarea v-model="form.body" class="input" rows="4" maxlength="300" required :disabled="reviewing||saving"/><small class="note">{{form.body.length}} / 300</small></label>
        <label class="field"><span class="field-label">{{tr('Halaman tujuan','Destination')}}</span><select v-model="form.route" class="input" :disabled="reviewing||saving"><option v-for="route in routes" :key="route.value" :value="route.value">{{route.label}}</option></select></label>
        <label class="field"><span class="field-label">{{tr('Jadwal pengiriman','Delivery schedule')}}</span><input v-model="form.scheduledAt" class="input" type="datetime-local" :disabled="reviewing||saving"/><small class="note">{{tr('Kosongkan untuk memasukkan ke antrean sekarang. Waktu mengikuti perangkat administrator.','Leave blank to queue now. Times follow the administrator device.')}}</small></label>
        <button v-if="!reviewing" type="submit" class="btn btn-primary" :disabled="!valid||saving">{{tr('Tinjau pengumuman','Review announcement')}}</button>
        <div v-else class="stack"><p class="note">{{tr('Konfirmasi pengiriman kepada pengguna yang telah memberikan persetujuan.','Confirm delivery to users who have opted in.')}}</p><button type="button" class="btn btn-primary" :disabled="saving||!valid" @click="submit">{{tr('Konfirmasi pengiriman','Confirm delivery')}}</button><button type="button" class="btn btn-secondary" :disabled="saving" @click="reviewing=false">{{tr('Kembali mengedit','Back to edit')}}</button></div>
      </form>
    </section>
    <aside class="card card-body stack"><h2>{{tr('Pratinjau notifikasi','Notification preview')}}</h2><div class="notification-preview"><div class="inline"><img src="/icons/icon-192.png" width="28" height="28" alt=""/><small>NutriScan AI</small></div><strong>{{form.title||tr('Judul pengumuman','Announcement title')}}</strong><p>{{form.body||tr('Isi notifikasi akan ditampilkan di sini.','Your notification message will appear here.')}}</p></div><p class="note">{{tr('Jangan memasukkan informasi kesehatan pribadi, kredensial, atau data sensitif pengguna ke dalam pengumuman.','Do not include private health information, credentials or sensitive user data in announcements.')}}</p></aside>
  </div>
  <section class="card card-body stack"><h2>{{tr('Riwayat kampanye','Campaign history')}}</h2><p class="note">{{tr('Menampilkan 50 kampanye terakhir. Status selesai tidak menjamin seluruh perangkat menerima notifikasi.','Showing the latest 50 campaigns. Completed status does not guarantee receipt by every device.')}}</p><p v-if="loadError" role="alert" class="note">{{tr('Riwayat tidak dapat dimuat.','Campaign history could not be loaded.')}}</p><p v-else-if="loading" role="status" class="note">{{tr('Memuat...','Loading...')}}</p><p v-else-if="!campaigns.length" class="note">{{tr('Belum ada pengumuman.','No announcements yet.')}}</p><article v-for="item in campaigns" :key="item.id" class="campaign-row"><div class="spread"><strong>{{item.title}}</strong><span class="badge">{{statusLabel(item.status)}}</span></div><p>{{item.body}}</p><small class="note">{{formatDate(item.scheduled_at)}}</small><button v-if="['draft','queued','processing'].includes(item.status)&&cancelTarget?.id!==item.id" type="button" class="btn btn-secondary btn-sm" :disabled="saving" @click="cancelTarget=item">{{tr('Batalkan','Cancel')}}</button><div v-if="cancelTarget?.id===item.id" class="stack"><p class="note">{{tr('Pesan yang sudah terkirim tidak dapat ditarik kembali.','Previously delivered messages cannot be recalled.')}}</p><div class="inline"><button type="button" class="btn btn-danger btn-sm" :disabled="saving" @click="cancel">{{tr('Konfirmasi pembatalan','Confirm cancellation')}}</button><button type="button" class="btn btn-secondary btn-sm" :disabled="saving" @click="cancelTarget=null">{{tr('Kembali','Back')}}</button></div></div></article></section>
</div>
</template>

<style scoped>
.notification-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.notification-number{font-size:1.6rem}.notification-icon{display:grid;place-items:center;width:44px;height:44px;border-radius:13px;background:var(--pale);color:var(--navy)}.notification-layout{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:18px;align-items:start}.notification-preview{display:flex;flex-direction:column;gap:10px;border:1px solid var(--border);background:var(--surface-2);padding:16px;border-radius:16px;overflow-wrap:anywhere}.notification-preview p,.campaign-row p{margin:0;overflow-wrap:anywhere}.campaign-row{display:flex;flex-direction:column;align-items:stretch;gap:9px;border-bottom:1px solid var(--border);padding:14px 0}.campaign-row strong{overflow-wrap:anywhere}.campaign-row>.btn{align-self:flex-start}.notification-layout>*{min-width:0}@media(max-width:900px){.notification-layout{grid-template-columns:1fr}.notification-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:360px){.notification-metrics{grid-template-columns:1fr}}
</style>
