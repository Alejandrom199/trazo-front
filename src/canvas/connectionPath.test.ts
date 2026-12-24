import { describe, expect, it } from 'vitest';
import { createEmptyDiagram, withEdgeSide, type Diagram, type DiagramEdge, type DiagramNode, type EdgeRouting, type EdgeSide } from '@/core/model';
import { createNode, createRegistry } from '@/core/registry';
import { registerDiagramModules } from '@/diagrams';
import { FreeArtifact as F } from '@/diagrams/free/artifactTypes';
import { buildHorizontalPath, connectionPath, SELF_LOOP_WIDTH } from './connectionPath';
import { addLooseEdge, moveEndToNode } from './looseEndActions';

const lifeline = (x: number) => ({ x, y: 0, width: 100, height: 400 });

describe('buildHorizontalPath', () => {
  it('Dado un mensaje hacia la derecha, Entonces va recto de línea central a línea central a su altura', () => {
    const path = buildHorizontalPath(lifeline(0), lifeline(300), 120, { self: false, sourceInset: 0, targetInset: 0 });

    expect(path.d).toBe('M50,120 L350,120');
    expect(path.label).toEqual({ x: 200, y: 120 });
    expect(path.legs).toEqual([]);
  });

  it('Dado un mensaje hacia la izquierda con activaciones, Entonces sale y llega a sus bordes', () => {
    const path = buildHorizontalPath(lifeline(300), lifeline(0), 120, { self: false, sourceInset: 7, targetInset: 7 });

    expect(path.d).toBe('M343,120 L57,120');
  });

  it('Dado un mensaje a sí mismo, Entonces sale a la derecha, baja y vuelve', () => {
    const path = buildHorizontalPath(lifeline(0), lifeline(0), 100, { self: true, sourceInset: 0, targetInset: 0 });

    expect(path.d).toBe(`M50,100 L${50 + SELF_LOOP_WIDTH},100 L${50 + SELF_LOOP_WIDTH},124 L50,124`);
  });
});

describe('flechas que llegan al mismo punto de conexión', () => {
  const registry = createRegistry();
  registerDiagramModules(registry);
  const free = registry.get('free');
  const size = { width: 100, height: 100 };

  const circle = (id: string, x: number, y: number): DiagramNode => ({
    ...createNode({ artifactType: F.circle, kind: free.nodeKinds[F.circle]!, position: { x, y }, parentId: null }),
    id,
    size,
  });
  const base: Diagram = {
    ...createEmptyDiagram({ diagramType: 'free', name: 'x' }),
    nodes: [circle('arriba', 0, 0), circle('abajo', 0, 400), circle('destino', 400, 200)],
  };
  const arrow = (sourceId: string, side: EdgeSide | null, routing: EdgeRouting = 'straight'): DiagramEdge => {
    const { diagram, edgeId } = addLooseEdge(free, base, sourceId, { x: 300, y: 300 }, (type) => type)!;
    const edge = moveEndToNode(free, diagram, edgeId, 'target', 'destino').edges[0]!;
    return { ...edge, id: sourceId, routing, waypoints: [], props: withEdgeSide(edge.props, 'target', side) };
  };
  const pathsOf = (edges: DiagramEdge[]) => {
    const box = (id: string) => ({ ...base.nodes.find((node) => node.id === id)!.position, ...size });
    return edges.map((edge) => connectionPath({ ...base, edges }, free, edge, box(edge.sourceId), box(edge.targetId)).d);
  };
  /** El tramo final común: de la unión a la punta, en perpendicular al lado izquierdo. */
  const SHARED_STEM = 'L388,250 L400,250';

  it('Dadas dos rectas al mismo punto, Entonces entran por el mismo tramo y sus puntas coinciden', () => {
    for (const d of pathsOf([arrow('arriba', 'left'), arrow('abajo', 'left')])) expect(d.endsWith(SHARED_STEM)).toBe(true);
  });

  it('Dada una curva con vértices que comparte punto, Entonces también acaba en el tramo común', () => {
    const curved = { ...arrow('abajo', 'left', 'curved'), waypoints: [{ x: 200, y: 450 }] };
    expect(pathsOf([arrow('arriba', 'left'), curved])[1]).toMatch(/388,250 L400,250$/);
  });

  it('Dada una ortogonal automática que acaba en ese punto, Entonces la recta se une a ella', () => {
    const automatic = { ...arrow('abajo', null, 'orthogonal'), waypoints: [{ x: 200, y: 300 }] };
    expect(pathsOf([arrow('arriba', 'left'), automatic])[0]!.endsWith(SHARED_STEM)).toBe(true);
  });

  it('Dada una sola flecha, o dos en puntos distintos, Entonces cada una llega directa', () => {
    expect(pathsOf([arrow('arriba', 'left')])[0]).not.toContain('388,250');
    expect(pathsOf([arrow('arriba', 'left'), arrow('abajo', 'bottom')])[0]).not.toContain('388,250');
  });
});
