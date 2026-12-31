/* أوفلاين بعد أول فتحة — الملف ده بيتولّد تلقائيًا مع كل بناء */
var CACHE = 'gis500-2de144f0';
var FILES = [
  './index.html',
  './manifest.webmanifest',
  './assets/data.js',
  './assets/img/page06.png',
  './assets/img/page07.png',
  './assets/img/page08.png',
  './assets/img/page09.png',
  './assets/img/page22.png',
  './assets/img/sld-b01.png',
  './assets/img/sld-b03.png',
  './assets/img/sld-b06.png',
  './assets/logic.js',
  './assets/styles.css',
  './assets/ui.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(function (r) {
      return r || fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        return res;
      }).catch(function () { return caches.match('./index.html'); });
    })
  );
});
