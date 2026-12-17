const base = self.registration.scope,
  cacheName = 'waystone-channel-3-' + base
const shell = new URL('index.html', base).href
const saved = new URL('last-good', base).href
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      await cache.add(shell)
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
async function latest() {
  const cache = await caches.open(cacheName)
  try {
    const fetchLocal = async (name) => {
      const r = await fetch(new URL(name, base), {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      })
      if (!r.ok) throw Error('Unavailable')
      return r
    }
    const release = await (await fetchLocal('release.json')).json()
    if (!/^[a-f0-9]{64}$/.test(release.id) || release.bytes > 5e6)
      throw Error('Invalid release')
    const previous = await cache.match(saved)
    if (previous?.headers.get('X-Version') === release.id) return previous
    const content = await (await fetchLocal(release.id + '.html')).arrayBuffer()
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest('SHA-256', content)),
      (b) => b.toString(16).padStart(2, '0'),
    ).join('')
    if (digest !== release.id || content.byteLength !== release.bytes)
      throw Error('Incomplete download')
    const response = new Response(content, {
      headers: {
        'Content-Type': 'text/html;charset=utf-8',
        'X-Version': digest,
      },
    })
    await cache.put(saved, response.clone())
    return response
  } catch {
    return (await cache.match(saved)) || new Response('', { status: 503 })
  }
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  const url = e.request.url
  if (url === new URL('play', base).href) e.respondWith(latest())
  if (url === base || url === shell)
    e.respondWith(caches.open(cacheName).then((c) => c.match(shell)))
})
