import type { Diagram, DiagramNode, Position } from './diagram';

/**
 * Puntas sueltas: una flecha puede empezar o terminar en un punto vacío del lienzo.
 * Como toda flecha une dos nodos, ese punto es un nodo mínimo y casi invisible, que
 * solo existe mientras alguna flecha lo use. Lo admiten los módulos que lo declaran
 * entre sus nodos: todos menos los que ponen sus mensajes a una altura fija (secuencia).
 */
export const LOOSE_END_TYPE = 'looseEnd';

/** Lado de la zona donde se agarra la punta. */
export const LOOSE_END_SIZE = 16;

export const isLooseEnd = (node: Pick<DiagramNode, 'artifactType'>): boolean => node.artifactType === LOOSE_END_TYPE;

/** Una punta suelta con su centro en `point`. */
export function createLooseEnd(id: string, point: Position): DiagramNode {
  return {
    id,
    artifactType: LOOSE_END_TYPE,
    // Es lo que se lee donde se nombran los extremos de una flecha.
    label: 'punta suelta',
    position: looseEndPosition(point),
    size: { width: LOOSE_END_SIZE, height: LOOSE_END_SIZE },
    parentId: null,
    props: {},
    notes: '',
    locked: false,
  };
}

/** Esquina superior izquierda de una punta centrada en `point`. */
export const looseEndPosition = (point: Position): Position => ({ x: point.x - LOOSE_END_SIZE / 2, y: point.y - LOOSE_END_SIZE / 2 });

/** Quita las puntas sueltas que ya no usa ninguna flecha. */
export function withoutUnusedLooseEnds(diagram: Diagram): Diagram {
  const used = new Set(diagram.edges.flatMap((edge) => [edge.sourceId, edge.targetId]));
  const nodes = diagram.nodes.filter((node) => !isLooseEnd(node) || used.has(node.id));
  return nodes.length === diagram.nodes.length ? diagram : { ...diagram, nodes };
}
