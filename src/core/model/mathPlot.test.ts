import { describe, expect, it } from 'vitest';
import { compileMathExpression } from './mathExpression';
import {
  contourSegmentsForLevel,
  findExtrema1D,
  findIntersections1D,
  findRoots1D,
  hessianAt,
  niceTicks,
  numericalDerivative,
  numericalIntegral,
  partialDerivatives,
  sampleFunction1D,
  sampleScalarField,
  traceGradientDescent,
} from './mathPlot';

const compile = (expr: string, vars: string[] = ['x']) => {
  const res = compileMathExpression(expr, vars);
  if (!res.ok) throw new Error(res.error);
  return res.value;
};

describe('mathPlot 1D', () => {
  it('corta segmentos en asíntotas como 1/x', () => {
    const fn = compile('1 / x');
    const segments = sampleFunction1D(fn, { xMin: -2, xMax: 2, yMin: -5, yMax: 5 }, {}, 200);
    expect(segments.length).toBeGreaterThanOrEqual(2);
  });

  it('calcula derivada, integral, raíces, extremos e intersecciones', () => {
    const parabola = compile('x^2 - 1');
    expect(numericalDerivative(parabola, 3, {})).toBeCloseTo(6, 4);
    expect(numericalIntegral(parabola, 0, 3, {})).toBeCloseTo(6, 4);
    const roots = findRoots1D(parabola, { xMin: -3, xMax: 3, yMin: -2, yMax: 5 }, {});
    expect(roots.length).toBe(2);
    expect(roots[0]).toBeCloseTo(-1, 3);
    expect(roots[1]).toBeCloseTo(1, 3);

    const extrema = findExtrema1D(parabola, { xMin: -3, xMax: 3, yMin: -2, yMax: 5 }, {});
    expect(extrema.length).toBe(1);
    expect(extrema[0]!.x).toBeCloseTo(0, 3);
    expect(extrema[0]!.y).toBeCloseTo(-1, 3);

    const line = compile('x + 1');
    const hits = findIntersections1D(parabola, line, { xMin: -3, xMax: 4, yMin: -2, yMax: 8 }, {});
    expect(hits.length).toBe(2);
    expect(hits[0]!.x).toBeCloseTo(-1, 3);
    expect(hits[1]!.x).toBeCloseTo(2, 3);
  });

  it('genera marcas de eje limpias', () => {
    const ticks = niceTicks(-5, 5, 5);
    expect(ticks).toContain(0);
    expect(ticks.length).toBeGreaterThanOrEqual(4);
  });
});

describe('mathPlot multivariable (parciales, gradiente y Hessiana)', () => {
  it('calcula derivadas parciales y gradiente exacto de x^2 + 3*y^2', () => {
    const fn = compile('x^2 + 3 * y^2', ['x', 'y']);
    const grad = partialDerivatives(fn, 2, -1, {});
    expect(grad.z).toBeCloseTo(7, 6);
    expect(grad.dfdx).toBeCloseTo(4, 4);
    expect(grad.dfdy).toBeCloseTo(-6, 4);
    expect(grad.magnitude).toBeCloseTo(Math.hypot(4, -6), 4);
  });

  it('clasifica mínimo, máximo y punto de silla con la Hessiana', () => {
    const bowl = compile('x^2 + y^2', ['x', 'y']);
    expect(hessianAt(bowl, 0, 0, {}).classification).toBe('mínimo local');

    const cap = compile('-(x^2 + y^2)', ['x', 'y']);
    expect(hessianAt(cap, 0, 0, {}).classification).toBe('máximo local');

    const saddle = compile('x^2 - y^2', ['x', 'y']);
    const hs = hessianAt(saddle, 0, 0, {});
    expect(hs.determinant).toBeLessThan(0);
    expect(hs.classification).toBe('punto de silla');
  });

  it('genera curvas de nivel con Marching Squares y desciende hacia el mínimo', () => {
    const bowl = compile('x^2 + y^2', ['x', 'y']);
    const domain = { xMin: -2, xMax: 2, yMin: -2, yMax: 2 };
    const grid = sampleScalarField(bowl, domain, 25, 25, {});
    const segments = contourSegmentsForLevel(grid, domain, 1);
    expect(segments.length).toBeGreaterThan(20);

    const path = traceGradientDescent(bowl, 2, 2, {}, { learningRate: 0.2, steps: 20 });
    const last = path.at(-1)!;
    expect(Math.hypot(last.x, last.y)).toBeLessThan(0.1);
  });
});
