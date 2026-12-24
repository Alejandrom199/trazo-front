import { describe, expect, it } from 'vitest';
import { createEmptyDiagram, updateNode, type Diagram, type DiagramNode, type Position } from '@/core/model';
import { registerDiagramModules } from '@/diagrams';
import { FreeArtifact as F } from '@/diagrams/free/artifactTypes';
import { alignedPosition, alignmentOf, keepAlignment } from './attachmentAlignment';
import { createNode } from './nodeFactory';
import { createRegistry } from './registry';

const registry = createRegistry();
registerDiagramModules(registry);
const free = registry.get('free');

const host: DiagramNode = { ...createNode({ artifactType: F.rectangle, kind: free.nodeKinds[F.rectangle]!, position: { x: 50, y: 50 }, parentId: null }), id: 'host', size: { width: 200, height: 100 } };
const equationAt = (position: Position): DiagramNode => ({ ...createNode({ artifactType: F.equation, kind: free.nodeKinds[F.equation]!, position, parentId: 'host' }), id: 'eq', size: { width: 40, height: 20 } });
const diagramWith = (position: Position): Diagram => ({ ...createEmptyDiagram({ diagramType: 'free', name: 'x' }), nodes: [host, equationAt(position)] });
const positionAfter = (before: Diagram, id: string, size: DiagramNode['size']) => keepAlignment(free, before, updateNode(before, id, { size })).nodes[1]!.position;

describe('alineación de lo enlazado dentro de su figura', () => {
  it('coloca la caja en cada lado, con aire, y reconoce dónde está', () => {
    const position = alignedPosition(host.size, { width: 40, height: 20 }, { horizontal: 'right', vertical: 'top' });
    expect(position).toEqual({ x: 152, y: 8 });
    expect(alignmentOf(host, equationAt(position))).toEqual({ horizontal: 'right', vertical: 'top' });
    expect(alignmentOf(host, equationAt({ x: 80, y: 23 }))).toEqual({ horizontal: 'center', vertical: null });
  });

  it('Dado algo centrado, Entonces sigue centrado al cambiar de tamaño la figura o lo enlazado', () => {
    expect(positionAfter(diagramWith({ x: 80, y: 40 }), 'host', { width: 300, height: 200 })).toEqual({ x: 130, y: 90 });
    expect(positionAfter(diagramWith({ x: 80, y: 40 }), 'eq', { width: 100, height: 60 })).toEqual({ x: 50, y: 20 });
  });

  it('Dado algo puesto a mano, Entonces no se mueve en ese eje', () => {
    expect(positionAfter(diagramWith({ x: 23, y: 40 }), 'host', { width: 300, height: 200 })).toEqual({ x: 23, y: 90 });
    const before = diagramWith({ x: 23, y: 23 });
    const after = updateNode(before, 'host', { size: { width: 300, height: 200 } });
    expect(keepAlignment(free, before, after)).toBe(after);
  });
});
