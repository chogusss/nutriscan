<script setup>
import {nextTick,onMounted,onBeforeUnmount,ref} from 'vue'
import {useI18n} from '@/i18n'
import AppIcon from '@/components/AppIcon.vue'

const emit=defineEmits(['detected','close'])
const {lang}=useI18n()
const tr=(id,en)=>lang.value==='en'?en:id
const video=ref(null),starting=ref(true),active=ref(false),error=ref('')
let stream=null,timer=null,generation=0,deadline=0
const formats=['ean_13','ean_8','upc_a','upc_e','itf']

function stop(){
 generation++
 if(timer!==null){clearTimeout(timer);timer=null}
 if(stream){stream.getTracks().forEach(track=>track.stop());stream=null}
 if(video.value)video.value.srcObject=null
 active.value=false
 starting.value=false
}
function close(){stop();emit('close')}
function fail(message){stop();error.value=message}
async function detect(detector,id){
 if(id!==generation||!active.value)return
 if(Date.now()>deadline){fail(tr('Waktu pemindaian habis. Coba lagi atau masukkan barcode secara manual.','Scanning timed out. Retry or enter the barcode manually.'));return}
 try{
  if(video.value?.readyState>=2){
   const results=await detector.detect(video.value)
   if(id!==generation)return
   const match=results.find(item=>/^\d{8,14}$/.test(String(item.rawValue||'').trim()))
   if(match){const code=String(match.rawValue).trim();stop();emit('detected',code);return}
  }
 }catch{
  if(id===generation)fail(tr('Barcode tidak dapat dipindai. Gunakan input manual.','Barcode detection failed. Use manual entry.'))
  return
 }
 if(id===generation&&active.value)timer=setTimeout(()=>void detect(detector,id),200)
}
async function start(){
 stop();error.value='';starting.value=true
 const id=generation
 if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){fail(tr('Kamera membutuhkan browser yang mendukung akses kamera melalui HTTPS atau localhost.','Camera access requires a supported browser on HTTPS or localhost.'));return}
 if(typeof window.BarcodeDetector!=='function'){fail(tr('Browser ini belum mendukung pemindaian barcode otomatis. Masukkan nomor barcode secara manual.','This browser does not support automatic barcode scanning. Enter the barcode manually.'));return}
 try{
  const supported=await window.BarcodeDetector.getSupportedFormats()
  if(id!==generation)return
  const enabled=formats.filter(format=>supported.includes(format))
  if(!enabled.length){fail(tr('Format barcode produk tidak didukung perangkat ini.','Product barcode formats are not supported by this device.'));return}
  const detector=new window.BarcodeDetector({formats:enabled})
  const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false})
  if(id!==generation){camera.getTracks().forEach(track=>track.stop());return}
  stream=camera;active.value=true;starting.value=false
  await nextTick()
  if(id!==generation)return
  if(!video.value)throw new Error('Camera preview unavailable')
  video.value.srcObject=stream
  await video.value.play()
  if(id!==generation)return
  deadline=Date.now()+90000
  void detect(detector,id)
 }catch(err){
  if(id!==generation)return
  const denied=err.name==='NotAllowedError'||err.name==='SecurityError'
  fail(denied?tr('Izin kamera tidak diberikan. Periksa pengaturan browser atau gunakan input manual.','Camera permission was not granted. Check browser settings or use manual entry.'):tr('Kamera tidak dapat dibuka. Pastikan kamera tersedia dan tidak digunakan aplikasi lain.','Camera could not be opened. Make sure it is available and not used by another app.'))
 }
}
function visibilityChanged(){if(document.hidden&&(active.value||starting.value))fail(tr('Pemindaian dihentikan karena aplikasi tidak aktif.','Scanning stopped because the application is inactive.'))}
onMounted(()=>{document.addEventListener('visibilitychange',visibilityChanged);void start()})
onBeforeUnmount(()=>{document.removeEventListener('visibilitychange',visibilityChanged);stop()})
</script>

<template>
<section class="barcode-scanner" aria-labelledby="barcode-scanner-title">
 <div class="scanner-heading"><div><h3 id="barcode-scanner-title">{{tr('Pindai barcode produk','Scan product barcode')}}</h3><p>{{tr('Arahkan kamera ke barcode pada kemasan.','Point your camera at the barcode on the package.')}}</p></div><button type="button" class="icon-bubble" :aria-label="tr('Tutup kamera','Close camera')" @click="close"><AppIcon name="x" :size="20"/></button></div>
 <div v-if="active" class="scanner-preview"><video ref="video" autoplay playsinline muted/><div class="scanner-overlay"><div class="scanner-target"><i/></div><span>{{tr('Posisikan barcode di dalam bingkai','Position the barcode inside the frame')}}</span></div></div>
 <div v-if="starting" class="scanner-message" role="status"><AppIcon name="camera" :size="35"/><strong>{{tr('Menyiapkan kamera','Preparing camera')}}</strong><p>{{tr('Izinkan akses kamera jika diminta browser.','Allow camera access if requested by your browser.')}}</p></div>
 <div v-if="error" class="scanner-message" role="alert"><AppIcon name="info" :size="32"/><p>{{error}}</p></div>
 <div class="scanner-actions"><button v-if="error" type="button" class="btn btn-primary" @click="start"><AppIcon name="refresh" :size="16"/>{{tr('Coba lagi','Retry')}}</button><button type="button" class="btn btn-secondary" @click="close">{{tr('Gunakan input manual','Use manual entry')}}</button></div>
 <p class="note">{{tr('Bingkai kamera diproses pada perangkat. Nomor barcode digunakan untuk pencarian produk setelah pemindaian.','Camera frames are processed on your device. The barcode number is used for product lookup after scanning.')}}</p>
</section>
</template>

<style scoped>
.barcode-scanner{padding:18px;background:var(--surface);border:1px solid var(--border);border-radius:16px;display:flex;flex-direction:column;gap:15px}.scanner-heading{display:flex;justify-content:space-between;gap:14px;align-items:flex-start}.scanner-heading h3{font-size:1rem;margin:0 0 6px}.scanner-heading p{font-size:.78rem;color:var(--muted);line-height:1.5;margin:0}.scanner-preview{position:relative;overflow:hidden;border-radius:14px;aspect-ratio:16/10;background:#07130e}.scanner-preview video{width:100%;height:100%;display:block;object-fit:contain}.scanner-overlay{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:15px;pointer-events:none}.scanner-target{width:76%;height:34%;border:2px solid #6ee7b7;border-radius:12px;box-shadow:0 0 0 1000px #0005;position:relative}.scanner-target i{position:absolute;left:8px;right:8px;top:50%;height:2px;background:#6ee7b7;box-shadow:0 0 9px #34d399;animation:scan 2s ease-in-out infinite}.scanner-overlay span{color:white;background:#0009;border-radius:8px;padding:8px 12px;font-size:.7rem;text-align:center;max-width:90%}.scanner-message{min-height:145px;background:var(--surface-2);padding:20px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:12px;color:var(--muted);font-size:.82rem}.scanner-message svg{color:var(--navy)}.scanner-message p{margin:0;line-height:1.65}.scanner-actions{display:flex;gap:10px;flex-wrap:wrap}.barcode-scanner>.note{margin:0;line-height:1.6}@keyframes scan{0%,100%{transform:translateY(-20px)}50%{transform:translateY(20px)}}@media(max-width:600px){.scanner-actions>*{flex:1;justify-content:center}.barcode-scanner{padding:12px}}@media(prefers-reduced-motion:reduce){.scanner-target i{animation:none}}
</style>
