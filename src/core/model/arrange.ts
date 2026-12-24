import type { Diagram, DiagramNode, Position } from './diagram';
import { absolutePosition } from './operations';

/**
 * Alinear y repartir nodos seleccionados. Se calcula en coordenadas absolutas
 * (nodos dentro de carriles incluidos) y se devuelve la posición nueva relativa a
 * su contenedor, lista para guardar. Los nodos bloqueados sirven de referencia
 * pero no se mueven.
 */

export type Alignment = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom';
export type DistributionAxis = 'x' | 'y';

export interface NodePlacement {
  id: string;
  position: Position;
}

interface Target {
  box: Box;
  x: number;
  y: number;
}

interface Box {
  node: DiagramNode;
  x: number;
  y: number;
  width: number;
  height: number;
}

function boxesOf(diagram: Diagram, ids: string[]): Box[] {
  const wanted = new Set(ids);
  return diagram.nodes
    .filter((node) => wanted.has(node.id))
    .map((node) => ({ node, ...absolutePosition(diagram, node), ...node.size }));
}

/**
 * Pasa los destinos a posiciones relativas al padre de cada nodo. Si el padre también
 * se mueve (una forma y el texto enlazado a ella), se cuenta desde su sitio nuevo.
 */
function toPlacements(diagram: Diagram, targets: Target[]): NodePlacement[] {
  const moved = new Map(targets.map((target) => [target.box.node.id, target]));
  const byId = new Map(diagram.nodes.map((node) => [node.id, node]));
  const originOf = (id: string | null): Position => {
    const node = id ? byId.get(id) : undefined;
    if (!node) return { x: 0, y: 0 };
    const target = moved.get(node.id);
    if (target) return { x: target.x, y: target.y };
    const parent = originOf(node.parentId);
    return { x: parent.x + node.position.x, y: parent.y + node.position.y };
  };
  return targets.map(({ box, x, y }) => {
    const parent = originOf(box.node.parentId);
    return { id: box.node.id, position: { x: x - parent.x, y: y - parent.y } };
  });
}

/** Alinea los nodos al borde o centro común del grupo (p. ej. «izquierda» = el borde más a la izquierda). */
export function alignNodes(diagram: Diagram, ids: string[], alignment: Alignment): NodePlacement[] {
  const boxes = boxesOf(diagram, ids);
  if (boxes.length < 2) return [];
  const left = Math.min(...boxes.map((box) => box.x));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const top = Math.min(...boxes.map((box) => box.y));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));

  const targets = boxes
    .filter((box) => !box.node.locked)
    .map((box): Target => {
      switch (alignment) {
        case 'left':
          return { box, x: left, y: box.y };
        case 'centerX':
          return { box, x: (left + right) / 2 - box.width / 2, y: box.y };
        case 'right':
          return { box, x: right - box.width, y: box.y };
        case 'top':
          return { box, x: box.x, y: top };
        case 'centerY':
          return { box, x: box.x, y: (top + bottom) / 2 - box.height / 2 };
        case 'bottom':
          return { box, x: box.x, y: bottom - box.height };
      }
    });
  return toPlacements(diagram, targets);
}

/**
 * Reparte los nodos con el mismo espacio entre uno y otro a lo largo de un eje.
 * El primero y el último (por su posición) se quedan donde están.
 */
export function distributeNodes(diagram: Diagram, ids: string[], axis: DistributionAxis): NodePlacement[] {
  const boxes = boxesOf(diagram, ids);
  if (boxes.length < 3) return [];
  const start = (box: Box) => (axis === 'x' ? box.x : box.y);
  const size = (box: Box) => (axis === 'x' ? box.width : box.height);
  const sorted = [...boxes].sort((a, b) => start(a) + size(a) / 2 - (start(b) + size(b) / 2));

  const first = sorted[0]!;
  const last = sorted.at(-1)!;
  const span = start(last) + size(last) - start(first);
  const gap = (span - sorted.reduce((sum, box) => sum + size(box), 0)) / (sorted.length - 1);

  let cursor = start(first);
  const targets = sorted.flatMap((box): Target[] => {
    const at = cursor;
    cursor += size(box) + gap;
    if (box.node.locked || box === first || box === last) return [];
    return [axis === 'x' ? { box, x: at, y: box.y } : { box, x: box.x, y: at }];
  });
  return toPlacements(diagram, targets);
}
