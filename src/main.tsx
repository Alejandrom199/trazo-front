import { localBrowserStorage, setPreparedBrowserStorage } from '@/core/persistence/diagramRepository';
import { prepareIndexedDbStorage, setActiveStorageKind } from '@/core/persistence/indexedDbStorage';

// 0. Los diagramas y proyectos se guardan en IndexedDB (sin el límite de ~5 MB de
// localStorage). Se cargan a memoria antes de arrancar, porque los stores leen al
// importarse; si IndexedDB no está, se sigue con localStorage como antes.
prepareIndexedDbStorage(localBrowserStorage())
  .then(({ storage, kind, migrated }) => {
    setPreparedBrowserStorage(storage);
    setActiveStorageKind(kind);
    if (migrated > 0) console.info(`Trazo: ${migrated} claves copiadas de localStorage a IndexedDB (la copia original se conserva).`);
  })
  .catch(() => {
    const local = localBrowserStorage();
    setPreparedBrowserStorage(local);
    setActiveStorageKind(local ? 'localStorage' : 'none');
  })
  .then(() => import('./start'));

// Instalable y sin conexión: solo en producción (en desarrollo la caché taparía los cambios).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        // Lo que ya se cargó antes de que el worker existiera (la primera visita) también se guarda.
        const urls = performance.getEntriesByType('resource').map((entry) => entry.name);
        registration.active?.postMessage({ type: 'cache', urls });
      })
      .catch(() => {
        // Sin service worker la app funciona igual; solo no abre sin conexión.
      });
  });
}
