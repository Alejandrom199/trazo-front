/*
 * Service worker de Trazo: que la app abra sin conexión una vez visitada.
 * Los datos ya viven en el navegador (IndexedDB); aquí solo se guarda el código.
 *
 *   - Página (navegación): primero la red, para tomar siempre la última versión;
 *     sin red, la última copia guardada de index.html.
 *   - /assets/*: llevan hash en el nombre (nunca cambian), así que primero la caché.
 *   - Fuentes de Google y el resto del mismo origen: la caché al instante y se
 *     renueva por detrás.
 *   - Las pantallas que aún no se han abierto también deben funcionar sin red: al
 *     cargar, la página avisa (mensaje «precache») y se guardan todos los archivos de
 *     /offline-assets.json, la lista que genera la compilación.
 * Cambiar VERSION descarta todo lo guardado por versiones anteriores del worker.
 */
const VERSION = 'v2';
const CACHE = `trazo-${VERSION}`;
const ASSET_LIST = '/offline-assets.json';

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
  if (isAsset(response)) cache.put(request, response.clone());
  return response;
}

// Un archivo de una versión anterior ya no existe y el alojamiento responde con
// index.html y un 200: guardarlo dejaría esa pantalla rota aunque vuelva la red.
function isAsset(response) {
  return response.ok && !(response.headers.get('Content-Type') ?? '').includes('text/html');
}

/**
 * Guarda los archivos de la versión publicada que falten. Al cambiar de versión se
 * borran los de hace dos o más: los de la anterior pueden hacer falta en una pestaña
 * que siga abierta con ella.
 */
async function precacheAssets() {
  const response = await fetch(ASSET_LIST, { cache: 'no-store' });
  const current = await response.clone().json();
  const cache = await caches.open(CACHE);
  const previous = await cache.match(ASSET_LIST).then((stored) => stored?.json() ?? null);

  await Promise.all(current.map(async (path) => {
    if (await cache.match(path, MATCH)) return;
    const asset = await fetch(path);
    if (isAsset(asset)) await cache.put(path, asset);
  }));

  if (previous && JSON.stringify(previous) !== JSON.stringify(current)) {
    const keep = new Set([...current, ...previous]);
    const stored = await cache.keys();
    await Promise.all(stored.filter(({ url }) => isOwnAsset(new URL(url)) && !keep.has(new URL(url).pathname)).map((request) => cache.delete(request)));
  }
  await cache.put(ASSET_LIST, response);
}

const isOwnAsset = (url) => url.origin === self.location.origin && url.pathname.startsWith('/assets/');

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

let precaching = null;

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'precache') return;
  // Dos avisos seguidos (o dos pestañas) comparten la misma descarga. Si se corta, lo que falte se guarda en la próxima carga.
  precaching ??= precacheAssets()
    .catch(() => undefined)
    .finally(() => { precaching = null; });
  event.waitUntil(precaching);
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(networkFirstPage(request));
  } else if (isOwnAsset(url)) {
    event.respondWith(cacheFirst(request));
  } else if (url.origin === self.location.origin || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(request));
  }
});
