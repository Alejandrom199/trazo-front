import { absolutePosition, DRAWING_TYPE, drawingBox, findContainerAt, type Diagram, type DiagramNode, type Position } from '@/core/model';
import { createNode, type DiagramModule } from '@/core/registry';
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
