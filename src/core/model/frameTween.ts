import type { Diagram, DiagramEdge, DiagramNode, Position, Size } from './diagram';
import { EDGE_OFFSET_KEY } from './horizontalEdge';
import { absolutePosition } from './operations';

/** Un diagrama a medio camino entre dos cuadros y cuánto se ve de lo que aparece o se va (lo que no está aquí, entero). */
export interface TweenedDiagram {
  diagram: Diagram;
  opacity: ReadonlyMap<string, number>;
}

/** Con qué opacidad empieza lo que aparece y termina lo que se va: 0, o la de lo retirado si se comparan los cuadros. */
export interface TweenEnds {
  enterFrom: number;
  leaveTo: number;
}

/**
 * Lo que se dibuja al pasar de un cuadro a otro, con `progress` de 0 a 1: lo que está en los
 * dos se desliza y cambia de tamaño, lo nuevo aparece y lo que ya no está se desvanece donde
 * estaba. El contenido (textos, propiedades) es ya el del cuadro al que se llega.
 */
export function tweenDiagrams(before: Diagram, after: Diagram, progress: number, { enterFrom, leaveTo }: TweenEnds): TweenedDiagram {
  const oldNodes = new Map(before.nodes.map((node) => [node.id, node]));
  const oldEdges = new Map(before.edges.map((edge) => [edge.id, edge]));
  const spots = new Map(
    after.nodes.map((node): [string, Position] => {
      const old = oldNodes.get(node.id);
      const end = absolutePosition(after, node);
      return [node.id, old ? between(absolutePosition(before, old), end, progress) : end];
    }),
  );
  const nodes = after.nodes.map((node) => {
    const old = oldNodes.get(node.id);
    const spot = spots.get(node.id)!;
    // Quien lo contiene también se mueve: su sitio se mide desde donde va ahora el contenedor.
    const origin = (node.parentId && spots.get(node.parentId)) || { x: 0, y: 0 };
    return { ...node, position: { x: spot.x - origin.x, y: spot.y - origin.y }, size: old ? resized(old.size, node.size, progress) : node.size };
  });
  const edges = after.edges.map((edge) => {
    const old = oldEdges.get(edge.id);
    return old ? tweenEdge(old, edge, progress) : edge;
  });
  const gone = departed(before, after);
  const entering = mix(enterFrom, 1, progress);
  const leaving = mix(1, leaveTo, progress);
  const isNew = ({ id }: { id: string }) => !oldNodes.has(id) && !oldEdges.has(id);
  return {
    diagram: { ...after, nodes: [...nodes, ...gone.nodes], edges: [...edges, ...gone.edges] },
    opacity: new Map([
      ...[...after.nodes, ...after.edges].filter(isNew).map(({ id }): [string, number] => [id, entering]),
      ...[...gone.nodes, ...gone.edges].map(({ id }): [string, number] => [id, leaving]),
    ]),
  };
}

/** Lo que estaba en un cuadro y en el otro ya no, en el sitio del lienzo donde estaba. */
export function departed(before: Diagram, after: Diagram): { nodes: DiagramNode[]; edges: DiagramEdge[] } {
  const nodeIds = new Set(after.nodes.map((node) => node.id));
  const edgeIds = new Set(after.edges.map((edge) => edge.id));
  const nodes = before.nodes
    .filter((node) => !nodeIds.has(node.id))
    // El contenedor que sigue puede haberse movido: lo que tenía dentro se suelta de él.
    .map((node) => (node.parentId && nodeIds.has(node.parentId) ? { ...node, parentId: null, position: absolutePosition(before, node) } : node));
  return { nodes, edges: before.edges.filter((edge) => !edgeIds.has(edge.id)) };
}

function tweenEdge(before: DiagramEdge, after: DiagramEdge, progress: number): DiagramEdge {
  const sameVertices = before.waypoints.length === after.waypoints.length;
  const [from, to] = [before.props[EDGE_OFFSET_KEY], after.props[EDGE_OFFSET_KEY]];
  return {
    ...after,
    waypoints: sameVertices ? after.waypoints.map((point, index) => between(before.waypoints[index]!, point, progress)) : after.waypoints,
    // La altura de un mensaje: sube o baja en vez de saltar.
    props: typeof from === 'number' && typeof to === 'number' ? { ...after.props, [EDGE_OFFSET_KEY]: mix(from, to, progress) } : after.props,
  };
}

const mix = (from: number, to: number, progress: number) => from + (to - from) * progress;
const between = (from: Position, to: Position, progress: number): Position => ({ x: mix(from.x, to.x, progress), y: mix(from.y, to.y, progress) });
const resized = (from: Size, to: Size, progress: number): Size => ({ width: mix(from.width, to.width, progress), height: mix(from.height, to.height, progress) });
