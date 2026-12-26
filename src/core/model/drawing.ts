import type { DiagramNode, Position, Size } from './diagram';

/**
 * Dibujo a mano alzada. Cada trazo es un nodo cuya forma va en `props.points`, en
 * fracciones de su caja (0 a 1): así se estira al redimensionarlo.
 */
export const DRAWING_TYPE = 'free.drawing';

/** Decimales de cada fracción: menos de un píxel en un trazo de miles, sin inflar lo guardado. */
const FRACTION_DECIMALS = 4;

export interface DrawingBox {
  position: Position;
  size: Size;
  points: [number, number][];
}

/** La caja que encierra un trazo de ese grosor, y sus puntos en fracciones de ella. */
export function drawingBox(drawn: readonly Position[], strokeWidth: number): DrawingBox {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y } of drawn) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  // Con el grosor incluido, la tinta no se sale y una línea recta también tiene alto.
  const position = { x: left - strokeWidth / 2, y: top - strokeWidth / 2 };
  const size = { width: right - left + strokeWidth, height: bottom - top + strokeWidth };
  const fraction = (value: number) => Number(value.toFixed(FRACTION_DECIMALS));
  return { position, size, points: drawn.map(({ x, y }) => [fraction((x - position.x) / size.width), fraction((y - position.y) / size.height)]) };
}

/** Los puntos de un trazo en píxeles de su caja. Descarta los que no se entiendan (archivos de fuera). */
export function drawingPoints({ props, size }: Pick<DiagramNode, 'props' | 'size'>): Position[] {
  if (!Array.isArray(props.points)) return [];
  return props.points.flatMap((point: unknown) =>
    Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]) ? [{ x: point[0] * size.width, y: point[1] * size.height }] : [],
  );
}

/** Recorrido SVG que suaviza el trazo: curvas de punto medio a punto medio. Un solo punto queda como un punto de tinta. */
export function drawingPath(points: readonly Position[]): string {
  const [first] = points;
  if (!first) return '';
  const last = points.at(-1)!;
  const curves = points.slice(1, -1).map((point, index) => {
    const next = points[index + 2]!;
    return `Q${point.x} ${point.y} ${(point.x + next.x) / 2} ${(point.y + next.y) / 2}`;
  });
  return [`M${first.x} ${first.y}`, ...curves, `L${last.x} ${last.y}`].join(' ');
}
