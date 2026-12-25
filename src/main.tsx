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
  .then(() => import('./start'))
  .then(keepOfflineCopy);

/**
 * Instalable y sin conexión: solo en producción (en desarrollo la caché taparía los
 * cambios). Empieza con la app ya abierta y no con el evento «load», que espera
 * también a la fuente de Google: con internet lento la copia no se guardaría.
 */
function keepOfflineCopy(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const { serviceWorker } = navigator;
  // El worker guarda el resto de la app para usarlo sin conexión.
  const precache = () => serviceWorker.controller?.postMessage({ type: 'precache' });
  // En la primera visita y al actualizarse, el worker nuevo toma el control un poco después.
  serviceWorker.addEventListener('controllerchange', precache);
  serviceWorker
    .register('/sw.js')
    .then(precache)
    .catch(() => {
      // Sin service worker la app funciona igual; solo no abre sin conexión.
    });
}
