const CACHE = 's3d-v3';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'storage.googleapis.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.protocol === 'blob:' || u.protocol === 'chrome-extension:') return;
  const own = u.origin === location.origin;
  const cdn = CDN_HOSTS.includes(u.hostname);
  if (!own && !cdn) return;

  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request);
    if (hit) {
      // 자체 파일은 백그라운드에서 최신화 (stale-while-revalidate)
      if (own) fetch(e.request).then(r => { if (r.ok) c.put(e.request, r); }).catch(() => {});
      return hit;
    }
    const r = await fetch(e.request);
    if (r.ok && (r.type === 'basic' || r.type === 'cors')) c.put(e.request, r.clone());
    return r;
  }));
});
