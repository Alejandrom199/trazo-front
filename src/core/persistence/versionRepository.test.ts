import { describe, expect, it } from 'vitest';
import { addNode, atFrame, createEmptyDiagram, diffDiagrams, diffSize, startFrames, updateFrame, type Diagram, type DiagramNode } from '@/core/model';
import { createDiagramRepository, type KeyValueStorage } from './diagramRepository';
import { AUTO_INTERVAL_MS, createVersionRepository, MAX_AUTO_VERSIONS, versionsKey } from './versionRepository';

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value), removeItem: (key) => void data.delete(key) };
}

const node = (id: string, label: string, x = 0): DiagramNode => ({
  id,
  artifactType: 'state',
  label,
  position: { x, y: 0 },
  size: { width: 120, height: 50 },
  parentId: null,
  props: {},
  notes: '',
  locked: false,
});

function setup() {
  let clock = new Date('2026-12-01T10:00:00Z');
  let sequence = 0;
  const storage = memoryStorage();
  const versions = createVersionRepository(storage, () => clock, () => `v${++sequence}`);
  const advance = (ms: number) => (clock = new Date(clock.getTime() + ms));
  const base: Diagram = addNode(createEmptyDiagram({ diagramType: 'state', name: 'Puerta' }, clock), node('a', 'Abierta'));
  return { storage, versions, advance, base };
}

describe('versiones de un diagrama', () => {
  it('guarda versiones con nombre y las lista de la más reciente a la más vieja', () => {
    const { versions, advance, base } = setup();
    versions.save(base, ' Entrega 1 ');
    advance(1000);
    versions.save(addNode(base, node('b', 'Cerrada')), 'Entrega 2');
    const list = versions.list(base.id);
    expect(list.map((entry) => entry.name)).toEqual(['Entrega 2', 'Entrega 1']);
    expect(list[0]?.diagram.nodes).toHaveLength(2);
  });

  it('la automática espera el intervalo y solo se toma si hubo cambios', () => {
    const { versions, advance, base } = setup();
    expect(versions.autoSave(base)).not.toBeNull(); // la primera, siempre
    advance(60_000);
    expect(versions.autoSave(addNode(base, node('b', 'Cerrada')))).toBeNull(); // muy pronto
    advance(AUTO_INTERVAL_MS);
    expect(versions.autoSave({ ...base, updatedAt: 'otra fecha' })).toBeNull(); // sin cambios de contenido
    expect(versions.autoSave(addNode(base, node('b', 'Cerrada')))?.auto).toBe(true);
    expect(versions.list(base.id)).toHaveLength(2);
  });

  it('la automática nota un cambio en cualquier cuadro, pero no pasar de uno a otro', () => {
    const { versions, advance, base } = setup();
    const framed = startFrames(base, 'comparison');
    const [asIs] = framed.frames;
    versions.autoSave(framed);
    advance(AUTO_INTERVAL_MS);
    versions.autoSave(atFrame(framed, asIs!.id));
    expect(versions.list(base.id)).toHaveLength(1);
    versions.autoSave(updateFrame(framed, asIs!.id, { note: 'Hoy' }));
    expect(versions.list(base.id)).toHaveLength(2);
  });

  it('descarta las automáticas más viejas, nunca las que tienen nombre', () => {
    const { versions, advance, base } = setup();
    versions.save(base, 'Importante');
    for (let index = 0; index < MAX_AUTO_VERSIONS + 5; index += 1) {
      advance(1000);
      versions.save(addNode(base, node(`n${index}`, `N${index}`)), '', true);
    }
    const list = versions.list(base.id);
    expect(list.filter((entry) => entry.auto)).toHaveLength(MAX_AUTO_VERSIONS);
    expect(list.some((entry) => entry.name === 'Importante')).toBe(true);
  });

  it('renombrar una automática la conserva; borrar la quita; sin versiones no queda la clave', () => {
    const { storage, versions, base } = setup();
    const auto = versions.save(base, '', true);
    versions.rename(base.id, auto.id, 'Guardada');
    expect(versions.list(base.id)[0]).toMatchObject({ name: 'Guardada', auto: false });
    versions.remove(base.id, auto.id);
    expect(versions.list(base.id)).toEqual([]);
    expect(storage.data.has(versionsKey(base.id))).toBe(false);
  });

  it('al borrar el diagrama se van sus versiones', () => {
    const { storage, versions, base } = setup();
    const repository = createDiagramRepository(storage);
    repository.save(base);
    versions.save(base, 'Uno');
    repository.remove(base.id);
    expect(versions.list(base.id)).toEqual([]);
  });

  it('ignora datos corruptos en lugar de romper', () => {
    const { storage, versions, base } = setup();
    storage.setItem(versionsKey(base.id), '{no es json');
    expect(versions.list(base.id)).toEqual([]);
    storage.setItem(versionsKey(base.id), JSON.stringify([{ id: 'x', createdAt: 'hoy', diagram: { basura: true } }]));
    expect(versions.list(base.id)).toEqual([]);
  });
});

describe('comparar versiones', () => {
  it('separa agregados, quitados, cambiados y movidos', () => {
    const { base } = setup();
    const before = addNode(addNode(base, node('b', 'Cerrada')), node('c', 'Trabada'));
    const after: Diagram = {
      ...before,
      name: 'Puerta 2',
      nodes: [node('a', 'Abierta del todo'), node('b', 'Cerrada', 300), node('d', 'Rota')],
    };
    const diff = diffDiagrams(before, after);
    expect(diff.addedNodes.map((entry) => entry.id)).toEqual(['d']);
    expect(diff.removedNodes.map((entry) => entry.id)).toEqual(['c']);
    expect(diff.changedNodes.map((entry) => [entry.after.id, entry.fields])).toEqual([['a', ['nombre']]]);
    expect(diff.movedNodes.map((entry) => entry.id)).toEqual(['b']);
    expect(diff.renamed).toBe(true);
    expect(diffSize(diff)).toBe(5);
    expect(diffSize(diffDiagrams(after, after))).toBe(0);
  });
});
