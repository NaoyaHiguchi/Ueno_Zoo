// オフラインでも使えるようにするサービスワーカー
const VERSION = "v1";
const APP = "app-" + VERSION;
const TILES = "tiles-v1";
const APP_FILES = [
  "./", "index.html", "style.css", "app.js", "manifest.webmanifest", "icon.svg",
  "data/zones.js", "data/animals-east.js", "data/animals-west.js",
  "vendor/leaflet/leaflet.css",
  "vendor/leaflet/leaflet.js"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== APP && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // 地図タイル：一度見た場所はキャッシュ（電波が弱くても表示）
  if (url.hostname.endsWith("tile.openstreetmap.org")) {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      try { const res = await fetch(e.request); if (res.ok || res.type === "opaque") c.put(e.request, res.clone()); return res; }
      catch (err) { return hit || Response.error(); }
    }));
    return;
  }
  // アプリ本体：ネット優先、だめならキャッシュ
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok && (url.origin === location.origin || false)) {
      const copy = res.clone(); caches.open(APP).then(c => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
