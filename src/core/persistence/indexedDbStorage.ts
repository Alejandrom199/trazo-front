import type { KeyValueStorage } from './diagramRepository';

/**
 * Guardado en IndexedDB detrás de la misma interfaz síncrona que usaba localStorage.
 *
 * Al arrancar se leen todas las claves a memoria (una sola vez, antes de pintar la
 * app); desde ahí las lecturas salen de memoria y cada escritura se manda a
 * IndexedDB en segundo plano. Así el resto de la app no cambia, y deja de pesar el
 * límite de ~5 MB de localStorage.
 *
 * La primera vez se copian los diagramas y proyectos de localStorage. Esa copia
 * no se borra: queda como respaldo y como reserva si IndexedDB fallara después.
 */

/** Lo que hace falta de una base clave/valor asíncrona; el navegador usa IndexedDB, las pruebas un Map. */
export interface AsyncKeyValueBackend {
  loadAll(): Promise<Array<[string, string]>>;
  put(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

/** Clave que marca que la copia desde localStorage ya se hizo (fecha ISO). */
export const MIGRATED_KEY = 'trazo.idb.migratedFromLocalStorage';

/** Claves de documentos (diagramas y proyectos). Las preferencias de la interfaz siguen en localStorage. */
export function isDocumentKey(key: string): boolean {
  return (
    key === 'trazo.diagrams' ||
    key === 'trazo.lastOpened' ||
    key.startsWith('trazo.diagram.') ||
    key.startsWith('trazo.versions.') ||
    key === 'trazo.projects' ||
    key === 'trazo.activeProjectId' ||
    key === 'trazo.activeProject'
  );
}

/** Aviso entre pestañas: lo que una escribe lo ven las demás sin recargar. */
export interface StorageChannel {
  post(change: { key: string; value: string | null }): void;
  listen(handler: (change: { key: string; value: string | null }) => void): void;
}

export interface CachedStorageOptions {
  /** Si una escritura en IndexedDB falla, se guarda aquí para no perderla (normalmente localStorage). */
  fallback?: KeyValueStorage | null;
  channel?: StorageChannel | null;
  onWriteError?: (error: unknown) => void;
}

export type CachedStorage = KeyValueStorage & {
  /** Espera a que terminen las escrituras pendientes (para pruebas y para salir con todo guardado). */
  flush(): Promise<void>;
  /** Cuántas claves hay en memoria. */
  readonly size: number;
};

export function createCachedStorage(initial: Map<string, string>, backend: AsyncKeyValueBackend, options: CachedStorageOptions = {}): CachedStorage {
  const cache = new Map(initial);
  let pending: Promise<void> = Promise.resolve();

  // Las escrituras van en fila: IndexedDB queda en el mismo orden que la memoria.
  const enqueue = (write: () => Promise<void>, onFail: () => void): void => {
    pending = pending.then(write).catch((error: unknown) => {
      try {
        onFail();
      } catch {
        // Sin reserva disponible: el dato sigue en memoria durante la sesión.
      }
      options.onWriteError?.(error);
    });
  };

  options.channel?.listen(({ key, value }) => {
    if (value === null) cache.delete(key);
    else cache.set(key, value);
  });

  return {
    getItem(key) {
      return cache.has(key) ? (cache.get(key) as string) : null;
    },
    setItem(key, value) {
      cache.set(key, value);
      enqueue(() => backend.put(key, value), () => options.fallback?.setItem(key, value));
      options.channel?.post({ key, value });
    },
    removeItem(key) {
      cache.delete(key);
      enqueue(() => backend.remove(key), () => options.fallback?.removeItem(key));
      options.channel?.post({ key, value: null });
    },
    flush() {
      return pending;
    },
    get size() {
      return cache.size;
    },
  };
}

/**
 * Lee la base y, si es la primera vez, le copia los documentos de localStorage.
 * Devuelve el almacenamiento listo y cuántas claves se migraron.
 */
export async function hydrateStorage(
  backend: AsyncKeyValueBackend,
  legacyEntries: Array<[string, string]>,
  options: CachedStorageOptions = {},
): Promise<{ storage: CachedStorage; migrated: number }> {
  const initial = new Map(await backend.loadAll());
  let migrated = 0;
  if (!initial.has(MIGRATED_KEY)) {
    for (const [key, value] of legacyEntries) {
      // Si IndexedDB ya tiene la clave (p. ej. otra pestaña la migró a medias), manda IndexedDB.
      if (!isDocumentKey(key) || initial.has(key)) continue;
      await backend.put(key, value);
      initial.set(key, value);
      migrated += 1;
    }
    const stamp = new Date().toISOString();
    await backend.put(MIGRATED_KEY, stamp);
    initial.set(MIGRATED_KEY, stamp);
  }
  return { storage: createCachedStorage(initial, backend, options), migrated };
}

// --- Navegador -------------------------------------------------------------

const DB_NAME = 'trazo';
const STORE = 'kv';
/** Si IndexedDB no responde en este tiempo (algunos modos privados), se sigue con localStorage. */
const OPEN_TIMEOUT_MS = 4000;

function promised<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('IndexedDB no respondió a tiempo.')), OPEN_TIMEOUT_MS);
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => {
      clearTimeout(timer);
      resolve(request.result);
    };
    request.onerror = () => {
      clearTimeout(timer);
      reject(request.error);
    };
    request.onblocked = () => {
      clearTimeout(timer);
      reject(new Error('IndexedDB está bloqueado por otra pestaña.'));
    };
  });
}

/** IndexedDB como base clave/valor: un almacén «kv» con la clave fuera del valor. */
export async function openIndexedDbBackend(): Promise<AsyncKeyValueBackend> {
  const db = await openDatabase();
  const run = <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const transaction = db.transaction(STORE, mode);
    const result = promised(action(transaction.objectStore(STORE)));
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Escritura cancelada (¿almacenamiento lleno?).'));
    });
    return Promise.all([result, done]).then(([value]) => value);
  };
  return {
    async loadAll() {
      const [keys, values] = await Promise.all([run('readonly', (store) => store.getAllKeys()), run('readonly', (store) => store.getAll())]);
      const entries: Array<[string, string]> = [];
      keys.forEach((key, index) => {
        if (typeof key === 'string' && typeof values[index] === 'string') entries.push([key, values[index] as string]);
      });
      return entries;
    },
    async put(key, value) {
      await run('readwrite', (store) => store.put(value, key));
    },
    async remove(key) {
      await run('readwrite', (store) => store.delete(key));
    },
  };
}

function localStorageEntries(storage: Storage | null): Array<[string, string]> {
  if (!storage) return [];
  const entries: Array<[string, string]> = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    const value = key === null ? null : storage.getItem(key);
    if (key !== null && value !== null) entries.push([key, value]);
  }
  return entries;
}

function broadcastChannel(): StorageChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  const channel = new BroadcastChannel('trazo.storage');
  return {
    post: (change) => channel.postMessage(change),
    listen: (handler) => {
      channel.onmessage = (event: MessageEvent<{ key: string; value: string | null }>) => handler(event.data);
    },
  };
}

/** Dónde quedó guardando la app: lo muestra «Tus diagramas». */
export type StorageKind = 'indexedDB' | 'localStorage' | 'none';

let activeKind: StorageKind | null = null;

/** Dónde se está guardando; null si el arranque no preparó el almacenamiento. */
export function activeStorageKind(): StorageKind | null {
  return activeKind;
}

export function setActiveStorageKind(kind: StorageKind): void {
  activeKind = kind;
}

/**
 * Prepara el almacenamiento del navegador antes de arrancar la app: IndexedDB si
 * se puede (migrando localStorage la primera vez); si no, localStorage como antes.
 */
export async function prepareIndexedDbStorage(local: Storage | null): Promise<{ storage: KeyValueStorage | null; kind: StorageKind; migrated: number }> {
  if (typeof indexedDB === 'undefined') return { storage: local, kind: local ? 'localStorage' : 'none', migrated: 0 };
  try {
    const backend = await openIndexedDbBackend();
    const { storage, migrated } = await hydrateStorage(backend, localStorageEntries(local), {
      fallback: local,
      channel: broadcastChannel(),
      onWriteError: (error) => console.warn('Trazo: no se pudo guardar en IndexedDB; se usó localStorage.', error),
    });
    return { storage, kind: 'indexedDB', migrated };
  } catch (error) {
    console.warn('Trazo: IndexedDB no está disponible; se guarda en localStorage.', error);
    return { storage: local, kind: local ? 'localStorage' : 'none', migrated: 0 };
  }
}
