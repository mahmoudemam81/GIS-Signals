/* أوفلاين بعد أول فتحة — الملف ده بيتولّد تلقائيًا مع كل بناء */
var CACHE = 'gis500-c9063628';
var FILES = [
  './assets/data.js',
  './assets/img/sld-b01.png',
  './assets/img/sld-b03.png',
  './assets/img/sld-b06.png',
  './assets/logic.js',
  './assets/styles.css',
  './assets/ui.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './index.html',
  './manifest.webmanifest'
];
/* تحميل محدود التوازي (3 طلبات) بدل addAll اللي بيفتح كل الملفات مرة واحدة */
function precacheLimited(cache, list, conc) {
  var i = 0;
  function worker() {
    if (i >= list.length) return Promise.resolve();
    var url = list[i++];
    return fetch(url, { credentials: 'same-origin' }).then(function (res) {
      if (!res || !res.ok) throw new Error('precache ' + url + ' ' + (res && res.status));
      return cache.put(url, res);
    }).then(worker);
  }
  var ws = [];
  for (var k = 0; k < conc; k++) ws.push(worker());
  return Promise.all(ws);
}
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return precacheLimited(c, FILES, 3); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
/* شبكة أولًا لصفحة التطبيق وملفات الكود — عشان التحديثات توصل؛ كاش أولًا للصور والـPDF */
var NET_FIRST = /\.(html|js|css|webmanifest)$/i;
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  var nav = e.request.mode === 'navigate';
  if (nav || NET_FIRST.test(url.pathname)) {
    e.respondWith(
      fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        return res;
      }).catch(function () {
        return caches.match(e.request).then(function (r) { return r || caches.match('./index.html'); });
      })
    );
    return;
  }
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
