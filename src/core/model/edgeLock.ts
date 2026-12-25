import type { Diagram, DiagramEdge } from './diagram';
import type { ElementIds } from './operations';

/**
 * Bloqueo de flechas. El candado propio se guarda en edge.props, como el resto de sus
 * ajustes. Además, una flecha queda fija si las dos figuras que une están bloqueadas:
 * es lo que pasa al bloquear un grupo, y evita ponerle el candado aparte.
 */
const EDGE_LOCKED_KEY = 'locked';

/** Tiene su propio candado: además de quedarse fija, no se puede borrar. */
export const hasEdgeLock = (edge: Pick<DiagramEdge, 'props'>): boolean => edge.props[EDGE_LOCKED_KEY] === true;

/** Fija: no se mueven ni su texto, ni su recorrido, ni sus extremos. */
export function isEdgeFixed(diagram: Diagram, edge: DiagramEdge): boolean {
  if (hasEdgeLock(edge)) return true;
  const isLocked = (nodeId: string) => diagram.nodes.some((node) => node.id === nodeId && node.locked);
  return isLocked(edge.sourceId) && isLocked(edge.targetId);
}

export function withEdgeLock(props: DiagramEdge['props'], locked: boolean): DiagramEdge['props'] {
  const { [EDGE_LOCKED_KEY]: _previous, ...rest } = props;
  return locked ? { ...rest, [EDGE_LOCKED_KEY]: true } : rest;
}

/** Pone o quita el candado de esas figuras y flechas. */
export function setLocked(diagram: Diagram, ids: ElementIds, locked: boolean): Diagram {
  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => (ids.nodeIds.includes(node.id) ? { ...node, locked } : node)),
    edges: diagram.edges.map((edge) => (ids.edgeIds.includes(edge.id) ? { ...edge, props: withEdgeLock(edge.props, locked) } : edge)),
  };
}
