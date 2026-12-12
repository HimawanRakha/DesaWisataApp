/* Service Worker DesaWisata — app shell offline (N01). Network-first agar selalu segar, cache sebagai cadangan saat sinyal hilang. */
const CACHE = "dw-shell-v2";
const SHELL = ["/app", "/app/reservasi", "/app/catat", "/app/pesanan", "/app/r", "/app/pembayaran", "/app/profil", "/masuk", "/icon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { credentials: "include" })).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // data ditangani IndexedDB + outbox
  if (url.pathname.startsWith("/admin")) return; // web admin butuh koneksi

  // Gambar & font: cache-first.
  if (url.pathname.startsWith("/img/") || url.pathname.includes("/media/") || /\.(woff2?|png|jpg|svg)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })));
    return;
  }

  // Halaman & aset JS/CSS: network-first, cadangan cache.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && !url.searchParams.has("_rsc")) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req, { ignoreSearch: req.mode === "navigate" });
        if (hit) return hit;
        if (req.mode === "navigate") {
          const shell = url.pathname.startsWith("/app") ? await caches.match("/app") : await caches.match("/masuk");
          if (shell) return shell;
        }
        return new Response("Offline", { status: 503, headers: { "content-type": "text/plain" } });
      }),
  );
});
