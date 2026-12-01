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
