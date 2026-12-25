import {
  addEdge, addNode, createLooseEnd, isEquationLabel, isLooseEnd, LABEL_OFFSET_KEY, readEdgeSide, updateEdge, withEdgeSide, withEdgeSides, withLabelFormat, withoutUnusedLooseEnds,
  type Diagram, type DiagramEdge, type EdgeEnd, type Position,
} from '@/core/model';
import { originOf, type DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { createId } from '@/core/utils/id';
import { connectionPath, endAnchor, nodeRect } from './connectionPath';
import { acceptsWaypoints } from './edgeActions';
import { distance, nearestLeg, nearestOnSegment, type EdgePath } from './edgePath';
import { allowsLooseEnds } from './looseEndActions';

/**
 * Dividir una flecha en dos tramos: cada uno es una flecha con su propio texto, tipo y
 * color. Los une un punto que se arrastra, que es una punta suelta compartida por los
 * dos: si se borra un tramo, el otro queda con su punta suelta.
 */

/** Una conexión con significado en su notación no se divide: serían dos a medias y el modelo perdería la relación. */
export const canSplitEdge = (module: DiagramModule, edge: DiagramEdge): boolean =>
  allowsLooseEnds(module) && !isNotationEdge(module, edge) && acceptsWaypoints(module, edge.artifactType);

/** En el diagrama libre ninguna lo es; en los demás, todas menos las generales. */
const isNotationEdge = (module: DiagramModule, edge: DiagramEdge): boolean => module.diagramType !== 'free' && originOf(module, edge.artifactType).title === null;

/** El clic cae a pocos píxeles de la línea; más lejos es que el recorrido solo se conoce aproximado (una curva). */
const NEAR_LINE = 12;

/** Divide la flecha en el punto de su línea más cercano a `point`. Su texto se queda en el tramo donde estaba. */
export function splitEdge(module: DiagramModule, diagram: Diagram, edgeId: string, point: Position): { diagram: Diagram; firstId: string; secondId: string } | null {
  const edge = diagram.edges.find((candidate) => candidate.id === edgeId);
  const source = diagram.nodes.find((node) => node.id === edge?.sourceId);
  const target = diagram.nodes.find((node) => node.id === edge?.targetId);
  if (!edge || !source || !target || !canSplitEdge(module, edge)) return null;

  const path = connectionPath(diagram, module, edge, nodeRect(diagram, source), nodeRect(diagram, target));
  const index = nearestLeg(path.legs, point);
  const cut = cutAt(path, index, point);
  const joint = createLooseEnd(createId(), cut.point);

  const { [LABEL_OFFSET_KEY]: _offset, ...props } = edge.props;
  const written = { label: edge.label, guard: edge.guard };
  const blank = { label: '', guard: null };
  const propsOf = (hasText: boolean) => (hasText ? props : withLabelFormat(props, 'text'));
  const second: DiagramEdge = {
    ...edge,
    ...(cut.pastMiddle ? blank : written),
    id: createId(),
    sourceId: joint.id,
    waypoints: edge.waypoints.slice(index),
    props: withEdgeSide(propsOf(!cut.pastMiddle), 'source', null),
  };
  const shortened = updateEdge(addNode(diagram, joint), edge.id, {
    ...(cut.pastMiddle ? written : blank),
    targetId: joint.id,
    waypoints: edge.waypoints.slice(0, index),
    props: withEdgeSide(propsOf(cut.pastMiddle), 'target', null),
  });
  return { diagram: addEdge(shortened, second), firstId: edge.id, secondId: second.id };
}

/** Los dos tramos que une un nodo, en orden: el que llega y el que sale. null si no es un punto de unión. */
export function segmentsAt(diagram: Diagram, nodeId: string): [DiagramEdge, DiagramEdge] | null {
  const node = diagram.nodes.find((candidate) => candidate.id === nodeId);
  if (!node || !isLooseEnd(node)) return null;
  const segments = diagram.edges.filter((edge) => edge.sourceId === nodeId || edge.targetId === nodeId);
  const [first, second] = segments[0]?.targetId === nodeId ? segments : segments.reverse();
  return segments.length === 2 && first && second ? [first, second] : null;
}

/**
 * Dónde queda el punto de unión para que los dos tramos sean una sola recta: el sitio más
 * cercano a `point` en la línea entre lo que hay a cada lado (un vértice o la figura).
 */
export function straightJointSpot(module: DiagramModule, diagram: Diagram, jointId: string, point: Position): Position {
  const [from, to] = (segmentsAt(diagram, jointId) ?? []).map((edge) =>
    edge.targetId === jointId ? (edge.waypoints.at(-1) ?? endAnchor(module, diagram, edge, 'source')) : (edge.waypoints[0] ?? endAnchor(module, diagram, edge, 'target')),
  );
  return from && to ? nearestOnSegment(point, from, to) : point;
}

/** Lo mismo para un vértice: entre el vértice o la figura que tiene a cada lado. */
export function straightWaypointSpot(module: DiagramModule, diagram: Diagram, edge: DiagramEdge, index: number, point: Position): Position {
  const from = edge.waypoints[index - 1] ?? endAnchor(module, diagram, edge, 'source');
  const to = edge.waypoints[index + 1] ?? endAnchor(module, diagram, edge, 'target');
  return from && to ? nearestOnSegment(point, from, to) : point;
}

/** El punto de unión que hay en un extremo de la flecha, o null. */
export function jointAt(diagram: Diagram, edge: DiagramEdge, end: EdgeEnd): string | null {
  const nodeId = end === 'source' ? edge.sourceId : edge.targetId;
  return segmentsAt(diagram, nodeId) ? nodeId : null;
}

/** Con qué otros tramos se puede volver a unir la flecha. */
export function segmentJoints(diagram: Diagram, edge: DiagramEdge): { jointId: string; label: string }[] {
  const joints = [
    { jointId: jointAt(diagram, edge, 'source'), label: 'Unir con el tramo anterior' },
    { jointId: jointAt(diagram, edge, 'target'), label: 'Unir con el tramo siguiente' },
  ];
  return joints.flatMap(({ jointId, label }) => (jointId ? [{ jointId, label }] : []));
}

/**
 * Vuelve a unir los dos tramos en una sola flecha: la primera, que conserva su tipo, su
 * color y su texto (o toma el de la segunda si no tiene). El punto de unión desaparece.
 */
export function joinSegments(module: DiagramModule, diagram: Diagram, jointId: string): { diagram: Diagram; edgeId: string } | null {
  const segments = segmentsAt(diagram, jointId);
  if (!segments) return null;
  const [first, second] = segments;
  // Un tramo se pudo invertir: del segundo interesa su otro extremo, sea origen o destino.
  const farEnd: EdgeEnd = second.sourceId === jointId ? 'target' : 'source';
  const nearEnd: EdgeEnd = first.targetId === jointId ? 'target' : 'source';
  const farId = farEnd === 'target' ? second.targetId : second.sourceId;
  const beyond = farEnd === 'target' ? second.waypoints : [...second.waypoints].reverse();
  const sourceId = nearEnd === 'target' ? first.sourceId : farId;
  const targetId = nearEnd === 'target' ? farId : first.targetId;
  const rest = { ...diagram, edges: diagram.edges.filter((edge) => edge !== first && edge !== second) };
  if (!module.resolveConnection(rest, sourceId, targetId).allowed) return null;

  const textOwner = first.label || first.guard ? first : second;
  const { [LABEL_OFFSET_KEY]: _offset, ...props } = first.props;
  const format = isEquationLabel(textOwner) ? 'equation' : 'text';
  const farSide = readEdgeSide(second, farEnd);
  const merged = updateEdge({ ...diagram, edges: diagram.edges.filter((edge) => edge !== second) }, first.id, {
    sourceId,
    targetId,
    label: textOwner.label,
    guard: textOwner.guard,
    waypoints: nearEnd === 'target' ? [...first.waypoints, ...beyond] : [...[...beyond].reverse(), ...first.waypoints],
    props: withEdgeSides(withLabelFormat(props, format), {
      source: nearEnd === 'target' ? readEdgeSide(first, 'source') : farSide,
      target: nearEnd === 'target' ? farSide : readEdgeSide(first, 'target'),
    }),
  });
  return { diagram: withoutUnusedLooseEnds(merged), edgeId: first.id };
}

/** Divide la flecha en ese punto y deja elegido el primer tramo. Un paso de deshacer. */
export function splitAt(module: DiagramModule, edgeId: string, point: Position): void {
  const { diagram, applyChange, setSelection } = useDiagramStore.getState();
  const split = diagram && splitEdge(module, diagram, edgeId, point);
  if (!split) return;
  applyChange(() => split.diagram);
  setSelection({ nodeIds: [], edgeIds: [split.firstId] });
}

/** Une los dos tramos que se juntan en ese punto y deja elegida la flecha. Un paso de deshacer. */
export function joinAt(module: DiagramModule, jointId: string): void {
  const { diagram, applyChange, setSelection } = useDiagramStore.getState();
  const joined = diagram && joinSegments(module, diagram, jointId);
  if (!joined) return;
  applyChange(() => joined.diagram);
  setSelection({ nodeIds: [], edgeIds: [joined.edgeId] });
}

/** Por dónde se corta la línea en su tramo `leg`, y si eso queda pasada la mitad, donde va el texto. */
function cutAt(path: EdgePath, leg: number, point: Position): { point: Position; pastMiddle: boolean } {
  const lengthOf = (points: Position[]) => points.slice(1).reduce((total, next, index) => total + distance(points[index]!, next), 0);
  const total = path.legs.reduce((sum, points) => sum + lengthOf(points), 0);
  let walked = path.legs.slice(0, leg).reduce((sum, points) => sum + lengthOf(points), 0);
  let nearest = { point, gap: Infinity, length: walked };
  const line = path.legs[leg] ?? [];
  line.slice(1).forEach((to, index) => {
    const from = line[index]!;
    const projected = nearestOnSegment(point, from, to);
    const gap = distance(projected, point);
    if (gap < nearest.gap) nearest = { point: projected, gap, length: walked + distance(from, projected) };
    walked += distance(from, to);
  });
  return { point: nearest.gap <= NEAR_LINE ? nearest.point : point, pastMiddle: nearest.length >= total / 2 };
}
