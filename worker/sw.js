// Mobale's service worker (written into the build as /sw.js by vite.config.ts, which fills in FILES).
// - The app's own files: the core is stored when a version installs, so Mobale opens without the network; the rest
//   (playback's larger parts) the first time they are used. File names carry a hash of their bytes.
// - The page itself: from the network, or the stored one when the network is slow or gone.
// - Artwork whose file name carries the SHA-256 of its bytes: kept by its path, without the link's signature, which
//   the server changes every few days. So a picture is fetched once, however the server or a proxy in front of it
//   sets caching. Nothing else of the server's is stored here: no answers, no video.
/** Every file of this build (under /assets/), and the ones stored when it installs. */
const FILES = self.__FILES__;
const CORE = self.__CORE__;

const SHELL = 'mobale-shell';
const ART = 'mobale-art';
/** Most pictures kept; the oldest stored go first. About 50 MB of posters and backdrops. */
const MOST = 600;
/** How long the page waits for the network before it opens the stored copy. */
const PATIENCE = 4000;

/** A file of the app itself. For one it doesn't have (yet, just after a new version went up) a host may send its page. */
const right = (res) => res.ok && !(res.headers.get('content-type') ?? '').startsWith('text/html');

// All of it or nothing: a version that isn't there whole is tried again by the browser later.
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const files = CORE.map((f) => `/assets/${f}`);
    const got = await Promise.all(files.map((f) => fetch(f)));
    if (!got.every(right)) throw new TypeError('This version is not there whole yet');
    const c = await caches.open(SHELL);
    await c.addAll(['/']);
    await Promise.all(files.map((f, k) => c.put(f, got[k])));
  })());
});

// A new version takes over once no page of the old one is open, so an open page never loses a file it still needs;
// then the old version's files go.
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const c = await caches.open(SHELL);
    const now = new Set(FILES.map((f) => `/assets/${f}`));
    for (const r of await c.keys()) {
      const path = new URL(r.url).pathname;
      if (path !== '/' && !now.has(path)) await c.delete(r);
    }
    await self.clients.claim();
  })());
});

const REVISED = /\.[0-9a-f]{64}\.(webp|avif|jpe?g|png)$/i;

self.addEventListener('fetch', (event) => {
  const r = event.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  if (r.mode === 'navigate' && url.origin === location.origin && (url.pathname === '/' || url.pathname === '/index.html')) return event.respondWith(page(r));
  if (url.origin === location.origin && url.pathname.startsWith('/assets/')) return event.respondWith(file(r));
  if (r.destination === 'image' && url.pathname.includes('/artwork/') && REVISED.test(url.pathname)) return event.respondWith(art(r, url));
});

async function page(r) {
  const stored = caches.match('/', { cacheName: SHELL });
  const fresh = fetch(r).then(async (res) => {
    if (res.ok) await (await caches.open(SHELL)).put('/', res.clone());
    return res;
  });
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE));
  // The network, unless it is slow and a stored page is ready; with nothing stored, the network however long it takes.
  const first = await Promise.race([fresh.catch(() => null), late.then(() => null)]);
  if (first) return first;
  return (await stored) ?? fresh;
}

async function file(r) {
  const c = await caches.open(SHELL);
  const hit = await c.match(r);
  if (hit) return hit;
  const res = await fetch(r);
  if (right(res) && FILES.includes(new URL(r.url).pathname.slice('/assets/'.length))) await c.put(r, res.clone());
  return res;
}

/** Servers that don't let a page on another site read their pictures (older Silo): left to the browser's own cache. */
const closed = new Set();
let added = 0;

async function art(r, url) {
  const key = url.origin + url.pathname;
  const c = await caches.open(ART);
  const hit = await c.match(key);
  if (hit) return hit;
  // (The page empties this store on signing out: another person's pictures must not stay behind.)
  const ours = url.origin === location.origin;
  if (!ours && closed.has(url.origin)) return fetch(r);
  let res;
  try {
    res = await fetch(r.url, { mode: ours ? 'same-origin' : 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
  } catch {
    if (ours) throw new TypeError('Network error');
    closed.add(url.origin);
    return fetch(r);
  }
  if (res.ok && (res.headers.get('content-type') ?? '').startsWith('image/')) {
    await c.put(key, res.clone());
    if (++added % 25 === 0) await trim(c);
  }
  return res;
}

async function trim(c) {
  const keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MOST))) await c.delete(k);
}
