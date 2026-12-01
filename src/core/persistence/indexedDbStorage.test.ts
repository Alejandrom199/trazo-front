import { describe, expect, it } from 'vitest';
import { createDiagramRepository, type KeyValueStorage } from './diagramRepository';
import { createCachedStorage, hydrateStorage, isDocumentKey, MIGRATED_KEY, type AsyncKeyValueBackend, type StorageChannel } from './indexedDbStorage';

function memoryBackend(initial: Array<[string, string]> = [], options: { failWrites?: boolean } = {}) {
  const data = new Map(initial);
  const backend: AsyncKeyValueBackend = {
    loadAll: async () => [...data.entries()],
    put: async (key, value) => {
      if (options.failWrites) throw new Error('lleno');
      data.set(key, value);
    },
    remove: async (key) => {
      if (options.failWrites) throw new Error('lleno');
      data.delete(key);
    },
  };
  return { data, backend };
}

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('almacenamiento en IndexedDB', () => {
  it('la primera vez copia los diagramas y proyectos de localStorage, no las preferencias', async () => {
    const { data, backend } = memoryBackend();
    const legacy: Array<[string, string]> = [
      ['trazo.diagrams', '[]'],
      ['trazo.diagram.d1', '{"id":"d1"}'],
      ['trazo.projects', '[]'],
      ['trazo.lastOpened', 'd1'],
      ['trazo.ui.theme', 'dark'],
      ['otra.app', 'x'],
    ];
    const { storage, migrated } = await hydrateStorage(backend, legacy);
    expect(migrated).toBe(4);
    expect(storage.getItem('trazo.diagram.d1')).toBe('{"id":"d1"}');
    expect(storage.getItem('trazo.ui.theme')).toBeNull();
    expect(data.has(MIGRATED_KEY)).toBe(true);
    expect(data.get('trazo.lastOpened')).toBe('d1');
  });

  it('no vuelve a migrar: lo borrado en IndexedDB no reaparece desde localStorage', async () => {
    const { backend } = memoryBackend([[MIGRATED_KEY, '2026-01-01T00:00:00.000Z']]);
    const { storage, migrated } = await hydrateStorage(backend, [['trazo.diagram.viejo', '{}']]);
    expect(migrated).toBe(0);
    expect(storage.getItem('trazo.diagram.viejo')).toBeNull();
  });

  it('si IndexedDB ya tiene una clave, manda IndexedDB', async () => {
    const { backend } = memoryBackend([['trazo.lastOpened', 'nuevo']]);
    const { storage } = await hydrateStorage(backend, [['trazo.lastOpened', 'viejo']]);
    expect(storage.getItem('trazo.lastOpened')).toBe('nuevo');
  });

  it('lee de memoria al instante y escribe en IndexedDB en orden', async () => {
    const { data, backend } = memoryBackend();
    const storage = createCachedStorage(new Map(), backend);
    storage.setItem('trazo.diagram.a', '1');
    storage.setItem('trazo.diagram.a', '2');
    storage.setItem('trazo.diagram.b', '3');
    storage.removeItem('trazo.diagram.b');
    expect(storage.getItem('trazo.diagram.a')).toBe('2');
    await storage.flush();
    expect([...data.entries()]).toEqual([['trazo.diagram.a', '2']]);
  });

  it('si una escritura falla, la guarda en la reserva y avisa', async () => {
    const { backend } = memoryBackend([], { failWrites: true });
    const fallback = memoryStorage();
    const errors: unknown[] = [];
    const storage = createCachedStorage(new Map(), backend, { fallback, onWriteError: (error) => errors.push(error) });
    storage.setItem('trazo.diagram.a', '1');
    await storage.flush();
    expect(fallback.data.get('trazo.diagram.a')).toBe('1');
    expect(errors).toHaveLength(1);
    // La siguiente escritura sigue intentándose (la fila no se rompe).
    storage.setItem('trazo.diagram.b', '2');
    await storage.flush();
    expect(fallback.data.get('trazo.diagram.b')).toBe('2');
  });

  it('las demás pestañas ven los cambios', async () => {
    const handlers: Array<(change: { key: string; value: string | null }) => void> = [];
    const channel = (): StorageChannel => {
      let own: ((change: { key: string; value: string | null }) => void) | null = null;
      return {
        post: (change) => handlers.filter((handler) => handler !== own).forEach((handler) => handler(change)),
        listen: (handler) => {
          own = handler;
          handlers.push(handler);
        },
      };
    };
    const shared = memoryBackend();
    const tabA = createCachedStorage(new Map(), shared.backend, { channel: channel() });
    const tabB = createCachedStorage(new Map(), shared.backend, { channel: channel() });
    tabA.setItem('trazo.lastOpened', 'd9');
    expect(tabB.getItem('trazo.lastOpened')).toBe('d9');
    tabA.removeItem('trazo.lastOpened');
    expect(tabB.getItem('trazo.lastOpened')).toBeNull();
  });

  it('el repositorio de diagramas funciona igual encima', async () => {
    const { backend } = memoryBackend();
    const { storage } = await hydrateStorage(backend, []);
    const repository = createDiagramRepository(storage);
    expect(repository.list()).toEqual([]);
    repository.setLastOpened('x');
    expect(repository.lastOpenedId()).toBe('x');
  });

  it('distingue documentos de preferencias', () => {
    expect(isDocumentKey('trazo.diagram.abc')).toBe(true);
    expect(isDocumentKey('trazo.activeProjectId')).toBe(true);
    expect(isDocumentKey('trazo.grid')).toBe(false);
  });
});
