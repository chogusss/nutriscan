import { requireAdmin, createServiceClient } from './_lib/auth.js'
import { PUSH_ROUTES, pushConfig } from './_lib/push.js'

export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store')
  const reply=(status,message,data=null)=>res.status(status).json({success:status<400,message,data})
  if(!['GET','POST'].includes(req.method))return reply(405,'Method not allowed.')
  try{
    const auth=await requireAdmin(req)
    if(!auth)return reply(403,'Administrator access required.')
    const db=createServiceClient()
    if(!db)return reply(503,'Notification service unavailable.')
    if(req.method==='GET'){
      const {data,error}=await db.from('notification_campaigns').select('id,title,body,route,status,scheduled_at,created_at').order('created_at',{ascending:false}).limit(50)
      if(error)throw error
      return reply(200,'Notification campaigns.',data||[])
    }
    let body
    try{body=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return reply(400,'Invalid JSON.')}
    if(!body||typeof body!=='object'||Array.isArray(body))return reply(400,'Invalid request.')
    if(body.action==='create'){
      pushConfig()
      if(typeof body.title!=='string'||typeof body.body!=='string')return reply(400,'Title and message are required.')
      const title=body.title.trim(),message=body.body.trim()
      if(!title||title.length>100||!message||message.length>300)return reply(400,'Title must contain 1-100 characters and message 1-300 characters.')
      const route=body.route||'/app'
      if(!PUSH_ROUTES.has(route))return reply(400,'Invalid destination.')
      const now=Date.now()
      const scheduled=body.scheduledAt?new Date(body.scheduledAt):new Date(now)
      if(!Number.isFinite(scheduled.getTime())||scheduled.getTime()<now-60000||scheduled.getTime()>now+30*86400000)return reply(400,'Invalid schedule. Select a time within the next 30 days.')
      const {count,error:countError}=await db.from('notification_campaigns').select('id',{count:'exact',head:true}).gte('created_at',new Date(now-86400000).toISOString())
      if(countError)throw countError
      if(count>=10)return reply(429,'Daily campaign limit reached.')
      const {data,error}=await db.from('notification_campaigns').insert({created_by:auth.user.id,title,body:message,route,status:'queued',scheduled_at:new Date(Math.max(now,scheduled.getTime())).toISOString()}).select('id,title,status,scheduled_at').single()
      if(error)throw error
      return reply(202,'Announcement queued.',data)
    }
    if(body.action==='cancel'){
      if(typeof body.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id))return reply(400,'Invalid campaign ID.')
      const {data,error}=await db.from('notification_campaigns').update({status:'cancelled'}).eq('id',body.id).in('status',['draft','queued','processing']).select('id,status').maybeSingle()
      if(error)throw error
      if(!data)return reply(409,'Campaign cannot be cancelled.')
      return reply(200,'Campaign cancelled. Previously delivered messages cannot be recalled.',data)
    }
    return reply(400,'Unsupported action.')
  }catch(err){
    console.error('Admin push operation failed.',err?.code||err?.name||'unknown')
    return reply(503,'Unable to process notification campaign.')
  }
}
