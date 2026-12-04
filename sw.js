/* Cache restrito aos arquivos públicos da interface. IndexedDB e chamadas da API ficam fora deste worker. */
const VERSION = 'avsms-2-hml-1';
const BASE = new URL('./', self.location.href);
const ASSETS = [
  'index.html', 'offline/', 'recovery.html', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png',
  'apple-touch-icon.png', 'favicon.png', 'modules/boot.js',
  'modules/reports.js', 'modules/jspdf.umd.min.js'
];
const files = new Map(ASSETS.map(path => {
  const url = new URL(path, BASE);
  return [url.pathname, url.href];
}));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache =>
    cache.addAll([...files.values()].map(url => new Request(url, {cache:'reload'})))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name !== VERSION && name.startsWith('avsms-')) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== BASE.origin) return;
  let key = files.get(url.pathname);
  if (request.mode === 'navigate' && url.pathname === BASE.pathname) key = files.get(new URL('index.html', BASE).pathname);
  if (request.mode === 'navigate' && url.pathname === new URL('offline/index.html', BASE).pathname) key = files.get(new URL('offline/', BASE).pathname);
  if (!key) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const existing = await cache.match(key);
    if (existing) return existing;
    try {
      const response = await fetch(key);
      if (response.ok && response.type === 'basic' && response.url === key) await cache.put(key, response.clone());
      return response;
    } catch {
      if (request.mode === 'navigate') return (await cache.match(new URL('recovery.html', BASE).href)) || Response.error();
      return Response.error();
    }
  })());
});
