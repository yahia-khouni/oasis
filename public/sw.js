// Oasis service worker: offline support (Getlink "Traversée", the explorer's no-network zones).
// - Pages are cached as they are visited (no silent precache: EROOM honesty).
// - "Préparer la sortie" (message 'prepare') downloads the rest of the app on request.
// - HTML: network first (3 s), then cache. Hashed assets: cache first. Other origins: untouched.
const CACHE = 'oasis-v1';
const scope = self.registration.scope;
const INDEX = new URL('./index.html', scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(INDEX)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !req.url.startsWith(scope)) return;
  if (req.mode === 'navigate') e.respondWith(networkFirst(req));
  else if (url.pathname.endsWith('/precache.json')) return;
  else e.respondWith(cacheFirst(req));
});

async function networkFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 3000);
    const res = await fetch(req, { signal: ctl.signal });
    clearTimeout(timer);
    if (res.ok) c.put(INDEX, res.clone());
    return res;
  } catch {
    return (await c.match(INDEX)) || Response.error();
  }
}

async function cacheFirst(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}

self.addEventListener('message', (e) => {
  const port = e.ports[0];
  if (!port || e.data?.type !== 'prepare') return;
  e.waitUntil(prepare(port));
});

async function prepare(port) {
  try {
    const c = await caches.open(CACHE);
    const list = await (await fetch(new URL('./precache.json', scope), { cache: 'no-store' })).json();
    const files = list.files.map((f) => new URL(f, scope).href);
    let done = 0, bytes = 0, fetched = 0;
    for (const href of files) {
      if (!(await c.match(href))) {
        const res = await fetch(href, { cache: 'no-cache' });
        if (res.ok) {
          const buf = await res.clone().arrayBuffer();
          bytes += buf.byteLength;
          fetched++;
          await c.put(href, res);
        }
      }
      port.postMessage({ type: 'progress', done: ++done, total: files.length });
    }
    port.postMessage({ type: 'done', files: files.length, fetched, bytes });
  } catch (err) {
    port.postMessage({ type: 'error', message: String(err && err.message || err) });
  }
}
