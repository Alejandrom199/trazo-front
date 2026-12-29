import type { Position, Size } from '@/core/model';

export interface ResizeSnapInput {
  /** Posición absoluta actual del nodo en el lienzo. */
  currentPos: Position;
  /** Tamaño actual del nodo. */
  currentSize: Size;
  /** Posición absoluta pedida por el redimensionado (cambia al arrastrar borde izq./sup.). */
  requestedPos: Position;
  /** Tamaño pedido por el redimensionado. */
  requestedSize: Size;
  /** Tamaño de celda de la cuadrícula visible en píxeles. */
  step: number;
  /** Lado mínimo permitido para no colapsar el nodo. */
  minSide: number;
  /** Si conserva proporción (p. ej. cuadrado o círculo). */
  keepAspectRatio?: boolean;
  /** Si el borde izquierdo / superior es el que se está moviendo. */
  movedLeft: boolean;
  movedTop: boolean;
}

export interface ResizeSnapResult {
  position: Position;
  size: Size;
}

const snapTo = (value: number, step: number) => Math.round(value / step) * step;

/**
 * Ajusta los bordes que se están redimensionando a las líneas de la cuadrícula visible
 * (en coordenadas absolutas del lienzo), manteniendo quieto el borde opuesto.
 */
export function snapResizeToGrid({
  currentPos,
  currentSize,
  requestedPos,
  requestedSize,
  step,
  minSide,
  keepAspectRatio = false,
  movedLeft,
  movedTop,
}: ResizeSnapInput): ResizeSnapResult {
  if (!Number.isFinite(step) || step <= 0) {
    return { position: requestedPos, size: requestedSize };
  }

  // Para figuras con proporción fija (cuadrado, círculo), se ajusta la magnitud del cambio sin deformarla.
  if (keepAspectRatio) {
    const ratio = currentSize.height > 0 ? currentSize.width / currentSize.height : 1;
    const widthDelta = Math.abs(requestedSize.width - currentSize.width);
    const heightDelta = Math.abs(requestedSize.height - currentSize.height);
    let nextWidth = requestedSize.width;
    let nextHeight = requestedSize.height;
    if (widthDelta >= heightDelta) {
      const targetEdge = movedLeft
        ? snapTo(requestedPos.x, step)
        : snapTo(requestedPos.x + requestedSize.width, step);
      nextWidth = movedLeft ? currentPos.x + currentSize.width - targetEdge : targetEdge - requestedPos.x;
      nextWidth = Math.max(minSide, nextWidth);
      nextHeight = Math.max(minSide, nextWidth / ratio);
      nextWidth = nextHeight * ratio;
    } else {
      const targetEdge = movedTop
        ? snapTo(requestedPos.y, step)
        : snapTo(requestedPos.y + requestedSize.height, step);
      nextHeight = movedTop ? currentPos.y + currentSize.height - targetEdge : targetEdge - requestedPos.y;
      nextHeight = Math.max(minSide, nextHeight);
      nextWidth = Math.max(minSide, nextHeight * ratio);
      nextHeight = nextWidth / ratio;
    }
    return {
      position: {
        x: movedLeft ? currentPos.x + currentSize.width - nextWidth : requestedPos.x,
        y: movedTop ? currentPos.y + currentSize.height - nextHeight : requestedPos.y,
      },
      size: { width: nextWidth, height: nextHeight },
    };
  }

  const fixedRight = currentPos.x + currentSize.width;
  const fixedBottom = currentPos.y + currentSize.height;

  let nextX = requestedPos.x;
  let nextW = requestedSize.width;
  if (movedLeft) {
    const snappedLeft = Math.min(snapTo(requestedPos.x, step), fixedRight - minSide);
    nextX = snappedLeft;
    nextW = fixedRight - snappedLeft;
  } else {
    const snappedRight = Math.max(snapTo(requestedPos.x + requestedSize.width, step), requestedPos.x + minSide);
    nextW = snappedRight - requestedPos.x;
  }

  let nextY = requestedPos.y;
  let nextH = requestedSize.height;
  if (movedTop) {
    const snappedTop = Math.min(snapTo(requestedPos.y, step), fixedBottom - minSide);
    nextY = snappedTop;
    nextH = fixedBottom - snappedTop;
  } else {
    const snappedBottom = Math.max(snapTo(requestedPos.y + requestedSize.height, step), requestedPos.y + minSide);
    nextH = snappedBottom - requestedPos.y;
  }

  return {
    position: { x: nextX, y: nextY },
    size: { width: nextW, height: nextH },
  };
}
