const cacheName = 'bustan-__VERSION__';
const files = __FILES__;
self.addEventListener('install', (e) => {
  // تُجلب من الشبكة لا من ذاكرة المتصفح، حتى لا تختلط نسختان
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(files.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('bustan-') && k !== cacheName).map((k) => caches.delete(k)))));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const wanted = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(cacheName).then((c) => c.match(wanted, { ignoreSearch: true, ignoreVary: true })).then((r) => r ?? fetch(e.request)));
});
