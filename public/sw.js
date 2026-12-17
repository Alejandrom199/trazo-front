/*
 * Service worker de Trazo: que la app abra sin conexión una vez visitada.
 * Los datos ya viven en el navegador (IndexedDB); aquí solo se guarda el código.
 *
 *   - Página (navegación): primero la red, para tomar siempre la última versión;
 *     sin red, la última copia guardada de index.html.
 *   - /assets/*: llevan hash en el nombre (nunca cambian), así que primero la caché.
 *   - Fuentes de Google y el resto del mismo origen: la caché al instante y se
 *     renueva por detrás.
 *   - En la primera visita el código se cargó antes que el worker: la página le
 *     pasa (mensaje «cache») lo que ya cargó de /assets para guardarlo también.
 * Cambiar VERSION descarta todo lo guardado por versiones anteriores del worker.
 */
const VERSION = 'v2';
const CACHE = `trazo-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(['/', '/favicon.svg', '/manifest.webmanifest'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('trazo-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirstPage(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put('/', response.clone());
    return response;
  } catch {
    return (await cache.match('/')) ?? Response.error();
  }
}

// ignoreVary: los scripts se piden con crossorigin (llevan Origin) y el servidor
// puede responder «Vary: Origin»; lo guardado sin Origin no coincidiría y, sin red,
// la app no arrancaría. Con hash en el nombre, el contenido es el mismo.
const MATCH = { ignoreVary: true };

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, MATCH);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, MATCH);
  const fresh = fetch(request)
    .then((response) => {
      // Las hojas de fuentes con crossorigin llegan opacas o cors: ambas sirven.
      if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached ?? Response.error());
  return cached ?? fresh;
}

self.addEventListener('message', (event) => {
  const { type, urls } = event.data ?? {};
  if (type !== 'cache' || !Array.isArray(urls)) return;
  const own = urls.filter((url) => typeof url === 'string' && new URL(url).origin === self.location.origin && new URL(url).pathname.startsWith('/assets/'));
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(own.map((url) => cache.match(url, MATCH).then((hit) => hit ?? cache.add(url).catch(() => undefined))))));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(networkFirstPage(request));
  } else if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request));
  } else if (url.origin === self.location.origin || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(request));
  }
});
