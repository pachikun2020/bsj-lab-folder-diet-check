const prefix = 'bsj-fdc-shell-';
const cacheName = 'bsj-fdc-shell-v1';
const assets = ['./','./style.css','./app.mjs','./analyze.mjs','./reader.mjs','./manifest.webmanifest','./icon.svg'];
const urls = assets.map(path => new URL(path,self.registration.scope).href);
self.addEventListener('install', event => {
  self.skipWaiting();   // 古い版を残さず、保存し終えたらすぐ切り替える
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(urls.map(url => new Request(url, {cache: 'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const root = self.registration.scope;
  const index = new URL('index.html', root).href;
  const bare = request.url.split('?')[0];   // ?v=2 などが付いたリンクでも、保存した本体を返す
  const url = bare === index ? root : bare;
  if (request.method === 'GET' && urls.includes(url)) {
    event.respondWith(caches.open(cacheName).then(async cache => await cache.match(url) || fetch(request)));
  }
});
