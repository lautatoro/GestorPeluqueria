// ============================================================
//  Service worker: guarda la app en el celular para que
//  funcione sin conexión.
//  Estrategia "red primero": si hay conexión, siempre se usa la
//  versión más nueva de cada archivo; si no hay conexión, se usa
//  la copia guardada.
//  Al cambiar CACHE, el celu descarta el caché viejo.
// ============================================================
const CACHE = "turnos-v13";

const ARCHIVOS = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./js/app.js",
  "./manifest.json",
  "./assets/icon.svg",
  "./assets/logo.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/efectivo.png",
  "./assets/transferencia.png",
  "./assets/tono-1.mp3",
  "./assets/tono-2.mp3",
  "./assets/tono-3.mp3",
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

self.addEventListener("fetch", evento => {
  if (evento.request.method !== "GET") return;

  evento.respondWith(
    fetch(evento.request)
      .then(respuesta => {
        // Solo se guardan respuestas completas (200). Las 206 (audio con rangos) no se pueden guardar.
        if (respuesta.status === 200) {
          const copia = respuesta.clone();
          caches.open(CACHE).then(cache => cache.put(evento.request, copia)).catch(() => {});
        }
        return respuesta;
      })
      .catch(() => caches.match(evento.request).then(enCache => enCache || caches.match("./index.html")))
  );
});
