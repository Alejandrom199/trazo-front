import type { EdgeSide, Position } from '@/core/model';
import type { FigureOutline } from '@/core/registry';
import type { Rect } from './edgeGeometry';

/**
 * Dónde toca una flecha el contorno visible de una figura. Sin contorno declarado, la
 * figura es su caja; con él (círculo, triángulo…), la flecha llega al trazo y no a la
 * esquina vacía de la caja.
 */

const INWARD: Record<EdgeSide, Position> = {
  top: { x: 0, y: 1 },
  right: { x: -1, y: 0 },
  bottom: { x: 0, y: -1 },
  left: { x: 1, y: 0 },
};

/** Dirección hacia fuera de un lado. */
export const outwardOf = (side: EdgeSide): Position => ({ x: -INWARD[side].x, y: -INWARD[side].y });

export const centerOf = (rect: Rect): Position => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

/** Punto de conexión de un lado: su mitad, llevada hasta el contorno. */
export function connectionPoint(rect: Rect, side: EdgeSide, outline?: FigureOutline): Position {
  const center = centerOf(rect);
  const outward = outwardOf(side);
  const middle = { x: center.x + (outward.x * rect.width) / 2, y: center.y + (outward.y * rect.height) / 2 };
  return ontoContour(rect, middle, side, outline);
}

/** Lleva un punto de un lado de la caja hacia dentro, en perpendicular, hasta tocar el contorno. */
export function ontoContour(rect: Rect, point: Position, side: EdgeSide, outline?: FigureOutline): Position {
  if (!outline) return point;
  const distances = hits(rect, outline, point, INWARD[side]);
  return distances.length === 0 ? point : along(point, INWARD[side], Math.min(...distances));
}

/** Punto del contorno en la dirección de `toward`, desde el centro de la figura. */
export function boundaryPoint(rect: Rect, toward: Position, outline?: FigureOutline): Position {
  const center = centerOf(rect);
  const direction = { x: toward.x - center.x, y: toward.y - center.y };
  if (direction.x === 0 && direction.y === 0) return center;
  if (outline) {
    const distances = hits(rect, outline, center, direction);
    if (distances.length > 0) return along(center, direction, Math.max(...distances));
  }
  const scale = Math.min(
    direction.x === 0 ? Infinity : rect.width / 2 / Math.abs(direction.x),
    direction.y === 0 ? Infinity : rect.height / 2 / Math.abs(direction.y),
  );
  return along(center, direction, scale);
}

const along = (origin: Position, direction: Position, distance: number): Position => ({
  x: origin.x + direction.x * distance,
  y: origin.y + direction.y * distance,
});

/** Tolerancia para no perder un cruce justo en un vértice o en una tangente. */
const EPSILON = 1e-9;

/** A qué distancias (en largos de `direction`) cruza el contorno una semirrecta que sale de `origin`. */
function hits(rect: Rect, outline: FigureOutline, origin: Position, direction: Position): number[] {
  const all = outline === 'ellipse' ? ellipseHits(rect, origin, direction) : polygonHits(rect, outline, origin, direction);
  return all.filter((distance) => distance >= -EPSILON);
}

function ellipseHits(rect: Rect, origin: Position, direction: Position): number[] {
  const center = centerOf(rect);
  const radius = { x: rect.width / 2, y: rect.height / 2 };
  if (radius.x === 0 || radius.y === 0) return [];
  // En unidades de los radios la elipse es un círculo de radio 1.
  const from = { x: (origin.x - center.x) / radius.x, y: (origin.y - center.y) / radius.y };
  const step = { x: direction.x / radius.x, y: direction.y / radius.y };
  const a = step.x ** 2 + step.y ** 2;
  const half = from.x * step.x + from.y * step.y;
  const discriminant = half ** 2 - a * (from.x ** 2 + from.y ** 2 - 1);
  if (discriminant < -EPSILON) return [];
  const root = Math.sqrt(Math.max(0, discriminant));
  return [(-half - root) / a, (-half + root) / a];
}

function polygonHits(rect: Rect, points: Exclude<FigureOutline, 'ellipse'>, origin: Position, direction: Position): number[] {
  const corners = points.map(([x, y]) => ({ x: rect.x + x * rect.width, y: rect.y + y * rect.height }));
  return corners.flatMap((from, index) => {
    const to = corners[(index + 1) % corners.length]!;
    const side = { x: to.x - from.x, y: to.y - from.y };
    const cross = direction.x * side.y - direction.y * side.x;
    if (Math.abs(cross) < EPSILON) return [];
    const gap = { x: from.x - origin.x, y: from.y - origin.y };
    const onSide = (gap.x * direction.y - gap.y * direction.x) / cross;
    return onSide >= -EPSILON && onSide <= 1 + EPSILON ? [(gap.x * side.y - gap.y * side.x) / cross] : [];
  });
}
