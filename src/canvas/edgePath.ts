import { getBezierPath, getSmoothStepPath, Position as Side } from '@xyflow/react';
import type { EdgeRouting, EdgeSide, LineStyle, Position } from '@/core/model';
import type { FigureOutline } from '@/core/registry';
import { floatingEndpoints, type EdgeEndpoints, type Rect } from './edgeGeometry';
import { boundaryPoint, centerOf, connectionPoint, ontoContour, outwardOf } from './figureContour';

/**
 * Trazado de una conexión entre dos nodos, según su modo y sus vértices.
 *   - ortogonal: tramos horizontales y verticales con esquinas suaves.
 *   - recta: segmentos rectos de vértice en vértice.
 *   - curva: una curva suave (Catmull-Rom) que pasa por todos los vértices.
 * Los extremos "flotan": salen del borde del nodo que mira hacia el siguiente punto, salvo
 * que el usuario los haya fijado en un punto de conexión.
 */

export interface EdgePath {
  /** Atributo `d` del SVG. */
  d: string;
  /** Dónde va la etiqueta (la guarda): a mitad del recorrido. */
  label: Position;
  /** Extremos y vértices en orden; sirven para dibujar los tiradores de edición. */
  controlPoints: Position[];
  /**
   * Un punto en la dirección en que la línea dibujada sale del origen (no el siguiente
   * vértice, que puede quedar en diagonal tras un codo). Orienta el rombo del origen.
   */
  sourceHeading: Position;
  /**
   * Recorrido aproximado (polilínea) de cada tramo entre puntos de control. Al
   * arrastrar la línea sobre el tramo i, el vértice nuevo se inserta en la posición i.
   */
  legs: Position[][];
  /**
   * La línea como se ve, de extremo a extremo: en la ortogonal, con sus codos; en
   * la recta y la curva, sus puntos de control. Al arrastrar un tramo se mueve este.
   */
  points: Position[];
}

const CORNER_RADIUS = 10;
const ORTHOGONAL_OFFSET = 18;
/** A qué distancia de la figura se juntan las flechas que comparten punta: la punta y un tallo corto. */
export const SHARED_ARROW_LENGTH = 12;
/** Muestras por tramo curvo para aproximarlo con una polilínea. */
const CURVE_SAMPLES = 16;

/** Lo que hay en un extremo, además de su caja. */
export interface EdgeEndShape {
  /** Punto de conexión en el que está fijado; null = automático. */
  side?: EdgeSide | null;
  outline?: FigureOutline;
  /** Es una punta suelta: la línea puede llegarle por cualquier lado. */
  loose?: boolean;
  /**
   * Otras flechas llegan a este mismo punto de conexión: la línea se junta con ellas un poco
   * antes y entra en perpendicular, así todas las puntas coinciden y se ve una sola.
   */
  sharesArrow?: boolean;
}

export interface EdgeEndShapes {
  source?: EdgeEndShape;
  target?: EdgeEndShape;
}

type Axis = 'h' | 'v';
type Anchor = { point: Position; axis: Axis };

export function buildEdgePath(source: Rect, target: Rect, routing: EdgeRouting, waypoints: Position[], ends: EdgeEndShapes = {}): EdgePath {
  if (waypoints.length === 0 && routing !== 'straight') return buildWithoutWaypoints(source, target, routing, ends);

  const first = waypoints[0] ?? pinnedPoint(target, ends.target) ?? centerOf(target);
  const last = waypoints.at(-1) ?? pinnedPoint(source, ends.source) ?? centerOf(source);

  if (routing === 'orthogonal') {
    const start = sideAnchor(source, first, ends.source);
    const end = sideAnchor(target, last, ends.target);
    const legs = orthogonalLegs(start, waypoints, end);
    const points = withoutRedundantPoints(legs.flat());
    return {
      d: roundedPolylinePath(points, CORNER_RADIUS),
      label: pointAtHalf(points),
      controlPoints: [start.point, ...waypoints, end.point],
      sourceHeading: points[1] ?? end.point,
      legs,
      points,
    };
  }

  const start = pinnedPoint(source, ends.source) ?? boundaryPoint(source, first, ends.source?.outline);
  const end = pinnedPoint(target, ends.target) ?? boundaryPoint(target, last, ends.target?.outline);
  const points = [start, ...waypoints, end];
  const junction = arrowJunction(end, ends.target);
  // Lo que se dibuja hasta la unión; desde ahí, un tramo recto común hasta la punta.
  const drawn = junction ? [start, ...waypoints, junction] : points;
  const stem = junction ? ` L${end.x},${end.y}` : '';
  const withStem = (legs: Position[][]) => (junction ? legs.map((leg, index) => (index === legs.length - 1 ? [...leg, end] : leg)) : legs);
  if (routing === 'curved') {
    const segments = catmullRomSegments(drawn);
    return {
      d: curvePath(start, segments) + stem,
      label: pointAtHalf(points),
      controlPoints: points,
      // La tangente de salida de la curva apunta a su primer punto de control.
      sourceHeading: segments[0]![1],
      legs: withStem(segments.map(sampleBezier)),
      points,
    };
  }
  return {
    d: polylinePath(drawn) + stem,
    label: pointAtHalf(points),
    controlPoints: points,
    sourceHeading: drawn[1]!,
    legs: withStem(drawn.slice(1).map((point, index) => [drawn[index]!, point])),
    points,
  };
}

/** Sin vértices: ortogonal "flotante" de siempre, o una curva suave entre los lados que se miran. */
function buildWithoutWaypoints(source: Rect, target: Rect, routing: EdgeRouting, ends: EdgeEndShapes): EdgePath {
  const endpoints = endpointsBetween(source, target, ends);
  const start = { x: endpoints.sourceX, y: endpoints.sourceY };
  const end = { x: endpoints.targetX, y: endpoints.targetY };
  if (routing === 'orthogonal' && (ends.source?.side || ends.target?.side)) return buildPinnedOrthogonal(endpoints, ends);
  const [d, labelX, labelY] =
    routing === 'curved'
      ? getBezierPath(endpoints)
      : getSmoothStepPath({ ...endpoints, borderRadius: CORNER_RADIUS, offset: ORTHOGONAL_OFFSET });
  // Un solo tramo: cualquier punto de la línea inserta el primer vértice; basta con aproximarlo.
  const approximate =
    routing === 'curved'
      ? [start, end]
      : orthogonalLegs({ point: start, axis: axisOf(endpoints.sourcePosition) }, [], { point: end, axis: axisOf(endpoints.targetPosition) })[0]!;
  return {
    d,
    label: { x: labelX, y: labelY },
    controlPoints: [start, end],
    // Sin vértices, la ortogonal y la curva salen perpendiculares al lado del origen.
    sourceHeading: awayFrom(start, endpoints.sourcePosition),
    legs: [approximate],
    points: routing === 'curved' ? [start, end] : withoutRedundantPoints(approximate),
  };
}

/** El punto de conexión en el que está fijado un extremo, o null si es automático. */
const pinnedPoint = (rect: Rect, end: EdgeEndShape | undefined): Position | null =>
  end?.side ? connectionPoint(rect, end.side, end.outline) : null;

/** Dónde se junta la línea con las demás que comparten su punta, o null si no la comparte. */
function arrowJunction(tip: Position, end: EdgeEndShape | undefined): Position | null {
  if (!end?.side || !end.sharesArrow) return null;
  const outward = outwardOf(end.side);
  return { x: tip.x + outward.x * SHARED_ARROW_LENGTH, y: tip.y + outward.y * SHARED_ARROW_LENGTH };
}

const pointRect = (point: Position): Rect => ({ ...point, width: 0, height: 0 });

/** Extremos de una flecha sin vértices: los fijados, en su punto; los demás, frente al otro extremo. */
function endpointsBetween(source: Rect, target: Rect, ends: EdgeEndShapes): EdgeEndpoints {
  const from = pinnedPoint(source, ends.source);
  const to = pinnedPoint(target, ends.target);
  const facing = floatingEndpoints(from ? pointRect(from) : source, to ? pointRect(to) : target);
  const start = from ?? floatingPoint(source, { x: facing.sourceX, y: facing.sourceY }, facing.sourcePosition, ends.source, ends.target);
  const end = to ?? floatingPoint(target, { x: facing.targetX, y: facing.targetY }, facing.targetPosition, ends.target, ends.source);
  return {
    sourceX: start.x,
    sourceY: start.y,
    sourcePosition: from ? (ends.source!.side as Side) : facing.sourcePosition,
    targetX: end.x,
    targetY: end.y,
    targetPosition: to ? (ends.target!.side as Side) : facing.targetPosition,
  };
}

/**
 * Un extremo automático, apoyado en el contorno. Si el otro está fijado en un lado que no
 * mira hacia este, la línea tiene que doblar igual: entra por el centro del lado.
 */
function floatingPoint(rect: Rect, point: Position, side: Side, own: EdgeEndShape | undefined, other: EdgeEndShape | undefined): Position {
  const bends = other?.side && !own?.loose && axisOf(other.side as Side) !== axisOf(side);
  return bends ? connectionPoint(rect, side, own?.outline) : ontoContour(rect, point, side, own?.outline);
}

/** Ortogonal con algún extremo fijado: sale y entra perpendicular a los lados elegidos, rodeando si hace falta. */
function buildPinnedOrthogonal(endpoints: EdgeEndpoints, ends: EdgeEndShapes): EdgePath {
  const start = { x: endpoints.sourceX, y: endpoints.sourceY };
  const end = { x: endpoints.targetX, y: endpoints.targetY };
  const [stepped] = getSmoothStepPath({ ...endpoints, borderRadius: 0, offset: ORTHOGONAL_OFFSET });
  const toLooseEnd = ends.target?.loose
    ? legToLooseEnd(start, ends.source?.side, end)
    : ends.source?.loose
      ? legToLooseEnd(end, ends.target?.side, start)?.reverse()
      : undefined;
  const points = withoutRedundantPoints(toLooseEnd ?? pointsOfPath(stepped));
  return {
    d: roundedPolylinePath(points, CORNER_RADIUS),
    label: pointAtHalf(points),
    controlPoints: [start, end],
    sourceHeading: points[1] ?? end,
    legs: [points],
    points,
  };
}

/** Un solo codo hasta una punta suelta que no queda detrás del lado del que se sale; si queda detrás, hay que rodear. */
function legToLooseEnd(from: Position, side: EdgeSide | null | undefined, to: Position): Position[] | undefined {
  if (!side) return undefined;
  const outward = outwardOf(side);
  const ahead = (to.x - from.x) * outward.x + (to.y - from.y) * outward.y;
  return ahead >= 0 ? lLeg(from, to, axisOf(side as Side)) : undefined;
}

/** Los puntos por los que pasa un recorrido SVG hecho solo de tramos rectos. */
function pointsOfPath(d: string): Position[] {
  const numbers = (d.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number);
  return Array.from({ length: Math.floor(numbers.length / 2) }, (_, index) => ({ x: numbers[index * 2]!, y: numbers[index * 2 + 1]! }));
}

/** Patrón de trazo SVG de cada estilo de línea. */
export function dashArrayFor(style: LineStyle): string | undefined {
  switch (style) {
    case 'solid':
      return undefined;
    case 'dashed':
      return '6 4';
    case 'dotted':
      return '0.5 4';
  }
}

// ── Geometría ──────────────────────────────────────────────────────────────────

/** Un punto a un paso de `point`, hacia fuera del lado `side`. */
function awayFrom(point: Position, side: Side): Position {
  switch (side) {
    case Side.Top:
      return { x: point.x, y: point.y - 1 };
    case Side.Bottom:
      return { x: point.x, y: point.y + 1 };
    case Side.Left:
      return { x: point.x - 1, y: point.y };
    case Side.Right:
      return { x: point.x + 1, y: point.y };
  }
}

function axisOf(side: Side): Axis {
  return side === Side.Left || side === Side.Right ? 'h' : 'v';
}

/** Punto de conexión del que sale la línea (el fijado o el del lado que mira hacia `toward`), y si ese lado es horizontal o vertical. */
function sideAnchor(rect: Rect, toward: Position, end: EdgeEndShape | undefined): Anchor {
  const side = end?.side ?? sideFacing(rect, toward);
  return { point: connectionPoint(rect, side, end?.outline), axis: axisOf(side as Side) };
}

function sideFacing(rect: Rect, toward: Position): EdgeSide {
  const center = centerOf(rect);
  const dx = toward.x - center.x;
  const dy = toward.y - center.y;
  // Se normaliza por el tamaño para que en nodos anchos (barras) gane el lado correcto.
  if (Math.abs(dx) / rect.width > Math.abs(dy) / rect.height) {
    return dx > 0 ? 'right' : 'left';
  }
  return dy > 0 ? 'bottom' : 'top';
}

/**
 * Recorrido ortogonal por los vértices, como un tramo por cada par de puntos de
 * control: sale perpendicular al lado de origen, dobla en cada vértice y entra
 * perpendicular al lado de destino.
 *
 * Cada tramo es una L que arranca por el eje de salida del origen y llega al vértice
 * por el otro eje; así el siguiente vuelve a arrancar perpendicular y cada vértice es
 * un codo visible. Si el destino pide entrar por el mismo eje con el que se salió
 * (p. ej. de abajo de un nodo a arriba de otro), el último tramo es una Z: con una L
 * la línea volvería sobre sí misma y el vértice quedaría fuera de ella.
 */
function orthogonalLegs(start: Anchor, waypoints: Position[], end: Anchor): Position[][] {
  const legs: Position[][] = [];
  let previous = start.point;
  for (const stop of waypoints) {
    legs.push(lLeg(previous, stop, start.axis));
    previous = stop;
  }
  legs.push(end.axis === start.axis ? zLeg(previous, end.point, start.axis) : lLeg(previous, end.point, start.axis));
  return legs;
}

/** Primero por el eje `first` y luego por el otro. */
function lLeg(from: Position, to: Position, first: Axis): Position[] {
  const corner = first === 'h' ? { x: to.x, y: from.y } : { x: from.x, y: to.y };
  return [from, corner, to];
}

/** Por `axis` hasta la mitad, cruza por el otro eje y termina otra vez por `axis`. */
function zLeg(from: Position, to: Position, axis: Axis): Position[] {
  if (axis === 'v') {
    const middle = (from.y + to.y) / 2;
    return [from, { x: from.x, y: middle }, { x: to.x, y: middle }, to];
  }
  const middle = (from.x + to.x) / 2;
  return [from, { x: middle, y: from.y }, { x: middle, y: to.y }, to];
}

/**
 * Quita puntos repetidos y los que están en medio de un tramo recto. Un punto
 * alineado donde la línea da la vuelta (ida y vuelta por el mismo eje) se conserva:
 * es un extremo del recorrido, no un punto intermedio.
 */
function withoutRedundantPoints(points: Position[]): Position[] {
  const distinct = points.filter((point, index) => index === 0 || !samePoint(point, points[index - 1]!));
  return distinct.filter((point, index) => {
    const previous = distinct[index - 1];
    const next = distinct[index + 1];
    if (!previous || !next) return true;
    const between = (a: number, b: number, c: number) => Math.min(a, c) <= b && b <= Math.max(a, c);
    const inVertical = previous.x === point.x && point.x === next.x && between(previous.y, point.y, next.y);
    const inHorizontal = previous.y === point.y && point.y === next.y && between(previous.x, point.x, next.x);
    return !inVertical && !inHorizontal;
  });
}

const samePoint = (a: Position, b: Position) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;

function polylinePath(points: Position[]): string {
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ');
}

/** Polilínea con las esquinas redondeadas (sin pasarse de la mitad de cada tramo). */
function roundedPolylinePath(points: Position[], radius: number): string {
  if (points.length < 3) return polylinePath(points);
  let d = `M${points[0]!.x},${points[0]!.y}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const previous = points[i - 1]!;
    const corner = points[i]!;
    const next = points[i + 1]!;
    const r = Math.min(radius, distance(previous, corner) / 2, distance(corner, next) / 2);
    const before = towards(corner, previous, r);
    const after = towards(corner, next, r);
    d += ` L${before.x},${before.y} Q${corner.x},${corner.y} ${after.x},${after.y}`;
  }
  const last = points.at(-1)!;
  return `${d} L${last.x},${last.y}`;
}

/** Un tramo Bézier cúbico: desde, control 1, control 2, hasta. */
type CubicSegment = [Position, Position, Position, Position];

/** Curva Catmull-Rom (pasa por todos los puntos) como tramos Bézier cúbicos. */
function catmullRomSegments(points: Position[]): CubicSegment[] {
  return points.slice(0, -1).map((p1, i) => {
    const p0 = points[i - 1] ?? p1;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    return [p1, c1, c2, p2];
  });
}

function curvePath(start: Position, segments: CubicSegment[]): string {
  return segments.reduce(
    (d, [, c1, c2, end]) => `${d} C${c1.x},${c1.y} ${c2.x},${c2.y} ${end.x},${end.y}`,
    `M${start.x},${start.y}`,
  );
}

/** Punto de un tramo Bézier cúbico en t ∈ [0, 1]. */
function bezierPoint([p0, p1, p2, p3]: CubicSegment, t: number): Position {
  const u = 1 - t;
  const blend = (a: number, b: number, c: number, d: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return { x: blend(p0.x, p1.x, p2.x, p3.x), y: blend(p0.y, p1.y, p2.y, p3.y) };
}

function sampleBezier(segment: CubicSegment): Position[] {
  return Array.from({ length: CURVE_SAMPLES + 1 }, (_, i) => bezierPoint(segment, i / CURVE_SAMPLES));
}

/**
 * Vértices de la flecha con uno nuevo en `point`, insertado en el tramo más cercano
 * a ese punto: así queda entre los dos puntos de control que lo rodean.
 */
export function insertWaypoint(path: EdgePath, waypoints: Position[], point: Position): { waypoints: Position[]; index: number } {
  const index = nearestLeg(path.legs, point);
  return { waypoints: [...waypoints.slice(0, index), point, ...waypoints.slice(index)], index };
}

/** El tramo entre puntos de control que pasa más cerca de `point`. */
export function nearestLeg(legs: Position[][], point: Position): number {
  let best = 0;
  let bestDistance = Infinity;
  legs.forEach((leg, index) => {
    const legDistance = Math.min(...leg.slice(1).map((to, i) => distanceToSegment(point, leg[i]!, to)));
    if (legDistance < bestDistance) {
      best = index;
      bestDistance = legDistance;
    }
  });
  return best;
}

export function distanceToSegment(point: Position, from: Position, to: Position): number {
  return distance(point, nearestOnSegment(point, from, to));
}

/** El punto del segmento más cercano a `point`. */
export function nearestOnSegment(point: Position, from: Position, to: Position): Position {
  const length = distance(from, to);
  if (length === 0) return from;
  const t = Math.max(0, Math.min(1, ((point.x - from.x) * (to.x - from.x) + (point.y - from.y) * (to.y - from.y)) / (length * length)));
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

export function distance(a: Position, b: Position): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function towards(from: Position, to: Position, length: number): Position {
  const total = distance(from, to);
  if (total === 0) return from;
  return { x: from.x + ((to.x - from.x) / total) * length, y: from.y + ((to.y - from.y) / total) * length };
}

/** Punto a mitad del largo total de una polilínea. */
export function pointAtHalf(points: Position[]): Position {
  return pointAtFraction(points, 0.5);
}

/** Punto a una fracción (0 a 1) del largo total de una polilínea. */
export function pointAtFraction(points: Position[], fraction: number): Position {
  const lengths = points.slice(1).map((point, index) => distance(points[index]!, point));
  let remaining = lengths.reduce((sum, length) => sum + length, 0) * fraction;
  for (let i = 0; i < lengths.length; i += 1) {
    const length = lengths[i]!;
    if (remaining <= length) return towards(points[i]!, points[i + 1]!, remaining);
    remaining -= length;
  }
  return points.at(-1) ?? { x: 0, y: 0 };
}

/** Índice del tramo (entre points[i] y points[i + 1]) más cercano a un punto. */
export function nearestSegment(points: Position[], point: Position): number {
  return nearestLeg(points.slice(1).map((to, index) => [points[index]!, to]), point);
}

/** Largo del codo que se agrega junto a un nodo al desplazar el tramo que sale de él. */
const STUB = 18;

/**
 * Vértices de una flecha ortogonal tras desplazar su tramo `segment` (de la
 * línea dibujada `points`) hasta `pointer`: un tramo horizontal sube o baja, uno
 * vertical va a izquierda o derecha. Si el tramo sale o llega a un nodo, se le
 * agrega antes un codo corto junto al nodo, para que la flecha siga saliendo
 * perpendicular a su lado. Devuelve los puntos interiores, que son los vértices.
 */
export function moveOrthogonalSegment(points: Position[], segment: number, pointer: Position): Position[] {
  const from = points[segment];
  const to = points[segment + 1];
  if (!from || !to) return points.slice(1, -1);
  const horizontal = Math.abs(from.y - to.y) < Math.abs(from.x - to.x);
  const along = (point: Position, length: number): Position => {
    const total = distance(from, to);
    const stub = Math.sign(length) * Math.min(Math.abs(length), total / 3);
    return total === 0 ? point : { x: point.x + ((to.x - from.x) / total) * stub, y: point.y + ((to.y - from.y) / total) * stub };
  };

  let line = points.map((point) => ({ ...point }));
  let first = segment;
  // Junto a un nodo, el codo corto queda fijo y una copia suya es la que se mueve:
  // así la flecha sale del nodo, dobla y sigue por el tramo desplazado.
  if (segment === 0) {
    const stub = along(from, STUB);
    line = [line[0]!, stub, { ...stub }, ...line.slice(1)];
    first += 2;
  }
  if (segment + 1 === points.length - 1) {
    const end = line.length - 1;
    const stub = along(to, -STUB);
    line = [...line.slice(0, end), { ...stub }, stub, line[end]!];
  }
  for (const index of [first, first + 1]) {
    line[index] = horizontal ? { x: line[index]!.x, y: pointer.y } : { x: pointer.x, y: line[index]!.y };
  }
  return withoutRedundantPoints(line).slice(1, -1);
}
