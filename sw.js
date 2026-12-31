// Generated build manifest; the development copy is never registered.
const manifest = {"build":"bc83379f08a2-2026-12-31T12:30:47.663Z","assets":["/assets/BackupMenu-DKXaNgVD.js","/assets/CompanyDialog-CJdAieuU.js","/assets/DeleteProjectDialog-oI7-zSJe.js","/assets/DrawingWorkspace-BeTWRRIR.js","/assets/NotFound-B5lqhfbJ.js","/assets/aria-hidden-CvnFwLP0.js","/assets/dialog-ap8sOpd5.js","/assets/dist-PCDJ-qhY.js","/assets/index-CErZAxxu.js","/assets/index-Cu1OUq__.css","/assets/jszip.min-gxJea01x.js","/assets/pdf.worker.min-yatZIOMy.mjs","/favicon.svg","/index.html"]};
const prefix = 'ductplanner-shell-v2-';
const cacheName = prefix + manifest?.build;
const urls = new Set(manifest?.assets || []);

self.addEventListener('install', event => {
  if (!manifest) return;
  // An incomplete release must not replace a working offline release.
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...urls].map(url => new Request(url, { cache: 'reload' })));
    // Cloudflare answers /index.html by redirecting to /. Browsers refuse to open a page from a redirected
    // copy, so keep a plain one, or the app won't start without signal.
    const shell = await cache.match('/index.html');
    if (shell.redirected) await cache.put('/index.html', new Response(await shell.blob(), { headers: shell.headers }));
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
        return await fetch(event.request);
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
