'use strict';
const base = self.registration.scope;
const prefix = 'misal-movil:' + base + ':';
const name = prefix + '274572c39c1149';
const files = [
  './',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'instalacion.js',
  'inter-cursiva.woff',
  'inter-texto.woff',
  'inter-titulo.woff',
  'lecturas-iniciales.json',
  'lecturas.js',
  'licencias.txt',
  'manifest.webmanifest',
  'misal.css',
  'misal.js',
  'movil.css',
  'movimiento.js',
  'rutas.js',
  'signos.woff',
  'texto.js',
  'utilidades.js',
  'voz.js',
];
const urls = files.map((f) => new URL(f, base).href);
async function install() {
  const cache = await caches.open(name);
  await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
}
self.addEventListener('install', (event) =>
  event.waitUntil(install().then(() => self.skipWaiting())),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(prefix) && k !== name)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('message', (event) => {
  if (event.data !== 'ready' || !event.ports[0]) return;
  event.waitUntil(
    (async () => {
      let ready = false;
      try {
        const cache = await caches.open(name);
        const saved = new Set((await cache.keys()).map((r) => r.url));
        if (!urls.every((url) => saved.has(url))) await install();
        ready = true;
      } catch {}
      event.ports[0].postMessage(ready);
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(base))
    return;
  const url = new URL(event.request.url);
  url.hash = '';
  url.search = '';
  const href = url.href === base + 'index.html' ? base : url.href;
  if (
    !urls.includes(href) &&
    !/^arranque-\d+x\d+\.png$/.test(href.slice(base.length))
  )
    return;
  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open(name);
        const saved = await cache.match(href);
        if (saved) return saved;
        const reply = await fetch(event.request);
        if (reply.ok)
          try {
            await cache.put(href, reply.clone());
          } catch {}
        return reply;
      } catch {
        return fetch(event.request);
      }
    })(),
  );
});
