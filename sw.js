const SHELL_CACHE = 'tamrini-shell-v3'
const DATA_CACHE = 'tamrini-3d-v1'

const SHELL_FILES = [
  './',
  './index.html',
  './i18n-ar.js',
  './app-plus.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-64.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== DATA_CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})

function is3DAsset(url) {
  return (
    url.pathname.includes('/data/') ||
    url.hostname === 'cihataykas.github.io' ||
    /\.(bin|jpg|jpeg)$/i.test(url.pathname)
  )
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Cache 3D assets (clips, rigs, equipment, skins) after first view for offline gym use
  if (is3DAsset(url)) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        if (cached) return cached
        const response = await fetch(request)
        if (response.ok && (response.type === 'basic' || response.type === 'cors')) {
          cache.put(request, response.clone())
        }
        return response
      }),
    )
    return
  }

  // Only handle same-origin shell requests
  if (url.origin !== self.location.origin) return

  // Network-first for HTML navigations
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(SHELL_CACHE).then((c) => c.put(request, copy))
          }
          return res
        })
        .catch(() => caches.match('./index.html')),
    )
    return
  }

  // Stale-while-revalidate for JS/CSS/icons/catalog
  event.respondWith(
    caches.open(SHELL_CACHE).then(async (cache) => {
      const cached = await cache.match(request)
      const fetched = fetch(request)
        .then((res) => {
          if (res.ok) cache.put(request, res.clone())
          return res
        })
        .catch(() => cached)
      return cached || fetched
    }),
  )
})
