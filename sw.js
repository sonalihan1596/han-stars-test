// Saves the app's files on the phone so it opens without internet.
// Tries the internet first (so updates show up straight away),
// and uses the saved copy when there is no internet.
const CACHE = "han-stars-v18";
const FILES = ["./", "./index.html", "./db.js", "./app.js", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-maskable-192.png", "./icon-maskable-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    // "no-cache" makes the phone ask GitHub for the newest file every time,
    // instead of reusing a copy the browser kept for up to 10 minutes.
    fetch(new URL(e.request.url).origin === self.location.origin ? new Request(e.request.url, { cache: "no-cache" }) : e.request)
      .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
