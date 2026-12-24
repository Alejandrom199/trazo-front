import { describe, expect, it } from 'vitest';
import type { FigureOutline } from '@/core/registry';
import { buildEdgePath, type EdgeEndShapes } from './edgePath';
import { boundaryPoint, connectionPoint } from './figureContour';

const circle = { x: 0, y: 0, width: 100, height: 100 };
const triangle: FigureOutline = [[0.5, 0], [1, 1], [0, 1]];
const pointAt = (x: number, y: number) => ({ x, y, width: 0, height: 0 });
const rounded = (point: { x: number; y: number }) => ({ x: Math.round(point.x), y: Math.round(point.y) });

describe('contorno de las figuras', () => {
  it('Dado un círculo, Entonces una flecha en diagonal sale del trazo y no de la esquina de su caja', () => {
    expect(rounded(boundaryPoint(circle, { x: 250, y: 250 }))).toEqual({ x: 100, y: 100 });
    expect(rounded(boundaryPoint(circle, { x: 250, y: 250 }, 'ellipse'))).toEqual({ x: 85, y: 85 });
  });

  it('los puntos de conexión de un triángulo están sobre sus lados', () => {
    expect(rounded(connectionPoint(circle, 'left', triangle))).toEqual({ x: 25, y: 50 });
    expect(rounded(connectionPoint(circle, 'top', triangle))).toEqual({ x: 50, y: 0 });
    expect(rounded(connectionPoint(circle, 'bottom', triangle))).toEqual({ x: 50, y: 100 });
  });

  it('Dada una punta suelta sobre el borde derecho del círculo, Entonces la flecha arranca donde está el trazo', () => {
    const path = buildEdgePath(circle, pointAt(100, -150), 'orthogonal', [], { source: { outline: 'ellipse' }, target: { loose: true } });
    expect(rounded(path.controlPoints[0]!)).toEqual({ x: 100, y: 50 });
  });
});

describe('extremos fijados en un punto de conexión', () => {
  const ends: EdgeEndShapes = { source: { side: 'top', outline: 'ellipse' }, target: { loose: true } };

  it.each(['orthogonal', 'straight', 'curved'] as const)('trazado %s: sale del punto elegido, esté donde esté el otro extremo', (routing) => {
    for (const [x, y] of [[300, -100], [300, 300], [-200, 50], [50, 400]] as const) {
      expect(rounded(buildEdgePath(circle, pointAt(x, y), routing, [], ends).controlPoints[0]!)).toEqual({ x: 50, y: 0 });
      expect(rounded(buildEdgePath(circle, pointAt(x, y), routing, [{ x: 200, y: 200 }], ends).controlPoints[0]!)).toEqual({ x: 50, y: 0 });
    }
  });

  it('hasta una punta suelta dobla una sola vez, y si queda enfrente va recta', () => {
    expect(buildEdgePath(circle, pointAt(300, -100), 'orthogonal', [], ends).points.map(rounded)).toEqual([{ x: 50, y: 0 }, { x: 50, y: -100 }, { x: 300, y: -100 }]);
    expect(buildEdgePath(circle, pointAt(50, -100), 'orthogonal', [], ends).points.map(rounded)).toEqual([{ x: 50, y: 0 }, { x: 50, y: -100 }]);
  });

  it('si el otro extremo queda detrás, sale hacia fuera y rodea', () => {
    const { points } = buildEdgePath(circle, { x: 300, y: 0, width: 100, height: 100 }, 'orthogonal', [], { source: { side: 'left' }, target: { side: 'left' } });
    expect(points[0]).toEqual({ x: 0, y: 50 });
    expect(points[1]!.x).toBeLessThan(0);
    expect(points.at(-1)).toEqual({ x: 300, y: 50 });
  });
});
