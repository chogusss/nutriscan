<script setup>
import { onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { supabase } from '@/lib/supabase'
import { apiRequest } from '@/lib/api'
import { getSettings, upsertSettings } from '@/services/data'
import { pushStatus, supportsPush, refreshPushStatus, enableBackgroundPush, disableBackgroundPush, listPushDevices, removePushDevice } from '@/lib/push-notifications'
import { showError, showSuccess } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'

const { lang } = useI18n()
const auth = useAuthStore()
const tr = (id,en) => lang.value === 'en' ? en : id
const supported = supportsPush()
const busy = ref(false)
const available = ref(false)
const devices = ref([])
const history = ref([])
const historyError = ref(false)
const historyLoading = ref(false)
const testLoading = ref(false)

async function loadHistory(){
  if(!auth.user || historyLoading.value) return
  const userId=auth.user.id
  historyLoading.value=true
  historyError.value=false
  try{
    const {data,error}=await supabase.from('notification_history').select('id,kind,title,body,created_at').eq('user_id',userId).order('created_at',{ascending:false}).limit(20)
    if(error) throw error
    if(auth.user?.id===userId) history.value=data||[]
  }catch{historyError.value=true}finally{historyLoading.value=false}
}

async function sendTest(){
  if(testLoading.value||!pushStatus.value.registered||!pushStatus.value.device?.id)return
  testLoading.value=true
  try{
    await apiRequest('/api/push-subscription',{method:'POST',body:{action:'test',id:pushStatus.value.device.id}})
    showSuccess(tr('Notifikasi percobaan masuk antrean pengiriman.','Test notification queued for delivery.'))
    await loadHistory()
  }catch(err){showError(err.message)}finally{testLoading.value=false}
}

function formatHistoryDate(value){
  return new Date(value).toLocaleString(lang.value==='en'?'en-US':'id-ID',{dateStyle:'medium',timeStyle:'short'})
}
const timezone = ref('Asia/Jakarta')
const preferences = ref({quiet_hours_enabled:false,quiet_start:'22:00',quiet_end:'07:00',broadcast_enabled:false})

async function loadDevices(){
  try { devices.value = await listPushDevices() } catch { devices.value = [] }
}
async function load(){
  if(!auth.user) return
  const userId = auth.user.id
  try {
    const [settings,result] = await Promise.all([getSettings(userId),supabase.from('push_preferences').select('*').eq('user_id',userId).maybeSingle()])
    if(result.error) throw result.error
    if(auth.user?.id !== userId) return
    timezone.value = settings?.timezone || 'Asia/Jakarta'
    if(result.data) preferences.value = {quiet_hours_enabled:result.data.quiet_hours_enabled,quiet_start:String(result.data.quiet_start).slice(0,5),quiet_end:String(result.data.quiet_end).slice(0,5),broadcast_enabled:result.data.broadcast_enabled}
    available.value = true
  } catch { available.value = false }
  await refreshPushStatus()
  await loadDevices()
}
async function togglePush(){
  if(busy.value || !available.value || !auth.user) return
  busy.value = true
  try {
    if(pushStatus.value.registered){
      await disableBackgroundPush()
      showSuccess(tr('Notifikasi latar belakang dinonaktifkan.','Background notifications disabled.'))
    }else{
      const settings = await getSettings(auth.user.id)
      if(!settings?.notifications_enabled) throw new Error(tr('Aktifkan dan simpan pengingat otomatis terlebih dahulu.','Enable and save automatic reminders first.'))
      if(await enableBackgroundPush()) showSuccess(tr('Notifikasi latar belakang diaktifkan.','Background notifications enabled.'))
    }
    await loadDevices()
  }catch(err){ showError(err.message) }finally{ busy.value=false }
}
async function removeDevice(id){
  if(busy.value) return
  busy.value=true
  try { await removePushDevice(id); await loadDevices(); showSuccess(tr('Perangkat dihapus.','Device removed.')) }catch(err){showError(err.message)}finally{busy.value=false}
}
function useDeviceTimezone(){ timezone.value=Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Jakarta' }
async function savePreferences(){
  if(!available.value || busy.value || !auth.user) return
  const userId=auth.user.id
  const p=preferences.value
  try { new Intl.DateTimeFormat('en',{timeZone:timezone.value.trim()}) } catch { showError(tr('Zona waktu tidak valid.','Invalid time zone.')); return }
  if(![p.quiet_start,p.quiet_end].every(v=>/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v)) || p.quiet_start===p.quiet_end){showError(tr('Periksa rentang jam tenang.','Check quiet hours.'));return}
  busy.value=true
  try{
    const {error}=await supabase.from('push_preferences').upsert({user_id:userId,...p},{onConflict:'user_id'})
    if(error)throw error
    await upsertSettings(userId,{timezone:timezone.value.trim()})
    window.dispatchEvent(new Event('nutriscan:reminders-updated'))
    showSuccess(tr('Preferensi notifikasi disimpan.','Notification preferences saved.'))
  }catch(err){showError(err.message)}finally{busy.value=false}
}
onMounted(()=>{void load();void loadHistory()})
</script>

<template>
<section class="card card-body stack">
  <div class="push-heading"><span class="push-icon"><AppIcon name="bell" :size="23" /></span><div><h2>{{tr('Notifikasi latar belakang','Background notifications')}}</h2><p class="note">{{tr('Terima pengingat meskipun aplikasi ditutup.','Receive reminders even when the app is closed.')}}</p></div></div>
  <div class="push-row"><div><strong>{{tr('Status perangkat ini','This device')}}</strong><p class="note">{{!supported?tr('Tidak didukung','Unsupported'):pushStatus.registered?tr('Terdaftar','Registered'):tr('Belum terdaftar','Not registered')}}</p></div><button type="button" class="btn btn-secondary btn-sm" :disabled="!supported||!available||busy||pushStatus.loading" @click="togglePush">{{pushStatus.registered?tr('Nonaktifkan','Disable'):tr('Aktifkan','Enable')}}</button></div>
  <button v-if="pushStatus.registered" type="button" class="btn btn-secondary btn-block" :disabled="testLoading||busy" @click="sendTest"><AppIcon name="bell" :size="17" />{{testLoading?tr('Memproses...','Processing...'):tr('Kirim notifikasi percobaan','Send test notification')}}</button>
  <p v-if="!available" class="note" role="alert">{{tr('Layanan notifikasi belum tersedia. Muat ulang aplikasi dan periksa koneksi internet.','Notification service is unavailable. Reload the application and check your internet connection.')}}</p>
  <p v-if="pushStatus.error" class="push-error" role="alert">{{tr('Registrasi notifikasi gagal:','Notification registration failed:')}} {{pushStatus.error}}</p>
  <p v-if="supported && available && !pushStatus.registered && !pushStatus.error" class="note">{{tr('Pastikan pengingat otomatis sudah diaktifkan dan disimpan, kemudian daftarkan perangkat ini.','Enable and save automatic reminders, then register this device.')}}</p>
  <p class="note">{{tr('Pada iPhone dan iPad, tambahkan aplikasi ke Layar Utama dan izinkan notifikasi. Pengiriman bergantung pada koneksi dan pengaturan perangkat.','On iPhone and iPad, add the app to your Home Screen and allow notifications. Delivery depends on connectivity and device settings.')}}</p>
  <label class="field"><span class="field-label">{{tr('Zona waktu','Time zone')}}</span><input v-model="timezone" class="input" placeholder="Asia/Jakarta" :disabled="!available||busy" /></label>
  <button type="button" class="btn btn-secondary btn-sm" :disabled="!available||busy" @click="useDeviceTimezone">{{tr('Gunakan zona waktu perangkat','Use device time zone')}}</button>
  <label class="checkbox-row"><input v-model="preferences.quiet_hours_enabled" type="checkbox" :disabled="!available||busy" />{{tr('Aktifkan jam tenang','Enable quiet hours')}}</label>
  <div class="push-time-grid"><label class="field"><span class="field-label">{{tr('Mulai','Start')}}</span><input v-model="preferences.quiet_start" type="time" class="input" :disabled="!available||busy||!preferences.quiet_hours_enabled" /></label><label class="field"><span class="field-label">{{tr('Selesai','End')}}</span><input v-model="preferences.quiet_end" type="time" class="input" :disabled="!available||busy||!preferences.quiet_hours_enabled" /></label></div>
  <label class="checkbox-row"><input v-model="preferences.broadcast_enabled" type="checkbox" :disabled="!available||busy" />{{tr('Izinkan pengumuman administrator','Allow administrator announcements')}}</label>
  <button type="button" class="btn btn-primary" :disabled="!available||busy" @click="savePreferences">{{tr('Simpan preferensi','Save preferences')}}</button>
  <h2>{{tr('Perangkat terdaftar','Registered devices')}}</h2>
  <p v-if="!devices.length" class="note">{{tr('Tidak ada perangkat yang ditampilkan.','No devices to display.')}}</p>
  <div v-for="device in devices" :key="device.id" class="push-row"><div><strong>{{device.device_name}}</strong><p class="note">{{device.id===pushStatus.device?.id?tr('Perangkat ini','This device'):tr('Perangkat lain','Other device')}}</p></div><button type="button" class="btn btn-secondary btn-sm" :disabled="busy" @click="removeDevice(device.id)">{{tr('Hapus','Remove')}}</button></div>
  <div class="push-row"><h2>{{tr('Riwayat notifikasi','Notification history')}}</h2><button type="button" class="btn btn-secondary btn-sm" :disabled="historyLoading" @click="loadHistory">{{tr('Perbarui','Refresh')}}</button></div>
  <p class="note">{{tr('Riwayat mencatat notifikasi yang dijadwalkan atau dimasukkan ke antrean, bukan konfirmasi penerimaan perangkat.','History records scheduled or queued notifications, not confirmed device delivery.')}}</p>
  <p v-if="historyError" class="note" role="alert">{{tr('Riwayat belum dapat dimuat.','Notification history could not be loaded.')}}</p>
  <p v-else-if="historyLoading" class="note" role="status">{{tr('Memuat riwayat...','Loading history...')}}</p>
  <p v-else-if="!history.length" class="note">{{tr('Belum ada riwayat notifikasi.','No notification history yet.')}}</p>
  <div v-for="item in history" :key="item.id" class="push-history-item"><strong>{{item.title}}</strong><p class="note">{{item.body}}</p><small class="muted">{{formatHistoryDate(item.created_at)}}</small></div>
</section>
</template>

<style scoped>
.push-error{padding:12px;border:1px solid #dc262633;border-radius:10px;background:#dc26260d;color:var(--text);font-size:.75rem;line-height:1.6;overflow-wrap:anywhere}
.push-history-item{padding:12px 0;border-bottom:1px solid var(--border);overflow-wrap:anywhere}.push-history-item strong{font-size:.85rem}.push-history-item p{margin:5px 0}.push-history-item small{font-size:.7rem}
.push-heading,.push-row{display:flex;align-items:center;gap:12px}.push-heading h2{font-size:1.05rem;margin:0}.push-heading p,.push-row p{margin:4px 0 0}.push-icon{width:46px;height:46px;flex-shrink:0;display:grid;place-items:center;border-radius:13px;background:#0ea5e91c;color:#0284c7}.push-row{justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--border);flex-wrap:wrap}.push-row>div{min-width:0;overflow-wrap:anywhere}.push-time-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.push-time-grid input{min-width:0;width:100%}@media(max-width:480px){.push-time-grid{grid-template-columns:1fr}}
</style>
