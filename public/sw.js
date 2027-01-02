const CACHE = 'dazi-v2'
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE)
  const res = await fetch('./', { cache: 'reload' })
  const html = await res.clone().text()
  await cache.put('./', res)
  await cache.addAll([...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map(m => m[1]))
  await self.skipWaiting()
})()))
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key)
  await self.clients.claim()
})()))
// jaringan dulu, cache kalau offline
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).hostname.endsWith('.supabase.co')) return
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    try {
      const res = await fetch(e.request)
      if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone())
      return res
    } catch (error) {
      const hit = await cache.match(e.request, { ignoreVary: true })
      if (hit) return hit
      throw error
    }
  })())
})
