/* Avaliação SMS · service worker: guarda a tela do app no celular para abrir sem internet.
   A API (script.google.com) nunca passa pelo cache: dados e envios são tratados pelo próprio app. */
const V = 'avsms-bp-2.30.0-2026-12-22';
const SHELL = ['./', './index.html', './modelos-saida.js?v=1', './modelos-sms.js?v=4', './modelos-sms.css?v=4', './id100-base.docx',  './logo-id100.png', './offline/', './manifest.webmanifest', './favicon.png', './app-icon-192.png', './app-icon-512.png', './app-icon-maskable-192.png', './app-icon-apple-180.png', './recovery.html', './hub/', './hub/braserv.png', './hub/acessos.css', './hub/gestao-ambiental.html',
  './compat.html', './sistemas-app.css', './instalacao-sistemas.js', './sms-integra-192.png', './sms-integra-512.png', './sms-integra-app.html', './sms-integra.webmanifest', './gestao-ambiental-192.png', './gestao-ambiental-512.png', './gestao-ambiental-app.html', './gestao-ambiental.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL))); });
self.addEventListener('message', e => {
  if (e.data === 'AVSMS_APLICAR_ATUALIZACAO') e.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k.startsWith('avsms-')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || /script\.google(usercontent)?\.com$/.test(u.hostname)) return;
  if (u.origin === location.origin) {
    const base = new URL('./', self.location.href);
    const online = new URL('online/', base).pathname;
    if (u.pathname === online.slice(0, -1) || u.pathname.startsWith(online)) return;
    const offline = new URL('offline/', base);
    if ([offline.pathname.slice(0, -1), offline.pathname, new URL('index.html', offline).pathname].includes(u.pathname)) {
      e.respondWith(fetch(r).catch(async () => (await caches.open(V)).match(offline.href)));
      return;
    }
    if ([base.pathname, new URL('index.html', base).pathname].includes(u.pathname)) {
      // tela do app: tenta a versão nova (3 s), senão usa a guardada
      e.respondWith((async () => {
        const c = await caches.open(V);
        try { const ctl = typeof AbortController === 'function' ? new AbortController() : null; const t = ctl ? setTimeout(() => ctl.abort(), 3000) : null;
          const n = await fetch('./index.html', { signal: ctl ? ctl.signal : undefined, cache: 'no-store' }); clearTimeout(t);
          if (n.ok) { c.put('./index.html', n.clone()); return n; } } catch (_) {}
        return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
      })());
      return;
    }
    const manifest = new URL('manifest.webmanifest', base);
    const acessoAmbiental = new URL('hub/gestao-ambiental.html', base);
    const recurso = [manifest, acessoAmbiental].find(url => u.pathname === url.pathname);
    if (recurso) {
      // O manifesto de instalação e o atalho corporativo devem refletir a publicação mais recente.
      e.respondWith((async () => {
        const c = await caches.open(V);
        const ctl = typeof AbortController === 'function' ? new AbortController() : null;
        const timeout = ctl ? setTimeout(() => ctl.abort(), 3000) : null;
        try {
          const response = await fetch(recurso.href, {signal: ctl ? ctl.signal : undefined, cache: 'no-store'});
          if (response.ok) {
            await c.put(recurso.href, response.clone()).catch(() => {});
            return response;
          }
        } catch (_) {
          // A versão em cache continua acessível sem conexão.
        } finally {
          clearTimeout(timeout);
        }
        return (await c.match(recurso.href)) || Response.error();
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
