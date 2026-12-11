// Generated build manifest; the development copy is never registered.
const manifest = {"build":"27dad5922224-2026-12-11T23:36:38.647Z","assets":["/assets/BackupMenu-BmUqy1E9.js","/assets/DeleteProjectDialog-1N3GSgOk.js","/assets/DrawingWorkspace-DMEBg40J.js","/assets/NotFound-D8umIwji.js","/assets/aria-hidden-DNT8C1Bi.js","/assets/dist-mV9sCgWO.js","/assets/echo-logo-BSx2eH0V.png","/assets/index-CI_pgZ6o.css","/assets/index-Cz-3lZh9.js","/assets/jszip.min-X6rMI5pD.js","/assets/pdf.worker.min-yatZIOMy.mjs","/favicon.svg","/index.html"]};
const prefix = 'ductplanner-shell-v2-';
const cacheName = prefix + manifest?.build;
const urls = new Set(manifest?.assets || []);

self.addEventListener('install', event => {
  if (!manifest) return;
  // An incomplete release must not replace a working offline release.
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...urls].map(url => new Request(url, { cache: 'reload' })));
  })());
});
self.addEventListener('activate', event => {
  if (!manifest) return;
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (!manifest || event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request);
        if (response.ok) return response;
      } catch { /* disconnected */ }
      return (await caches.open(cacheName)).match('/index.html');
    })());
  } else if (urls.has(url.pathname) && url.pathname !== '/index.html') {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(url.pathname)) || fetch(event.request);
    })());
  }
  // version.json, requests outside the app shell and other origins remain network-only.
});
