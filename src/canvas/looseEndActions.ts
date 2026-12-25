import {
  absolutePosition, addEdge, addNode, createLooseEnd, DEFAULT_EDGE_SHAPE, findContainerAt, isInsideOf, isLooseEnd, LOOSE_END_TYPE, looseEndPosition, readEdgeSide, updateEdge, updateNode, withEdgeSide, withEdgeSides, withoutUnusedLooseEnds,
  type Diagram, type DiagramEdge, type DiagramNode, type EdgeEnd, type EdgePatch, type EdgeSide, type EdgeSides, type Position,
} from '@/core/model';
import { mergedHost, originOf, type DiagramModule } from '@/core/registry';
import { createId } from '@/core/utils/id';
import { connectionPointsOf } from './connectionPath';

/** Extremos de las flechas: dejarlos sueltos, moverlos y engancharlos a una figura o a uno de sus puntos. Funciones puras. */

export const allowsLooseEnds = (module: DiagramModule): boolean => module.nodeKinds[LOOSE_END_TYPE] !== undefined;

/**
 * Figura que hay en un punto para enganchar ahí una flecha que sale de `sourceId`. Lo que está
 * dentro de un contenedor va antes que él; en su sitio vacío, la flecha se une al contenedor (una
 * línea de vida, un servidor), salvo que salga de él o de algo que lleva dentro: ahí es sitio libre.
 */
export function connectableAt(module: DiagramModule, diagram: Diagram, point: Position, sourceId: string): DiagramNode | null {
  const source = diagram.nodes.find((node) => node.id === sourceId);
  const at = (accepts: (node: DiagramNode, isContainer: boolean) => boolean) =>
    findContainerAt(diagram, point, (node) => {
      const kind = module.nodeKinds[node.artifactType];
      return kind !== undefined && kind.connectable && !kind.gripOnly && !isLooseEnd(node) && !mergedHost(module, diagram, node) && accepts(node, kind.isContainer);
    });
  const holdsSource = (node: DiagramNode) => source !== undefined && (node.id === sourceId || isInsideOf(diagram, source, node.id));
  return at((_node, isContainer) => !isContainer) ?? at((node, isContainer) => isContainer && !holdsSource(node));
}

/** Dónde se engancha un extremo: una figura y, si se eligió, uno de sus puntos de conexión. */
export interface EdgeAnchor {
  nodeId: string;
  side: EdgeSide | null;
  /** Sitio exacto del punto elegido. */
  point?: Position;
}

/** Distancia en pantalla a la que un punto de conexión atrae el extremo que se arrastra. */
export const CONNECTION_POINT_DISTANCE = 18;

/** El punto de conexión más cercano a `point`, si alguno queda a menos de `radius` y la flecha se puede unir a su figura. */
export function connectionPointAt(module: DiagramModule, diagram: Diagram, point: Position, radius: number): EdgeAnchor | null {
  const candidates = diagram.nodes
    .filter((node) => module.nodeKinds[node.artifactType]?.connectable && !isLooseEnd(node) && !mergedHost(module, diagram, node))
    .flatMap((node) => connectionPointsOf(module, diagram, node).map((anchor) => ({ ...anchor, nodeId: node.id, distance: Math.hypot(anchor.point.x - point.x, anchor.point.y - point.y) })))
    .filter(({ distance }) => distance <= radius)
    .sort((a, b) => a.distance - b.distance);
  const nearest = candidates[0];
  return nearest ? { nodeId: nearest.nodeId, side: nearest.side, point: nearest.point } : null;
}

/** Distancia en pantalla a la que la punta suelta se alinea con la figura del otro extremo o con la cuadrícula. */
export const ALIGN_DISTANCE = 8;

/**
 * Dónde queda una punta suelta soltada en `point`: ahí mismo, salvo que casi esté alineada
 * con el centro o un lado de la figura del otro extremo (de los dos, si une dos tramos) o, si no, con una línea de la
 * cuadrícula (`gridStep`, null si no se ve).
 */
export function looseEndSpot(module: DiagramModule, diagram: Diagram, otherNodeIds: readonly string[], point: Position, radius: number, gridStep: number | null): Position {
  const guides = diagram.nodes
    .filter((node) => otherNodeIds.includes(node.id))
    .flatMap((node) => connectionPointsOf(module, diagram, node).map((anchor) => anchor.point));
  const align = (value: number, lines: number[]) => {
    const near = (line: number, reach: number) => Math.abs(line - value) <= reach;
    const line = lines.filter((candidate) => near(candidate, radius)).sort((a, b) => Math.abs(a - value) - Math.abs(b - value))[0];
    if (line !== undefined) return line;
    if (gridStep === null) return value;
    const gridLine = Math.round(value / gridStep) * gridStep;
    // Con celdas pequeñas la atracción se reduce: siempre queda sitio entre dos líneas.
    return near(gridLine, Math.min(radius, gridStep / 4)) ? gridLine : value;
  };
  return { x: align(point.x, guides.map((guide) => guide.x)), y: align(point.y, guides.map((guide) => guide.y)) };
}

/** Flecha nueva entre dos nodos, con el trazado, el texto y las propiedades con que nace su tipo. */
export function newEdge(module: DiagramModule, diagram: Diagram, edgeType: string, sourceId: string, targetId: string, sides: EdgeSides = AUTOMATIC): DiagramEdge {
  const { label, props } = module.initialEdge?.(diagram, edgeType, sourceId, targetId) ?? { label: '', props: {} };
  return {
    id: createId(),
    artifactType: edgeType,
    sourceId,
    targetId,
    guard: null,
    ...DEFAULT_EDGE_SHAPE,
    routing: module.edgeKinds[edgeType]?.defaultRouting ?? DEFAULT_EDGE_SHAPE.routing,
    waypoints: [],
    label,
    props: withEdgeSides(props, sides),
  };
}

const AUTOMATIC: EdgeSides = { source: null, target: null };

/** Flecha que nace en una figura y termina en un punto vacío. `chooseType` decide su tipo a partir del que toca por defecto. */
export function addLooseEdge(
  module: DiagramModule, diagram: Diagram, sourceId: string, point: Position, chooseType: (defaultType: string) => string, side: EdgeSide | null = null,
): { diagram: Diagram; edgeId: string } | null {
  const looseEnd = createLooseEnd(createId(), point);
  const withEnd = addNode(diagram, looseEnd);
  const result = module.resolveConnection(withEnd, sourceId, looseEnd.id);
  if (!result.allowed) return null;
  const edge = newEdge(module, withEnd, chooseType(result.edgeType), sourceId, looseEnd.id, { source: side, target: null });
  return { diagram: addEdge(withEnd, edge), edgeId: edge.id };
}

/**
 * Lleva un extremo de la flecha a un nodo, si se puede conectar, y lo fija en el punto `side`
 * (null = automático). Conserva su tipo cuando sigue valiendo.
 */
export function moveEndToNode(module: DiagramModule, diagram: Diagram, edgeId: string, end: EdgeEnd, nodeId: string, side: EdgeSide | null = null): Diagram {
  const edge = diagram.edges.find((candidate) => candidate.id === edgeId);
  if (!edge) return diagram;
  const sourceId = end === 'source' ? nodeId : edge.sourceId;
  const targetId = end === 'target' ? nodeId : edge.targetId;
  const props = withEdgeSide(edge.props, end, side);
  if (sourceId === edge.sourceId && targetId === edge.targetId) return readEdgeSide(edge, end) === side ? diagram : updateEdge(diagram, edgeId, { props });
  const result = module.resolveConnection({ ...diagram, edges: diagram.edges.filter((other) => other.id !== edgeId) }, sourceId, targetId);
  if (!result.allowed) return diagram;
  const kindOf = (type: string) => module.edgeKinds[type];
  const wasLoose = diagram.nodes.some((node) => node.id === (end === 'source' ? edge.sourceId : edge.targetId) && isLooseEnd(node));
  const becomesLoose = diagram.nodes.some((node) => node.id === nodeId && isLooseEnd(node));
  // Una flecha general que estaba suelta toma, al unirse, el tipo que su diagrama usa entre esas dos figuras.
  const joinsModel = wasLoose && originOf(module, edge.artifactType).title !== null && originOf(module, result.edgeType).title === null;
  const keepsType =
    edge.artifactType === result.edgeType ||
    // Al soltarla en el vacío sigue siendo lo que era, para no perder su tipo si se vuelve a unir.
    (becomesLoose && kindOf(edge.artifactType)?.layout === kindOf(result.edgeType)?.layout) ||
    (!joinsModel && kindOf(result.edgeType)?.switchableTo?.includes(edge.artifactType));
  const patch: EdgePatch = { sourceId, targetId, artifactType: keepsType ? edge.artifactType : result.edgeType, waypoints: [], props };
  return withoutUnusedLooseEnds(updateEdge(diagram, edgeId, patch));
}

/** Lleva una punta suelta, o el punto que une dos tramos, a `point`. */
export function moveLooseEnd(diagram: Diagram, nodeId: string, point: Position): Diagram {
  const node = diagram.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) return diagram;
  const parent = diagram.nodes.find((candidate) => candidate.id === node.parentId);
  const origin = parent ? absolutePosition(diagram, parent) : { x: 0, y: 0 };
  const position = looseEndPosition(point);
  return updateNode(diagram, nodeId, { position: { x: position.x - origin.x, y: position.y - origin.y } });
}

/** Deja un extremo de la flecha en un punto vacío: mueve su punta suelta o, si estaba en una figura, la suelta de ella. */
export function moveEndToPoint(module: DiagramModule, diagram: Diagram, edgeId: string, end: EdgeEnd, point: Position): Diagram {
  const edge = diagram.edges.find((candidate) => candidate.id === edgeId);
  const current = diagram.nodes.find((node) => node.id === (end === 'source' ? edge?.sourceId : edge?.targetId));
  if (!edge || !current) return diagram;
  const users = diagram.edges.filter((other) => other.sourceId === current.id || other.targetId === current.id);
  if (isLooseEnd(current) && users.length === 1) return moveLooseEnd(diagram, current.id, point);
  const looseEnd = createLooseEnd(createId(), point);
  const moved = moveEndToNode(module, addNode(diagram, looseEnd), edgeId, end, looseEnd.id);
  return withoutUnusedLooseEnds(moved);
}
