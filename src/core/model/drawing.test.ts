import { describe, expect, it } from 'vitest';
import { drawingBox, drawingPath, drawingPoints } from './drawing';

describe('drawingBox', () => {
  it('encierra el trazo con su grosor y guarda los puntos en fracciones', () => {
    const box = drawingBox([{ x: 100, y: 50 }, { x: 190, y: 90 }], 10);
    expect(box.position).toEqual({ x: 95, y: 45 });
    expect(box.size).toEqual({ width: 100, height: 50 });
    expect(box.points).toEqual([[0.05, 0.1], [0.95, 0.9]]);
  });

  it('Dada una línea recta o un solo punto, Entonces la caja mide al menos el grosor', () => {
    expect(drawingBox([{ x: 0, y: 5 }, { x: 40, y: 5 }], 4).size).toEqual({ width: 44, height: 4 });
    expect(drawingBox([{ x: 7, y: 7 }], 4)).toEqual({ position: { x: 5, y: 5 }, size: { width: 4, height: 4 }, points: [[0.5, 0.5]] });
  });
});

describe('drawingPoints', () => {
  it('se estiran con la caja', () => {
    expect(drawingPoints({ props: { points: [[0, 0.5], [1, 1]] }, size: { width: 200, height: 10 } })).toEqual([{ x: 0, y: 5 }, { x: 200, y: 10 }]);
  });

  it('Dado un archivo con puntos que no se entienden, Entonces los descarta', () => {
    const size = { width: 10, height: 10 };
    expect(drawingPoints({ props: {}, size })).toEqual([]);
    expect(drawingPoints({ props: { points: [[0, 0], 'x', [1], [null, 2], [1, 1]] }, size })).toEqual([{ x: 0, y: 0 }, { x: 10, y: 10 }]);
  });
});

it('drawingPath empieza y termina en los extremos del trazo', () => {
  expect(drawingPath([])).toBe('');
  expect(drawingPath([{ x: 1, y: 2 }])).toBe('M1 2 L1 2');
  expect(drawingPath([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }])).toBe('M0 0 Q10 0 10 5 L10 10');
});
