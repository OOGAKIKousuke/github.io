const V = 'oto-3', OWN = ['./', 'manifest.webmanifest', 'icon2-192.png', 'icon2-512.png', 'mp4-muxer.js'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(OWN))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('oto-') && k !== V) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  // Recorder's share sheet posts audio here
  if (r.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/share')) {
    e.respondWith((async () => {
      const c = await caches.open('inbox');
      let i = 0;
      for (const f of (await r.formData()).getAll('audio')) await c.put('./in-' + Date.now() + '-' + i++, new Response(f, { headers: { 'content-type': f.type || 'audio/mp4', 'x-name': encodeURIComponent(f.name), 'x-at': String(f.lastModified || Date.now()) } }));
      return Response.redirect('./?shared=1', 303);
    })());
    return;
  }
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (r.method !== 'GET' || (u.origin !== location.origin && !font)) return;
  // own files: network first so updates arrive; offline: cache
  e.respondWith((async () => {
    const c = await caches.open(V), key = r.mode === 'navigate' ? './' : r;
    if (font) { const hit = await c.match(key); if (hit) return hit; }
    try { const q = await fetch(r); if (q.ok || q.type === 'opaque') c.put(key, q.clone()); return q; }
    catch (x) { return (await c.match(key)) || Response.error(); }
  })());
});
