import { beforeEach, describe, expect, it } from 'vitest';
import { startFrames, type DiagramNode } from '@/core/model';
import { useDiagramStore } from './diagramStore';

function node(id: string): DiagramNode {
  return {
    id,
    artifactType: 'action',
    label: id,
    position: { x: 0, y: 0 },
    size: { width: 100, height: 50 },
    parentId: null,
    props: {},
    notes: '',
    locked: false,
  };
}

const store = () => useDiagramStore.getState();
const nodeIds = () => store().diagram?.nodes.map((n) => n.id);

describe('historial de deshacer/rehacer', () => {
  beforeEach(() => store().newDiagram({ diagramType: 'activity', name: 'test' }));

  it('Dado un nodo agregado, Entonces deshacer lo quita y rehacer lo devuelve', () => {
    store().addNode(node('a'));

    store().undo();
    expect(nodeIds()).toEqual([]);

    store().redo();
    expect(nodeIds()).toEqual(['a']);
  });

  it('Dado un arrastre (checkpoint + varios movimientos), Entonces se deshace en un solo paso', () => {
    store().addNode(node('a'));
    store().checkpoint();
    store().moveNodes([{ id: 'a', position: { x: 10, y: 0 } }]);
    store().moveNodes([{ id: 'a', position: { x: 20, y: 0 } }]);

    store().undo();

    expect(store().diagram?.nodes[0]?.position).toEqual({ x: 0, y: 0 });
  });

  it('Dado un cambio nuevo tras deshacer, Entonces ya no se puede rehacer', () => {
    store().addNode(node('a'));
    store().undo();

    store().addNode(node('b'));

    expect(store().future).toEqual([]);
  });

  it('Dada una etiqueta igual a la actual, Entonces no crea un paso de deshacer', () => {
    store().addNode(node('a'));
    const steps = store().past.length;

    store().setNodeLabel('a', 'a');

    expect(store().past).toHaveLength(steps);
  });

  it('Dado un nodo bloqueado desde propiedades, Entonces deshacer lo desbloquea', () => {
    store().addNode(node('a'));
    store().updateNode('a', { locked: true });
    expect(store().diagram?.nodes[0]?.locked).toBe(true);

    store().undo();

    expect(store().diagram?.nodes[0]?.locked).toBe(false);
  });

  it('Dado un cambio de propiedades sin diferencias, Entonces no crea un paso de deshacer', () => {
    store().addNode(node('a'));
    const steps = store().past.length;

    store().updateNode('a', { locked: false, size: { width: 100, height: 50 } });

    expect(store().past).toHaveLength(steps);
  });

  it('Dados varios nodos bloqueados a la vez, Entonces un solo deshacer los desbloquea todos', () => {
    store().addNode(node('a'));
    store().addNode(node('b'));

    store().updateNodes([{ id: 'a', patch: { locked: true } }, { id: 'b', patch: { locked: true } }]);
    expect(store().diagram?.nodes.every((n) => n.locked)).toBe(true);

    store().undo();
    expect(store().diagram?.nodes.some((n) => n.locked)).toBe(false);
  });

  it('Dado un cambio en bloque sin diferencias, Entonces no crea un paso de deshacer', () => {
    store().addNode(node('a'));
    const before = store().past.length;

    store().updateNodes([{ id: 'a', patch: { locked: false } }]);

    expect(store().past.length).toBe(before);
  });

  it('Dado un cambio de cuadro, Entonces no es un paso de deshacer ni cambia la fecha, y suelta lo que ya no está', () => {
    store().addNode(node('a'));
    store().applyChange((diagram) => startFrames(diagram, 'comparison'));
    store().addNode(node('b'));
    store().setSelection({ nodeIds: ['a', 'b'], edgeIds: [] });
    const { updatedAt, frames } = store().diagram!;

    store().showFrame(frames[0]!.id);
    expect(nodeIds()).toEqual(['a']);
    expect(store().selection.nodeIds).toEqual(['a']);
    expect(store().diagram!.updatedAt).toBe(updatedAt);

    // Deshacer vuelve a lo último que se cambió: agregar «b» en TO BE.
    store().undo();
    expect(store().diagram!.frames[1]!.content).toBeNull();
    expect(nodeIds()).toEqual(['a']);
  });

  it('Dado un diagrama nuevo, Entonces el historial empieza vacío', () => {
    store().addNode(node('a'));

    store().newDiagram({ diagramType: 'activity', name: 'otro' });

    expect(store().past).toEqual([]);
    expect(store().future).toEqual([]);
  });
});
