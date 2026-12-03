/* Avaliação SMS · service worker: guarda a tela do app no celular para abrir sem internet.
   A API (script.google.com) nunca passa pelo cache: dados e envios são tratados pelo próprio app. */
const V = 'avsms-2.21.0-8843603e00e0';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k.startsWith('avsms-')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || /script\.google(usercontent)?\.com$/.test(u.hostname)) return;
  if (u.origin === location.origin) {
    if (r.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('index.html')) {
      // tela do app: tenta a versão nova (3 s), senão usa a guardada
      e.respondWith((async () => {
        const c = await caches.open(V);
        try { const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3000);
          const n = await fetch('./index.html', { signal: ctl.signal, cache: 'no-store' }); clearTimeout(t);
          if (n.ok) { c.put('./index.html', n.clone()); return n; } } catch (_) {}
        return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
      })());
      return;
    }
    e.respondWith(caches.match(r).then(x => x || fetch(r).then(n => { if (n.ok) caches.open(V).then(c => c.put(r, n.clone())); return n; })));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open('avsms-fontes').then(c => c.match(r).then(x => x || fetch(r).then(n => { c.put(r, n.clone()); return n; }).catch(() => x))));
  }
});
