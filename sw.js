// Generated build manifest; the development copy is never registered.
const manifest = {"build":"ff3686652801-2026-12-18T23:57:07.860Z","assets":["/assets/BackupMenu-CUyKi10d.js","/assets/CompanyDialog-BAYwYv27.js","/assets/DeleteProjectDialog-BJkytnO1.js","/assets/DrawingWorkspace-C0exwFnI.js","/assets/NotFound-BXvQH_Ue.js","/assets/aria-hidden-BQjuagSq.js","/assets/dialog-Bi6_pNlc.js","/assets/dist-BwgjRB6L.js","/assets/index-BSjLSlN2.css","/assets/index-BU8ZTVrC.js","/assets/jszip.min-pUN_M6iD.js","/assets/pdf.worker.min-yatZIOMy.mjs","/favicon.svg","/index.html"]};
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
