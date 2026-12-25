import { describe, expect, it } from 'vitest';
import { copySelection, pasteClipboard } from './clipboard';
import { DEFAULT_EDGE_SHAPE, type Diagram, type DiagramNode } from './diagram';
import { hasEdgeLock, isEdgeFixed, setLocked } from './edgeLock';
import { createEmptyDiagram } from './factories';
import { removeElements } from './operations';

const node = (id: string): DiagramNode => ({
  id, artifactType: 'rectangle', label: id, position: { x: 0, y: 0 }, size: { width: 100, height: 50 }, parentId: null, props: {}, notes: '', locked: false,
});

const diagram: Diagram = {
  ...createEmptyDiagram({ diagramType: 'free', name: 'Prueba' }),
  nodes: [node('a'), node('b')],
  edges: [{ id: 'e', artifactType: 'arrow', sourceId: 'a', targetId: 'b', guard: null, label: 'paga', props: { labelOffset: { x: 5, y: 5 } }, ...DEFAULT_EDGE_SHAPE }],
};
const arrow = (of: Diagram) => of.edges[0]!;
const onlyEdge = { nodeIds: [], edgeIds: ['e'] };

describe('bloqueo de flechas', () => {
  it('Dada una flecha con candado, Entonces queda fija y conserva dónde está su texto', () => {
    const locked = setLocked(diagram, onlyEdge, true);
    expect(isEdgeFixed(locked, arrow(locked))).toBe(true);
    expect(arrow(locked).props).toMatchObject({ labelOffset: { x: 5, y: 5 } });
    expect(setLocked(locked, onlyEdge, false)).toEqual(diagram);
  });

  it('Dado un grupo bloqueado, Entonces la flecha entre sus figuras queda fija; con una sola bloqueada, no', () => {
    const both = setLocked(diagram, { nodeIds: ['a', 'b'], edgeIds: [] }, true);
    expect(isEdgeFixed(both, arrow(both))).toBe(true);
    expect(hasEdgeLock(arrow(both))).toBe(false);
    const one = setLocked(diagram, { nodeIds: ['a'], edgeIds: [] }, true);
    expect(isEdgeFixed(one, arrow(one))).toBe(false);
  });

  it('Dada una flecha con candado, Entonces no se borra sola, pero sí con la figura que une', () => {
    const locked = setLocked(diagram, onlyEdge, true);
    expect(removeElements(locked, onlyEdge).edges).toHaveLength(1);
    expect(removeElements(locked, { nodeIds: ['a'], edgeIds: [] }).edges).toHaveLength(0);
  });

  it('Dada una flecha con candado, Entonces su copia se pega desbloqueada', () => {
    const locked = setLocked(diagram, onlyEdge, true);
    const clipboard = copySelection(locked, { nodeIds: ['a', 'b'], edgeIds: ['e'] })!;
    let next = 0;
    const pasted = pasteClipboard(locked, clipboard, { createId: () => `n${(next += 1)}`, offset: { x: 20, y: 20 } });
    expect(pasted.edges.map(hasEdgeLock)).toEqual([false]);
  });
});
