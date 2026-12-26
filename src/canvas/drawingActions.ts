import { absolutePosition, DRAWING_TYPE, drawingBox, drawingPoints, findContainerAt, protectedNodeIds, type Diagram, type DiagramNode, type Position } from '@/core/model';
import { createNode, readNumberProperty, type DiagramModule } from '@/core/registry';
import { drawingWidth } from '@/diagrams/free/properties';
import { distanceToSegment } from './edgePath';
import { containersFor } from './laneFrames';
import type { PenStyle, PenTip } from './penStore';

/** El nodo de un trazo que pasa por esos puntos del lienzo, sin contenedor. null si el diagrama no admite dibujos. */
export function createDrawing(module: DiagramModule, drawn: readonly Position[], tip: PenTip, style: PenStyle): DiagramNode | null {
  const kind = module.nodeKinds[DRAWING_TYPE];
  if (!kind || drawn.length === 0) return null;
  const { position, size, points } = drawingBox(drawn, style.strokeWidth);
  const node = createNode({ artifactType: DRAWING_TYPE, kind, position, parentId: null });
  return { ...node, size, props: { ...node.props, ...style, tip, points } };
}

/** Lo dibujado dentro de un contenedor (un carril, un paquete) queda en él y se mueve con él, como cualquier figura. */
export function insideItsContainer(module: DiagramModule, diagram: Diagram, node: DiagramNode): DiagramNode {
  const center = { x: node.position.x + node.size.width / 2, y: node.position.y + node.size.height / 2 };
  const container = findContainerAt(diagram, center, containersFor(module, node.artifactType));
  if (!container) return node;
  const origin = absolutePosition(diagram, container);
  return { ...node, parentId: container.id, position: { x: node.position.x - origin.x, y: node.position.y - origin.y } };
}

/** Los trazos a mano que se pueden borrar: los que tienen candado, no. */
export function erasableDrawings(diagram: Diagram): DiagramNode[] {
  const kept = protectedNodeIds(diagram);
  return diagram.nodes.filter((node) => node.artifactType === DRAWING_TYPE && !kept.has(node.id));
}

/** Los trazos cuya tinta toca el borrador al ir de `from` a `to` (en coordenadas del lienzo). */
export function drawingsTouched(diagram: Diagram, from: Position, to: Position, radius: number): string[] {
  return erasableDrawings(diagram)
    .filter((node) => {
      const origin = absolutePosition(diagram, node);
      const points = drawingPoints(node).map(({ x, y }) => ({ x: x + origin.x, y: y + origin.y }));
      return points.length > 0 && passesOver(points, from, to, radius + readNumberProperty(node, drawingWidth) / 2);
    })
    .map((node) => node.id);
}

type Segment = readonly [Position, Position];

/** Si algo que se mueve de `from` a `to` pasa a `reach` o menos de un trazo que une esos puntos. */
export function passesOver(points: readonly Position[], from: Position, to: Position, reach: number): boolean {
  // Un trazo de un solo punto es un tramo sin largo.
  const segments = points.length === 1 ? [[points[0]!, points[0]!] as const] : points.slice(1).map((end, index) => [points[index]!, end] as const);
  return segments.some((segment) => cross(segment, [from, to]) || distanceBetween(segment, [from, to]) <= reach);
}

/** De qué lado de la recta queda un punto: el signo dice cuál. */
const sideOf = ([a, b]: Segment, point: Position): number => (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);

const cross = (one: Segment, other: Segment): boolean =>
  sideOf(one, other[0]) * sideOf(one, other[1]) < 0 && sideOf(other, one[0]) * sideOf(other, one[1]) < 0;

/** Entre dos tramos que no se cruzan, lo más cerca está siempre en un extremo. */
const distanceBetween = (one: Segment, other: Segment): number =>
  Math.min(...one.map((point) => distanceToSegment(point, ...other)), ...other.map((point) => distanceToSegment(point, ...one)));
