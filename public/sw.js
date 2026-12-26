self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  const fresh =
    request.mode === 'navigate' ||
    request.destination === 'script' ||
    request.destination === 'worker' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/sw.js')
  if (!fresh) return
  event.respondWith(fetch(request, { cache: 'no-store' }).catch(() => fetch(request)))
})

self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = { title: 'Dido Shop', body: event.data ? event.data.text() : '' }
  }
  const title = payload.title || 'Dido Shop'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: payload.body || '',
      icon: './logo.webp',
      badge: './logo.webp',
      data: { url: payload.url || './#/admin' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = event.notification.data?.url || './#/admin'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if ('focus' in client) {
          client.navigate(target)
          return client.focus()
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target)
      return undefined
    }),
  )
})
