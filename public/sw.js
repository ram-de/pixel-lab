// Pixel Lab service worker: lets the installed app open with no internet.
// The cache name below gets a build id at build time (vite.config.ts), so every deploy gets a fresh cache
// and old files are cleaned up.
const CACHE = 'pixel-lab-__BUILD_ID__';
const base = new URL('./', self.location).href;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const core = ['', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'].map(p => base + p);
    try {
      // Also cache the app's code and styles named in index.html.
      const html = await (await fetch(base + 'index.html', { cache: 'no-cache' })).text();
      const assets = [...html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)].map(m => base + m[1]);
      await c.addAll([...new Set([...core, ...assets])]);
    } catch { await Promise.all(core.map(u => c.add(u).catch(() => {}))); }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('pixel-lab-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

const put = (req, res) => caches.open(CACHE).then(c => c.put(req, res));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  // Never touch the lights (/wled, /json, /ws) or anything else from other sites.
  if (!sameOrigin && !fonts) return;
  if (sameOrigin && /\/(wled|json|ws)(\/|$)/.test(url.pathname)) return;

  // Pages: try the network first so a new version shows up, fall back to the saved copy offline.
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok) put(base + 'index.html', res.clone());
        return res;
      } catch {
        return (await caches.match(base + 'index.html')) || Response.error();
      }
    })());
    return;
  }

  // Built files have unique names, so a saved copy is always right. Others: saved copy now, refresh in the background.
  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: sameOrigin });
    const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') put(req, res.clone()); return res; });
    if (cached) { if (!url.pathname.includes('/assets/')) net.catch(() => {}); return cached; }
    return net.catch(() => Response.error());
  })());
});
