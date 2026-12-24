import type { Diagram, DiagramNode, Position, Size } from '@/core/model';
import { attachmentHost } from './attachments';
import type { DiagramModule } from './diagramModule';

/**
 * Alineación de un texto o ecuación dentro de la figura a la que está enlazado. No se
 * guarda: se deduce de su posición, así que arrastrarlo a mano la quita sin más.
 */

export type HorizontalAlignment = 'left' | 'center' | 'right';
export type VerticalAlignment = 'top' | 'middle' | 'bottom';

export interface AttachmentAlignment {
  horizontal: HorizontalAlignment;
  vertical: VerticalAlignment;
}

/** Separación entre lo enlazado y el borde de la figura. */
const EDGE_GAP = 8;
/** Diferencia de posición que todavía cuenta como alineado (por redondeos). */
const TOLERANCE = 1;

const horizontalOffset = (host: number, own: number): Record<HorizontalAlignment, number> => ({
  center: (host - own) / 2,
  left: EDGE_GAP,
  right: host - own - EDGE_GAP,
});
const verticalOffset = (host: number, own: number): Record<VerticalAlignment, number> => ({
  middle: (host - own) / 2,
  top: EDGE_GAP,
  bottom: host - own - EDGE_GAP,
});

/** Posición, relativa a la figura, que deja la caja alineada. */
export function alignedPosition(host: Size, own: Size, { horizontal, vertical }: AttachmentAlignment): Position {
  return { x: horizontalOffset(host.width, own.width)[horizontal], y: verticalOffset(host.height, own.height)[vertical] };
}

/** Cómo está alineado ahora, por eje; null en el eje en que está puesto a mano. */
export function alignmentOf(host: DiagramNode, node: DiagramNode): { horizontal: HorizontalAlignment | null; vertical: VerticalAlignment | null } {
  return {
    horizontal: matching(horizontalOffset(host.size.width, node.size.width), node.position.x),
    vertical: matching(verticalOffset(host.size.height, node.size.height), node.position.y),
  };
}

function matching<T extends string>(offsets: Record<T, number>, value: number): T | null {
  return (Object.keys(offsets) as T[]).find((key) => Math.abs(offsets[key] - value) <= TOLERANCE) ?? null;
}

/**
 * Tras cambiar de tamaño una figura o lo que lleva enlazado, lo que estaba alineado
 * vuelve a su sitio (lo centrado sigue centrado). Lo puesto a mano no se toca.
 */
export function keepAlignment(module: DiagramModule, before: Diagram, after: Diagram): Diagram {
  let changed = false;
  const nodes = after.nodes.map((node) => {
    const host = attachmentHost(module, after, node);
    const previous = before.nodes.find((candidate) => candidate.id === node.id);
    const previousHost = before.nodes.find((candidate) => candidate.id === host?.id);
    if (!host || !previous || !previousHost || previous.parentId !== host.id) return node;
    if (sameSize(previous.size, node.size) && sameSize(previousHost.size, host.size)) return node;

    const { horizontal, vertical } = alignmentOf(previousHost, previous);
    const target = alignedPosition(host.size, node.size, { horizontal: horizontal ?? 'center', vertical: vertical ?? 'middle' });
    const position = { x: horizontal ? target.x : node.position.x, y: vertical ? target.y : node.position.y };
    if (position.x === node.position.x && position.y === node.position.y) return node;
    changed = true;
    return { ...node, position };
  });
  return changed ? { ...after, nodes } : after;
}

const sameSize = (a: Size, b: Size) => a.width === b.width && a.height === b.height;
