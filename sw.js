// [SZEPT] WoT — service worker: zawsze najnowsza strona, obrazki z pamięci.
// v2 (2026-12-22): strona pobierana z pominięciem pamięci HTTP
// (cache: "no-store"), stara pamięć kasowana przy aktywacji —
// zainstalowana aplikacja nie może trzymać starej wersji strony.
const CACHE = "szept-v2";
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  const isPage = e.request.mode === "navigate" || url.pathname === "/" || url.pathname.endsWith(".html");
  if (isPage) {
    // Strona: najpierw sieć i to zawsze świeża kopia (no-store
    // omija też pamięć HTTP przeglądarki, nie tylko naszą),
    // pamięć tylko awaryjnie, gdy sieci nie ma wcale.
    e.respondWith(
      fetch(e.request, { cache: "no-store" }).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/", copy));
        }
        return res;
      }).catch(() => caches.match("/"))
    );
    return;
  }
  // Obrazki i pliki statyczne: pamięć + odświeżenie w tle.
  e.respondWith(
    caches.match(e.request).then((hit) => {
      const net = fetch(e.request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
