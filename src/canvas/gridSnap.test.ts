import { describe, expect, it } from 'vitest';
import { snapResizeToGrid } from './gridSnap';

describe('snapResizeToGrid', () => {
  it('ajusta el borde derecho a las líneas de la cuadrícula de 100 px sin mover el izquierdo', () => {
    const base = {
      currentPos: { x: 20, y: 40 },
      currentSize: { width: 380, height: 260 },
      step: 100,
      minSide: 40,
      movedLeft: false,
      movedTop: false,
    };

    const first = snapResizeToGrid({
      ...base,
      requestedPos: base.currentPos,
      requestedSize: { width: 440, height: 260 }, // derecho en 460 → 500
    });
    expect(first.position).toEqual({ x: 20, y: 40 });
    expect(first.size.width).toBe(480); // 20 + 480 = 500

    const second = snapResizeToGrid({
      ...base,
      requestedPos: base.currentPos,
      requestedSize: { width: 545, height: 260 }, // derecho en 565 → 600
    });
    expect(second.size.width).toBe(580); // 20 + 580 = 600
  });

  it('ajusta el borde izquierdo manteniendo quieto el borde derecho', () => {
    const result = snapResizeToGrid({
      currentPos: { x: 100, y: 100 },
      currentSize: { width: 300, height: 200 }, // derecho fijo en 400
      requestedPos: { x: 35, y: 100 },
      requestedSize: { width: 365, height: 200 },
      step: 100,
      minSide: 40,
      movedLeft: true,
      movedTop: false,
    });
    expect(result.position.x).toBe(0);
    expect(result.size.width).toBe(400);
  });

  it('ajusta arriba y abajo respetando minSide', () => {
    const top = snapResizeToGrid({
      currentPos: { x: 0, y: 100 },
      currentSize: { width: 200, height: 200 }, // fondo fijo en 300
      requestedPos: { x: 0, y: 290 },
      requestedSize: { width: 200, height: 10 },
      step: 100,
      minSide: 40,
      movedLeft: false,
      movedTop: true,
    });
    expect(top.position.y).toBe(260);
    expect(top.size.height).toBe(40);
  });

  it('respeta la proporción en figuras con keepAspectRatio', () => {
    const square = snapResizeToGrid({
      currentPos: { x: 0, y: 0 },
      currentSize: { width: 100, height: 100 },
      requestedPos: { x: 0, y: 0 },
      requestedSize: { width: 170, height: 120 },
      step: 100,
      minSide: 40,
      keepAspectRatio: true,
      movedLeft: false,
      movedTop: false,
    });
    expect(square.size).toEqual({ width: 200, height: 200 });
  });
});
