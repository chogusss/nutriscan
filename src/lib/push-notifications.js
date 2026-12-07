import { ref } from 'vue'
import { apiRequest } from '@/lib/api'
import { supabase } from '@/lib/supabase'

export const pushStatus = ref({supported:false,registered:false,loading:false,device:null,error:null})

export function supportsPush(){
  return typeof window!=='undefined' && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

async function registration(){
  if(!supportsPush()) throw new Error('Background notifications are not supported on this device.')
  let timer
  try {
    return await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Service worker is not ready. Reload the application.')),10000)})])
  } finally { clearTimeout(timer) }
}

function decodePublicKey(value){
  const padded=value+'='.repeat((4-value.length%4)%4)
  return Uint8Array.from(atob(padded.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
}

async function currentUser(){
  const {data,error}=await supabase.auth.getUser()
  if(error||!data?.user) throw new Error('Authentication required.')
  return data.user.id
}

export async function refreshPushStatus(){
  const supported=supportsPush()
  pushStatus.value={supported,registered:false,loading:false,device:null,error:null}
  if(!supported||Notification.permission!=='granted') return false
  try {
    const reg=await registration()
    const subscription=await reg.pushManager.getSubscription()
    if(!subscription) return false
    const userId=await currentUser()
    const config=await apiRequest('/api/push-subscription')
    if(!config?.data?.publicKey) throw new Error('Push configuration is unavailable.')
    const publicKey=decodePublicKey(config.data.publicKey)
    const existingKey=subscription.options?.applicationServerKey
    const bytes=existingKey?new Uint8Array(existingKey):null
    if(bytes&&(bytes.length!==publicKey.length||!bytes.every((v,i)=>v===publicKey[i]))){
      pushStatus.value={supported:true,registered:false,loading:false,device:null,error:'Push configuration has changed. Activate background notifications again.'}
      return false
    }
    const response=await apiRequest('/api/push-subscription',{method:'POST',body:{action:'status',endpoint:subscription.endpoint}})
    if(await currentUser()!==userId) return false
    pushStatus.value={supported:true,registered:response.data?.registered===true,loading:false,device:response.data?.device||null,error:null}
    return pushStatus.value.registered
  } catch(err){
    pushStatus.value={supported,registered:false,loading:false,device:null,error:err.message}
    return false
  }
}

export async function enableBackgroundPush(){
  if(!supportsPush()) throw new Error('Background notifications are not supported on this device.')
  if(pushStatus.value.loading) return false
  pushStatus.value={...pushStatus.value,supported:true,loading:true,error:null}
  let subscription=null
  let created=false
  try {
    const permission=await Notification.requestPermission()
    if(permission!=='granted') throw new Error('Notification permission was not granted.')
    const userId=await currentUser()
    const reg=await registration()
    const config=await apiRequest('/api/push-subscription')
    if(!config?.data?.publicKey) throw new Error('Push configuration is unavailable.')
    const publicKey=decodePublicKey(config.data.publicKey)
    subscription=await reg.pushManager.getSubscription()
    if(subscription){
      const existingKey=subscription.options?.applicationServerKey
      const bytes=existingKey?new Uint8Array(existingKey):null
      if(bytes&&(bytes.length!==publicKey.length||!bytes.every((v,i)=>v===publicKey[i]))){
        await subscription.unsubscribe()
        subscription=null
      }
    }
    if(!subscription){
      subscription=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey})
      created=true
    }
    if(await currentUser()!==userId) throw new Error('The authenticated account changed.')
    const platform=navigator.userAgentData?.platform||navigator.platform||'Browser'
    const response=await apiRequest('/api/push-subscription',{method:'POST',body:{action:'subscribe',subscription:subscription.toJSON(),deviceName:String(platform).slice(0,120)}})
    if(await currentUser()!==userId) throw new Error('The authenticated account changed.')
    if(!response?.data?.id||response.data.enabled!==true) throw new Error('The server did not confirm device registration.')
    pushStatus.value={supported:true,registered:true,loading:false,device:response.data,error:null}
    window.dispatchEvent(new Event('nutriscan:reminders-updated'))
    return true
  } catch(err){
    if(created&&subscription) try{await subscription.unsubscribe()}catch{}
    pushStatus.value={supported:true,registered:false,loading:false,device:null,error:err.message}
    throw err
  } finally {pushStatus.value={...pushStatus.value,loading:false}}
}

export async function disableBackgroundPush(){
  if(!supportsPush()) return true
  const reg=await registration()
  const subscription=await reg.pushManager.getSubscription()
  if(subscription){
    let serverError=null
    try {await apiRequest('/api/push-subscription',{method:'POST',body:{action:'unsubscribe',endpoint:subscription.endpoint}})}catch(err){serverError=err}
    const removed=await subscription.unsubscribe()
    if(!removed&&serverError) throw serverError
  }
  pushStatus.value={supported:true,registered:false,loading:false,device:null,error:null}
  window.dispatchEvent(new Event('nutriscan:reminders-updated'))
  return true
}

export async function listPushDevices(){
  const response=await apiRequest('/api/push-subscription',{method:'POST',body:{action:'list'}})
  return response.data||[]
}

export async function removePushDevice(id){
  if(pushStatus.value.device?.id===id) return disableBackgroundPush()
  await apiRequest('/api/push-subscription',{method:'POST',body:{action:'remove-device',id}})
  return true
}
