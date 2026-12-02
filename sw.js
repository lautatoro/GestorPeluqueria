// ============================================================
//  Service worker: guarda la app en el celular para que
//  funcione sin conexión y abra más rápido.
//  IMPORTANTE: si cambiás index.html, css o js, subí el número
//  de versión de CACHE (por ejemplo "turnos-v2") para que los
//  usuarios reciban la versión nueva.
// ============================================================
const CACHE = "turnos-v1";

const ARCHIVOS = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./js/app.js",
  "./manifest.json",
  "./assets/icon.svg",
  "./assets/logo.svg",
  "./assets/efectivo.png",
  "./assets/transferencia.png",
];

self.addEventListener("install", evento => {
  evento.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ARCHIVOS)));
  self.skipWaiting();
});

self.addEventListener("activate", evento => {
  evento.waitUntil(
    caches.keys().then(claves =>
      Promise.all(claves.filter(c => c !== CACHE).map(c => caches.delete(c)))
    )
  );
  self.clients.claim();
});

// Primero el caché; si no está, va a la red y guarda una copia
self.addEventListener("fetch", evento => {
  if (evento.request.method !== "GET") return;

  evento.respondWith(
    caches.match(evento.request).then(enCache => {
      if (enCache) return enCache;
      return fetch(evento.request)
        .then(respuesta => {
          const copia = respuesta.clone();
          caches.open(CACHE).then(cache => cache.put(evento.request, copia));
          return respuesta;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
