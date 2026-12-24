/* Lets the installed app open without a connection. The page always comes from
   the network when there is one, so a new version shows on the next opening.
   Database calls go to another origin and never pass through this cache. */
var PREFIX = 'etiquetas-ad-', CACHE = PREFIX + 'v2';
var FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
var URLS = FILES.map(function (f) { return new URL(f, self.location).href; });

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(URLS.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') { e.respondWith(page(e)); return; }
  if (URLS.indexOf(r.url) > 0) {
    e.respondWith(caches.match(r).then(function (hit) { return hit || fetch(r); }));
  }
});
function page(e) {
  var saved = caches.open(CACHE).then(function (c) { return c.match(URLS[0]); });
  var fresh = fetch(URLS[0], { cache: 'no-cache' }).then(function (res) {
    if (!res.ok) throw new Error(res.status);
    var copy = res.clone();
    e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(URLS[0], copy); }));
    return res;
  });
  var slow = new Promise(function (ok) { setTimeout(ok, 5000); }).then(function () { return saved; })
    .then(function (hit) { return hit || fresh; });
  return Promise.race([fresh, slow]).catch(function (err) {
    return saved.then(function (hit) { if (hit) return hit; throw err; });
  });
}
