// Manuul Gear — энгийн service worker.
// Сайтыг утсанд "апп" болгон суулгах боломж олгоно. Бусад бүх хүсэлт шууд
// интернэтээс явна (хуучин хувилбар кэшлэгдэж гацахгүй). Зөвхөн интернэтгүй
// үед хуудас нээх гэвэл "Холболт алга" гэсэн хуудас харуулна.
const CACHE = 'manuul-offline-v1'
const OFFLINE_ASSETS = ['/offline.html', '/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(OFFLINE_ASSETS)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline.html')))
    return
  }

  const url = new URL(request.url)
  if (url.origin === self.location.origin && OFFLINE_ASSETS.includes(url.pathname)) {
    event.respondWith(fetch(request).catch(() => caches.match(request)))
  }
})
