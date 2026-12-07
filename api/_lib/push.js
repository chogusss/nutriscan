import * as webpush from 'web-push'
import { createHash, createECDH, ECDH, timingSafeEqual } from 'node:crypto'

export const PUSH_ROUTES = new Set(['/app','/app/water','/app/diary','/app/meal-planner','/app/report','/app/body-progress','/app/goals','/app/settings'])

export function validEndpoint(value) {
  if (typeof value !== 'string' || value.length > 2048) return false
  try {
    const u = new URL(value)
    const host = u.hostname.toLowerCase()
    const trusted = host === 'fcm.googleapis.com' || host === 'android.googleapis.com' || host === 'updates.push.services.mozilla.com' || host === 'push.services.mozilla.com' || host.endsWith('.push.services.mozilla.com') || host === 'web.push.apple.com' || host.endsWith('.push.apple.com') || host.endsWith('.notify.windows.com')
    return trusted && u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash && u.pathname.length > 1
  } catch { return false }
}

function decodeKey(value, length) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value) || value.length > 256) throw new Error('Invalid subscription key.')
  const bytes = Buffer.from(value,'base64url')
  if (bytes.length !== length || bytes.toString('base64url') !== value) throw new Error('Invalid subscription key.')
  return bytes
}

export function validateSubscription(input) {
  if (!input || !validEndpoint(input.endpoint)) throw new Error('Unsupported push endpoint.')
  const point = decodeKey(input.keys?.p256dh,65)
  if (point[0] !== 4) throw new Error('Invalid public key.')
  ECDH.convertKey(point,'prime256v1',undefined,undefined,'uncompressed')
  decodeKey(input.keys?.auth,16)
  return {endpoint:input.endpoint,p256dh:input.keys.p256dh,auth_secret:input.keys.auth}
}

export function pushConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim()
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim()
  const subject = (process.env.VAPID_SUBJECT || '').trim()
  if (!publicKey || !privateKey || !subject) throw new Error('Push notification service is not configured.')
  const publicBytes = decodeKey(publicKey,65)
  const privateBytes = decodeKey(privateKey,32)
  const keyPair = createECDH('prime256v1')
  keyPair.setPrivateKey(privateBytes)
  const derivedPublicKey = keyPair.getPublicKey(undefined,'uncompressed')
  if (!timingSafeEqual(publicBytes,derivedPublicKey)) throw new Error('VAPID key pair mismatch.')
  if (!/^mailto:[^\s@]+@[^\s@]+$/.test(subject) && !/^https:\/\/[^\s]+$/.test(subject)) throw new Error('Invalid VAPID contact.')
  return {publicKey,privateKey,subject}
}

export function verifyCronSecret(req) {
  const expected = process.env.PUSH_CRON_SECRET || ''
  const supplied = String(req.headers.authorization || '')
  if (expected.length < 32) return false
  const a = Buffer.from('Bearer '+expected)
  const b = Buffer.from(supplied)
  return a.length === b.length && timingSafeEqual(a,b)
}

export async function sendPush(delivery) {
  const subscription = validateSubscription({endpoint:delivery.endpoint,keys:{p256dh:delivery.p256dh,auth:delivery.auth_secret}})
  const vapidDetails = pushConfig()
  const ttl = Math.floor((new Date(delivery.expires_at).getTime()-Date.now())/1000)
  if (!Number.isFinite(ttl) || ttl <= 0) return {status:'expired',code:'expired'}
  const route = PUSH_ROUTES.has(delivery.route) ? delivery.route : '/app'
  const eventId = String(delivery.notification_id || '').slice(0,100)
  const topic = createHash('sha256').update(eventId).digest('base64url').slice(0,32)
  const payload = JSON.stringify({id:eventId,kind:String(delivery.kind || 'notification'),title:String(delivery.title || 'NutriScan AI').slice(0,100),body:String(delivery.body || '').slice(0,300),route,tag:'nutriscan-'+topic})
  try {
    await webpush.sendNotification({endpoint:subscription.endpoint,keys:{p256dh:subscription.p256dh,auth:subscription.auth_secret}},payload,{vapidDetails,TTL:Math.min(ttl,1800),urgency:'normal',topic,timeout:5000})
    return {status:'sent',code:null}
  } catch (err) {
    const code = Number(err.statusCode) || 0
    if (code === 404 || code === 410) return {status:'expired',code:String(code),removeSubscription:true}
    if (code === 429 || code >= 500 || code === 0) return {status:'retry',code:String(code || 'network_error')}
    return {status:'failed',code:String(code)}
  }
}
