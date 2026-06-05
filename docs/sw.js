/* bluemap service worker */
var VERSION = "v1";
var SHELL_CACHE = "bluemap-shell-" + VERSION;
var TILE_CACHE = "bluemap-tiles";
var FONT_CACHE = "bluemap-fonts";
var TILE_LIMIT = 200;

var SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./data/restaurants.json",
  "./vendor/leaflet/leaflet.css",
  "./vendor/leaflet/leaflet.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(SHELL_CACHE).then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k.indexOf("bluemap-shell-") === 0 && k !== SHELL_CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function trimCache(name, limit) {
  caches.open(name).then(function (c) {
    c.keys().then(function (keys) {
      if (keys.length > limit) c.delete(keys[0]).then(function () { trimCache(name, limit); });
    });
  });
}

self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);

  // 지도 타일: cache-first + 상한 (OSM/CARTO 정책 — 대량 선캐시 금지)
  if (url.hostname.indexOf("basemaps.cartocdn.com") !== -1) {
    e.respondWith(
      caches.open(TILE_CACHE).then(function (c) {
        return c.match(e.request).then(function (hit) {
          return hit || fetch(e.request).then(function (res) {
            if (res.ok) { c.put(e.request, res.clone()); trimCache(TILE_CACHE, TILE_LIMIT); }
            return res;
          });
        });
      })
    );
    return;
  }

  // 웹폰트: cache-first
  if (url.hostname.indexOf("fonts.g") === 0 || url.hostname.indexOf("fonts.") === 0 ||
      url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(
      caches.open(FONT_CACHE).then(function (c) {
        return c.match(e.request).then(function (hit) {
          return hit || fetch(e.request).then(function (res) {
            if (res.ok) c.put(e.request, res.clone());
            return res;
          });
        });
      })
    );
    return;
  }

  // 앱 셸: cache-first, 네트워크 백필
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(e.request).then(function (hit) {
        return hit || fetch(e.request).then(function (res) {
          if (res.ok) {
            var copy = res.clone();
            caches.open(SHELL_CACHE).then(function (c) { c.put(e.request, copy); });
          }
          return res;
        });
      })
    );
  }
});
