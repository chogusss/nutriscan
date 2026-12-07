// NutriScan AI — Service Worker (Vue SPA / Vercel build)
// Strategy:
//  - App shell (navigation requests): network-first, fall back to the cached
//    index.html so the SPA still boots offline.
//  - Hashed static assets (/assets/*): cache-first (immutable filenames).
//  - API requests: always network (never cached).

const CACHE_NAME = 'nutriscan-ai-v3'
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch(() => {})
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('nutriscan-ai-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // Never cache API calls.
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(req))
    return
  }

  // SPA navigations: network-first with an offline fallback to the app shell.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('/index.html').then((c) => c || caches.match('/')))
    )
    return
  }

  // Immutable build assets: cache-first.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            const clone = res.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone))
            return res
          })
      )
    )
    return
  }

  // Other requests: use cached resources or the network with a controlled offline response.
  event.respondWith((async () => {
    try {
      const cached = await caches.match(req)
      return cached || await fetch(req)
    } catch {
      return new Response('Network unavailable', {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
      })
    }
  })())
})

// Receive server-generated Web Push notifications in the background.
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let payload = {}
    try { payload = event.data?.json() || {} } catch { /* Use safe fallback. */ }
    if (!payload || typeof payload !== 'object') payload = {}
    const allowedRoutes = ['/app','/app/water','/app/meal-planner','/app/diary','/app/report','/app/body-progress','/app/goals','/app/settings']
    const route = allowedRoutes.includes(payload.route) ? payload.route : '/app'
    const title = String(payload.title || 'NutriScan AI').slice(0,100)
    const body = String(payload.body || 'You have a new reminder.').slice(0,300)
    const tag = typeof payload.tag === 'string' && /^nutriscan-[A-Za-z0-9_-]{1,80}$/.test(payload.tag) ? payload.tag : 'nutriscan-general'
    await self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag,
      renotify: false,
      data: {route,id:String(payload.id || '').slice(0,100),kind:String(payload.kind || '').slice(0,30)}
    })
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const allowedRoutes = ['/app','/app/water','/app/meal-planner','/app/diary','/app/report','/app/body-progress','/app/goals','/app/settings']
  const requestedRoute = event.notification.data?.route
  const route = allowedRoutes.includes(requestedRoute) ? requestedRoute : '/app/water'
  const destination = new URL(route, self.location.origin).href

  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const sameOrigin = clients.filter(client => new URL(client.url).origin === self.location.origin)
    const exact = sameOrigin.find(client => new URL(client.url).pathname === route)
    if (exact) return exact.focus()
    const existing = sameOrigin.find(client => new URL(client.url).pathname.startsWith('/app/'))
    if (existing && typeof existing.navigate === 'function') {
      try {
        const navigated = await existing.navigate(destination)
        if (navigated) return navigated.focus()
      } catch { /* Open a new application window if navigation fails. */ }
    }
    return self.clients.openWindow(destination)
  })())
})
