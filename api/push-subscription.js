import { requireUser, createServiceClient } from './_lib/auth.js'
import { pushConfig, validateSubscription, validEndpoint } from './_lib/push.js'

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store')
  const respond = (status,message,data=null) => res.status(status).json({success:status<400,message,data})
  if (!['GET','POST'].includes(req.method)) return respond(405,'Method not allowed.')
  try {
    const auth = await requireUser(req)
    if (!auth) return respond(401,'Authentication required.')
    const db = createServiceClient()
    if (!db) return respond(503,'Push service is unavailable.')
    const userId = auth.user.id
    if (req.method==='GET') {
      const {publicKey} = pushConfig()
      return respond(200,'Push service configured.',{publicKey})
    }
    const body = typeof req.body==='string' ? JSON.parse(req.body) : req.body
    if (!body || typeof body!=='object' || Array.isArray(body)) return respond(400,'Invalid request.')
    const action = body.action
    if (action==='subscribe') {
      pushConfig()
      let subscription
      try { subscription=validateSubscription(body.subscription) } catch { return respond(400,'Invalid or unsupported push subscription.') }
      const {data:existing,error:lookupError} = await db.from('push_subscriptions').select('id,user_id').eq('endpoint',subscription.endpoint).maybeSingle()
      if (lookupError) throw lookupError
      if (existing && existing.user_id!==userId) return respond(409,'This browser is registered to another account. Reset its push subscription before continuing.')
      const payload={...subscription,user_id:userId,device_name:String(body.deviceName||'Browser').trim().slice(0,120)||'Browser',enabled:true,last_seen_at:new Date().toISOString()}
      if (!existing) {
        const {count,error}=await db.from('push_subscriptions').select('id',{count:'exact',head:true}).eq('user_id',userId).eq('enabled',true)
        if (error) throw error
        if (count>=10) return respond(409,'Device limit reached. Remove an existing device first.')
      }
      const query=existing?db.from('push_subscriptions').update(payload).eq('id',existing.id).eq('user_id',userId):db.from('push_subscriptions').insert(payload)
      const {data,error}=await query.select('id,device_name,enabled,last_seen_at').single()
      if (error?.code==='23505') return respond(409,'Subscription already exists. Please retry.')
      if (error) throw error
      return respond(200,'Device registered.',data)
    }
    if (action==='test') {
      pushConfig()
      if (typeof body.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id)) return respond(400,'Invalid device ID.')
      const {data,error}=await db.rpc('enqueue_test_notification',{p_user_id:userId,p_subscription_id:body.id})
      if(error?.code==='42501') return respond(403,'Device is not registered or notifications are disabled.')
      if(error?.code==='P0001') return respond(429,'Only one test notification per minute is allowed.')
      if(error) throw error
      return respond(202,'Test notification queued.',{notificationId:data,status:'pending'})
    }
    if (action==='list') {
      const {data,error}=await db.from('push_subscriptions').select('id,device_name,enabled,created_at,last_seen_at').eq('user_id',userId).eq('enabled',true).order('created_at',{ascending:false}).limit(50)
      if (error) throw error
      return respond(200,'Registered devices.',data||[])
    }
    if (action==='remove-device') {
      if (typeof body.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id)) return respond(400,'Invalid device ID.')
      const {error}=await db.from('push_subscriptions').delete().eq('id',body.id).eq('user_id',userId)
      if (error) throw error
      return respond(200,'Device removed.')
    }
    if (action==='status'||action==='unsubscribe') {
      if (!validEndpoint(body.endpoint)) return respond(400,'Invalid push endpoint.')
      if (action==='unsubscribe') {
        const {error}=await db.from('push_subscriptions').delete().eq('endpoint',body.endpoint).eq('user_id',userId)
        if (error) throw error
        return respond(200,'Device unsubscribed.')
      }
      const {data,error}=await db.from('push_subscriptions').select('id,enabled,device_name').eq('endpoint',body.endpoint).eq('user_id',userId).maybeSingle()
      if (error) throw error
      return respond(200,'Device status.',{registered:!!data?.enabled,device:data||null})
    }
    return respond(400,'Unsupported action.')
  } catch (err) {
    console.error('Push subscription operation failed.',err?.code||err?.name||'unknown')
    return respond(503,'Unable to complete the push subscription request.')
  }
}
