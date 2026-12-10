/* C152 trainer — offline support.
   App page: network first (so updates arrive), cached copy when offline.
   Voice-engine library and fonts: cache first.
   The speech model itself is stored by the voice engine in IndexedDB after the first download. */
const V = 'c152-v1';
const LIB = 'https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js';
const CORE = ['./', './index.html', LIB];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const cacheFirst = async req => {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) { const c = await caches.open(V); c.put(req, res.clone()); }
  return res;
};
const networkFirst = async req => {
  try {
    const res = await fetch(req);
    if (res && res.ok) { const c = await caches.open(V); c.put(req, res.clone()); }
    return res;
  } catch (err) {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const idx = await caches.match('./index.html');
    if (idx) return idx;
    throw err;
  }
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) {
    if (req.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname.endsWith('/')) { e.respondWith(networkFirst(req)); return; }
    e.respondWith(cacheFirst(req)); return;
  }
  if (req.url === LIB || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') { e.respondWith(cacheFirst(req)); return; }
  // everything else (including the speech model download) goes to the network as usual
});
