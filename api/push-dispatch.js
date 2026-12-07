import { createServiceClient } from './_lib/auth.js'
import { pushConfig, verifyCronSecret, sendPush } from './_lib/push.js'

async function finish(db,row,patch) {
  const {error}=await db.from('notification_deliveries').update({...patch,lease_until:null}).eq('notification_id',row.notification_id).eq('subscription_id',row.subscription_id).eq('status','processing').eq('lease_until',row.lease_until)
  if(error) throw error
}

async function deliver(db,row) {
  try {
    const [device,settings]=await Promise.all([
      db.from('push_subscriptions').select('id,enabled,endpoint,p256dh,auth_secret').eq('id',row.subscription_id).eq('user_id',row.user_id).maybeSingle(),
      db.from('user_settings').select('notifications_enabled,timezone').eq('user_id',row.user_id).maybeSingle()
    ])
    if(device.error||settings.error) throw new Error('preflight_failed')
    if(!device.data?.enabled||device.data.endpoint!==row.endpoint||device.data.p256dh!==row.p256dh||device.data.auth_secret!==row.auth_secret||!settings.data?.notifications_enabled){
      await finish(db,row,{status:'cancelled',error_code:'disabled_or_changed'})
      return 'cancelled'
    }
    const {data:preferences,error:preferencesError}=await db.from('push_preferences').select('quiet_hours_enabled,quiet_start,quiet_end,broadcast_enabled').eq('user_id',row.user_id).maybeSingle()
    if(preferencesError) throw preferencesError
    if(row.kind==='broadcast'){
      const {data:history,error:historyError}=await db.from('notification_history').select('campaign_id').eq('id',row.notification_id).eq('user_id',row.user_id).maybeSingle()
      if(historyError) throw historyError
      const {data:campaign,error:campaignError}=history?.campaign_id?await db.from('notification_campaigns').select('status').eq('id',history.campaign_id).maybeSingle():{data:null,error:null}
      if(campaignError) throw campaignError
      if(!preferences?.broadcast_enabled||!['queued','processing'].includes(campaign?.status)){
        await finish(db,row,{status:'cancelled',error_code:'consent_revoked_or_campaign_cancelled'})
        return 'cancelled'
      }
    }
    if(row.kind!=='test'&&preferences?.quiet_hours_enabled){
      const parts=new Intl.DateTimeFormat('en-GB',{timeZone:settings.data.timezone||'Asia/Jakarta',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date())
      const localTime=parts.find(p=>p.type==='hour').value+':'+parts.find(p=>p.type==='minute').value
      const start=String(preferences.quiet_start).slice(0,5),end=String(preferences.quiet_end).slice(0,5)
      const quiet=start<end?localTime>=start&&localTime<end:localTime>=start||localTime<end
      if(quiet){
        await finish(db,row,{status:'pending',attempts:Math.max(0,row.attempts-1),next_attempt_at:new Date(Date.now()+60000).toISOString(),error_code:null})
        return 'pending'
      }
    }
    let result
    try { result=await sendPush(row) } catch { result={status:'failed',code:'invalid_subscription'} }
    if(result.status==='sent'){
      await finish(db,row,{status:'sent',sent_at:new Date().toISOString(),error_code:null})
      return 'sent'
    }
    if(result.removeSubscription){
      const {error}=await db.from('push_subscriptions').delete().eq('id',row.subscription_id).eq('user_id',row.user_id).eq('endpoint',row.endpoint).eq('p256dh',row.p256dh).eq('auth_secret',row.auth_secret)
      if(error) throw error
      return 'expired'
    }
    const retry=result.status==='retry'&&row.attempts<3
    const next=new Date(Date.now()+Math.min(120,30*Math.pow(2,row.attempts-1))*1000)
    const status=retry&&next.getTime()<new Date(row.expires_at).getTime()?'pending':result.status==='expired'?'expired':'failed'
    await finish(db,row,{status,next_attempt_at:next.toISOString(),error_code:result.code||'delivery_failed'})
    return status
  } catch {
    console.error('Push delivery could not be finalized.')
    return 'error'
  }
}

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store')
  if(req.method!=='POST') return res.status(405).json({success:false,message:'Method not allowed.'})
  if(!verifyCronSecret(req)) return res.status(401).json({success:false,message:'Unauthorized.'})
  try {
    pushConfig()
    const db=createServiceClient()
    if(!db) return res.status(503).json({success:false,message:'Push service unavailable.'})
    const queued=await db.rpc('enqueue_due_notifications')
    if(queued.error) throw queued.error
    const campaigns=await db.rpc('enqueue_due_campaigns')
    if(campaigns.error) throw campaigns.error
    const claimed=await db.rpc('claim_push_deliveries',{p_limit:20})
    if(claimed.error) throw claimed.error
    const rows=claimed.data||[]
    const counts={sent:0,pending:0,failed:0,expired:0,cancelled:0,error:0}
    for(let offset=0;offset<rows.length;offset+=5){
      const results=await Promise.all(rows.slice(offset,offset+5).map(row=>deliver(db,row)))
      for(const result of results) counts[result]=(counts[result]||0)+1
    }
    return res.status(200).json({success:true,data:{queued:queued.data||0,broadcastQueued:campaigns.data||0,claimed:rows.length,...counts}})
  } catch(err) {
    console.error('Push dispatcher failed.',err?.code||err?.name||'unknown')
    return res.status(503).json({success:false,message:'Push dispatcher unavailable.'})
  }
}
