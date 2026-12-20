const CACHE = 'grove-v9'
const SHELL = ['./', 'index.html', 'css/app.css', 'js/main.js', 'js/store.js', 'js/content.js', 'js/sound.js', 'js/world.js', 'js/sync.js', 'js/about.js', 'icon.svg', 'manifest.webmanifest']

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))

// network first so edits show up, cache fallback so it works offline (incl. three.js from the CDN)
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).pathname.startsWith('/api/')) return
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)) }
    return res
  }).catch(() => caches.match(e.request)))
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs[0] ? cs[0].focus() : self.clients.openWindow('./')))
})
