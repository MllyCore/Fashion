/**
 * ATELIER.OS — Service Worker (PWA)
 * Ilova qobig'ini keshlaydi — dastur sifatida o'rnatilib,
 * internetsiz ham ochiladi (app shell).
 */
const KESH = "atelier-os-v2";

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(KESH).then((k) => k.addAll(["/", "/index.html", "/manifest.webmanifest"]).catch(() => undefined)),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((kalitlar) =>
      Promise.all(kalitlar.filter((k) => k !== KESH).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const so_rov = e.request;
  if (so_rov.method !== "GET") return;

  const url = new URL(so_rov.url);
  /* API so'rovlari — hech qachon keshlanmaydi */
  if (url.pathname.startsWith("/api/")) return;

  /* Navigatsiya: network-first, keyin kesh (offline uchun) */
  if (so_rov.mode === "navigate") {
    e.respondWith(
      fetch(so_rov)
        .then((javob) => {
          const nusxa = javob.clone();
          caches.open(KESH).then((k) => k.put(so_rov, nusxa)).catch(() => undefined);
          return javob;
        })
        .catch(() => caches.match(so_rov).then((c) => c || caches.match("/index.html"))),
    );
    return;
  }

  /* Assetlar: cache-first, keyin network */
  e.respondWith(
    caches.match(so_rov).then((keshda) => {
      if (keshda) return keshda;
      return fetch(so_rov).then((javob) => {
        if (javob.ok && url.origin === self.location.origin) {
          const nusxa = javob.clone();
          caches.open(KESH).then((k) => k.put(so_rov, nusxa)).catch(() => undefined);
        }
        return javob;
      });
    }),
  );
});
