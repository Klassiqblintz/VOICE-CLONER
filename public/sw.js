const CACHE = "klassiq-v4";
const OFFLINE_URL = "/offline.html";
const PRECACHE = ["/", OFFLINE_URL, "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE).catch(() => {}))
  );
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.headers.get("accept")?.includes("text/html")) {
    e.respondWith(
      fetch(e.request)
        .then((r) => {
          const c = r.clone();
          caches.open(CACHE).then((cache) => cache.put(e.request, c));
          return r;
        })
        .catch(() => {
          // Only show offline page for root "/" navigation, not for other pages
          if (url.pathname === "/" || url.pathname === "") {
            return caches.match(OFFLINE_URL);
          }
          // For other pages, return a basic error response
          return new Response(
            '<!doctype html><html><head><title>Network Error</title></head><body style="font-family:system-ui;padding:40px;text-align:center;color:#666"><h1>Network Error</h1><p>Unable to load page. Please check your connection and try again.</p><button onclick="location.reload()">Retry</button></body></html>',
            { headers: { "Content-Type": "text/html" }, status: 503 }
          );
        })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const fetched = fetch(e.request)
        .then((r) => {
          if (r.ok) caches.open(CACHE).then((c) => c.put(e.request, r.clone()));
          return r;
        })
        .catch(() => cached);
      return cached || fetched;
    })
  );
});