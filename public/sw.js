// Network first, cached copy when offline.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(clients.claim()))
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  e.respondWith(caches.open('v1').then(c => fetch(e.request)
    .then(r => { if (r.ok) c.put(e.request, r.clone()); return r })
    .catch(() => c.match(e.request).then(r => r || c.match('/')))))
})
