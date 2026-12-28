// Lets the app open, and leaves be checked, in a field without signal.
const VERSION = "km-2";
const SHELL = ["/", "/manifest.webmanifest", "/icon.svg", "/models/leafnet.wasm", "/models/leaf-v2.bin"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((name) => name !== VERSION).map((name) => caches.delete(name)))).then(() => self.clients.claim()),
  );
});

async function keep(request, response) {
  if (response.ok && response.type === "basic") (await caches.open(VERSION)).put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Prices, weather and accounts must always be live, so they are never stored.
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    // Every page is the same document, so one stored copy opens them all.
    event.respondWith(fetch(request).then((response) => keep("/", response)).catch(() => caches.match("/")));
    return;
  }
  // Built files carry a hash in their name and models a version, so a stored copy never goes stale.
  if (/^\/(assets|models)\//.test(url.pathname)) {
    event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request).then((response) => keep(request, response))));
  }
});
