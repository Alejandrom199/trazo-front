import type { DiagramEdge } from './diagram';

/**
 * Punto que recorre la flecha sin parar: señala por dónde va algo (un dato, una petición) o por
 * dónde vuelve (una respuesta, el error de una red). Se guarda en edge.props, así que cada
 * cuadro dice qué flechas lo llevan.
 */
export type DotDirection = 'forward' | 'backward';

const MOVING_DOT_KEY = 'movingDot';

/** Hacia la punta se guarda como `true`: así quedó en los diagramas que ya lo usan. */
const SAVED: Record<DotDirection, unknown> = { forward: true, backward: 'backward' };

export function readMovingDot({ props }: Pick<DiagramEdge, 'props'>): DotDirection | null {
  const saved = props[MOVING_DOT_KEY];
  return saved === SAVED.forward ? 'forward' : saved === SAVED.backward ? 'backward' : null;
}

export function withMovingDot(props: DiagramEdge['props'], direction: DotDirection | null): DiagramEdge['props'] {
  const { [MOVING_DOT_KEY]: _previous, ...rest } = props;
  return direction ? { ...rest, [MOVING_DOT_KEY]: SAVED[direction] } : rest;
}
