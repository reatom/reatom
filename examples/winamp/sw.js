// Vite supplies assets and version from the production build.
const scope = self.registration.scope
const prefix = `winamp:${scope}:`
const cacheName = prefix + version
const requests = assets.map(
  ([file, integrity]) =>
    new Request(file === 'index.html' ? scope : new URL(file, scope), {
      cache: 'reload',
      integrity,
    }),
)
const urls = new Set(requests.map((request) => request.url))

async function ensureCache() {
  const cache = await caches.open(cacheName)
  const cached = new Set((await cache.keys()).map((key) => key.url))
  const missing = requests.filter((request) => !cached.has(request.url))
  if (missing.length) await cache.addAll(missing)
}

self.addEventListener('install', (event) => {
  event.waitUntil(ensureCache())
})

self.addEventListener('message', (event) => {
  if (event.data !== 'check-cache') return
  const [port] = event.ports
  event.waitUntil(
    ensureCache().then(
      () => port.postMessage(true),
      () => port.postMessage(false),
    ),
  )
})

// Let updates wait until the last player closes, including during playback.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(async (names) => {
      for (const name of names) {
        if (name.startsWith(prefix) && name !== cacheName)
          await caches.delete(name)
      }
      await self.clients.claim()
    }),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  url.hash = ''
  if (request.mode === 'navigate') {
    url.search = ''
    if (url.href === scope + 'index.html') url.href = scope
  }
  if (!urls.has(url.href)) return

  event.respondWith(
    caches.match(url.href, { cacheName }).then((hit) => hit ?? fetch(request)),
  )
})
