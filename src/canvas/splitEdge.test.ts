import { describe, expect, it } from 'vitest';
import { createEmptyDiagram, isEquationLabel, isLooseEnd, removeElements, updateEdge, type Diagram, type DiagramNode, type EdgePatch } from '@/core/model';
import { createNode, createRegistry } from '@/core/registry';
import { registerDiagramModules } from '@/diagrams';
import { FreeArtifact as F } from '@/diagrams/free/artifactTypes';
import { moveLooseEnd, newEdge } from './looseEndActions';
import { canSplitEdge, joinSegments, segmentJoints, segmentsAt, splitEdge, straightJointSpot, straightWaypointSpot } from './splitEdge';

const registry = createRegistry();
registerDiagramModules(registry);
const free = registry.get('free');

const circle = (id: string, x: number): DiagramNode => ({
  ...createNode({ artifactType: F.circle, kind: free.nodeKinds[F.circle]!, position: { x, y: 0 }, parentId: null }),
  id,
  size: { width: 100, height: 100 },
});
/** A y B a la misma altura, unidos por una flecha recta de x=100 a x=500. */
const joined = (patch: EdgePatch = {}): Diagram => {
  const nodes = { ...createEmptyDiagram({ diagramType: 'free', name: 'x' }), nodes: [circle('a', 0), circle('b', 500)] };
  const edge = { ...newEdge(free, nodes, F.arrow, 'a', 'b', { source: 'right', target: 'left' }), id: 'e', routing: 'straight' as const };
  return updateEdge({ ...nodes, edges: [edge] }, 'e', patch);
};
const split = (diagram: Diagram, x: number, y = 50) => {
  const result = splitEdge(free, diagram, 'e', { x, y })!;
  const edge = (id: string) => result.diagram.edges.find((candidate) => candidate.id === id)!;
  return { ...result, first: edge(result.firstId), second: edge(result.secondId), joint: result.diagram.nodes.find(isLooseEnd)! };
};

describe('dividir una flecha en dos tramos', () => {
  it('se corta en la línea, aunque el clic caiga al lado, y cada tramo conserva su extremo y su estilo', () => {
    const { first, second, joint } = split(joined({ props: { sourceSide: 'right', targetSide: 'left', color: 'blue' } }), 250, 56);
    expect(joint.position).toEqual({ x: 242, y: 42 });
    expect(first).toMatchObject({ sourceId: 'a', targetId: joint.id, artifactType: F.arrow, routing: 'straight', props: { sourceSide: 'right', color: 'blue' } });
    expect(second).toMatchObject({ sourceId: joint.id, targetId: 'b', artifactType: F.arrow, routing: 'straight', props: { targetSide: 'left', color: 'blue' } });
    expect(first.props).not.toHaveProperty('targetSide');
    expect(second.props).not.toHaveProperty('sourceSide');
  });

  it('el texto se queda en el tramo donde estaba, y el otro nace en blanco', () => {
    const written = joined({ label: 'a_A', props: { labelFormat: 'equation', labelOffset: { x: 5, y: 5 } } });
    const late = split(written, 400);
    expect([late.first.label, late.second.label]).toEqual(['a_A', '']);
    expect([isEquationLabel(late.first), isEquationLabel(late.second)]).toEqual([true, false]);
    expect(late.first.props).not.toHaveProperty('labelOffset');
    const early = split(written, 200);
    expect([early.first.label, early.second.label]).toEqual(['', 'a_A']);
  });

  it('los vértices se reparten entre los tramos', () => {
    const { first, second } = split(joined({ waypoints: [{ x: 200, y: 200 }, { x: 400, y: 200 }] }), 300, 200);
    expect(first.waypoints).toEqual([{ x: 200, y: 200 }]);
    expect(second.waypoints).toEqual([{ x: 400, y: 200 }]);
  });

  it('mover la unión mueve un solo punto, que comparten los dos', () => {
    const { diagram, joint } = split(joined(), 300);
    const moved = moveLooseEnd(diagram, joint.id, { x: 300, y: 200 });
    expect(moved.nodes.find((node) => node.id === joint.id)!.position).toEqual({ x: 292, y: 192 });
    expect(moved.edges).toEqual(diagram.edges);
  });

  it('Dado que se borra un tramo, Entonces el otro queda con la punta suelta', () => {
    const { diagram, joint, secondId } = split(joined(), 300);
    const left = removeElements(diagram, { nodeIds: [], edgeIds: [secondId] });
    expect(left.edges).toHaveLength(1);
    expect(left.nodes.some((node) => node.id === joint.id)).toBe(true);
    expect(segmentsAt(left, joint.id)).toBeNull();
  });

  it('se dividen las flechas del diagrama libre y las generales, pero no los mensajes horizontales ni las de una notación', () => {
    const edge = joined().edges[0]!;
    expect(canSplitEdge(free, edge)).toBe(true);
    const horizontal = Object.entries(free.edgeKinds).find(([, kind]) => kind.layout === 'horizontal')![0];
    expect(canSplitEdge(free, { ...edge, artifactType: horizontal })).toBe(false);
    expect(canSplitEdge(registry.get('class'), edge)).toBe(true);
    expect(canSplitEdge(registry.get('class'), { ...edge, artifactType: 'association' })).toBe(false);
  });
});

describe('enderezar con Shift', () => {
  /** B se bajó 300 px después de dividir la flecha en x=300. */
  const crooked = (props: Record<string, unknown>) => {
    const { diagram, joint } = split(joined({ props }), 300);
    const moved = { ...diagram, nodes: diagram.nodes.map((node) => (node.id === 'b' ? { ...node, position: { x: 500, y: 300 } } : node)) };
    return { moved, jointId: joint.id };
  };

  it('Dada una figura que se movió, Entonces la unión cae en la recta entre los puntos fijados', () => {
    const { moved, jointId } = crooked({ sourceSide: 'right', targetSide: 'left' });
    // De (100, 50) a (500, 350).
    const spot = straightJointSpot(free, moved, jointId, { x: 300, y: 200 });
    expect(spot).toEqual({ x: 300, y: 200 });
    const aside = straightJointSpot(free, moved, jointId, { x: 300, y: 50 });
    expect((aside.y - 50) / (aside.x - 100)).toBeCloseTo(300 / 400);
  });

  it('con extremos automáticos la recta va de centro a centro', () => {
    const { moved, jointId } = crooked({});
    const spot = straightJointSpot(free, moved, jointId, { x: 300, y: 50 });
    expect((spot.y - 50) / (spot.x - 50)).toBeCloseTo(300 / 500);
  });

  it('un vértice se endereza entre los que tiene a cada lado', () => {
    const diagram = joined({ waypoints: [{ x: 200, y: 200 }, { x: 300, y: 90 }, { x: 400, y: 200 }] });
    expect(straightWaypointSpot(free, diagram, diagram.edges[0]!, 1, { x: 320, y: 90 })).toEqual({ x: 320, y: 200 });
  });
});

describe('volver a unir los tramos', () => {
  it('queda la flecha de antes, sin puntos sobrantes', () => {
    const original = joined({ label: 'pesa', waypoints: [{ x: 200, y: 200 }, { x: 400, y: 200 }] });
    const { diagram, joint } = split(original, 300, 200);
    const result = joinSegments(free, diagram, joint.id)!;
    expect(result.diagram.nodes).toEqual(original.nodes);
    expect(result.diagram.edges).toEqual(original.edges);
  });

  it('Dado un tramo que se invirtió, Entonces manda el sentido del otro', () => {
    const { diagram, joint, second } = split(joined(), 300);
    const reversed = updateEdge(diagram, second.id, { sourceId: 'b', targetId: joint.id, props: { sourceSide: 'left' } });
    const result = joinSegments(free, reversed, joint.id)!;
    expect(result.diagram.edges).toHaveLength(1);
    expect(result.diagram.edges[0]).toMatchObject({ sourceId: 'a', targetId: 'b', props: { sourceSide: 'right', targetSide: 'left' } });
  });

  it('con tres tramos, el del medio se puede unir con cada vecino', () => {
    const once = split(joined(), 300);
    const twice = splitEdge(free, once.diagram, once.secondId, { x: 400, y: 50 })!;
    const middle = twice.diagram.edges.find((edge) => edge.id === twice.firstId)!;
    expect(segmentJoints(twice.diagram, middle).map(({ label }) => label)).toEqual(['Unir con el tramo anterior', 'Unir con el tramo siguiente']);
  });
});
