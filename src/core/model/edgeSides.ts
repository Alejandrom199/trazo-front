import type { DiagramEdge } from './diagram';

/**
 * Punto de conexión en el que el usuario fijó cada extremo de una flecha: uno de los
 * cuatro que se ven en la figura. Se guarda en edge.props; sin él, el extremo es
 * automático y busca el lado que mira hacia la otra figura.
 */
export type EdgeEnd = 'source' | 'target';

export const EDGE_SIDES = ['top', 'right', 'bottom', 'left'] as const;
export type EdgeSide = (typeof EDGE_SIDES)[number];

/** En qué punto queda cada extremo; null = automático. */
export type EdgeSides = Record<EdgeEnd, EdgeSide | null>;

const SIDE_KEYS: Record<EdgeEnd, string> = { source: 'sourceSide', target: 'targetSide' };

export const toEdgeSide = (value: unknown): EdgeSide | null => EDGE_SIDES.find((side) => side === value) ?? null;

export const readEdgeSide = (edge: Pick<DiagramEdge, 'props'>, end: EdgeEnd): EdgeSide | null => toEdgeSide(edge.props[SIDE_KEYS[end]]);

/** Las propiedades de la flecha con ese extremo fijado en `side`, o automático si es null. */
export function withEdgeSide(props: DiagramEdge['props'], end: EdgeEnd, side: EdgeSide | null): DiagramEdge['props'] {
  const { [SIDE_KEYS[end]]: _previous, ...rest } = props;
  return side ? { ...rest, [SIDE_KEYS[end]]: side } : rest;
}

/** Lo mismo con los dos extremos a la vez. */
export const withEdgeSides = (props: DiagramEdge['props'], sides: EdgeSides): DiagramEdge['props'] =>
  withEdgeSide(withEdgeSide(props, 'source', sides.source), 'target', sides.target);
