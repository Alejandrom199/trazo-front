import { describe, expect, it } from 'vitest';
import { compileMathExpression, evalMathAst, parseMathExpression } from './mathExpression';

describe('mathExpression', () => {
  it('evalúa operadores, precedencia, signo unario y multiplicación implícita', () => {
    const check = (expr: string, expected: number, scope: Record<string, number> = {}) => {
      const parsed = parseMathExpression(expr);
      expect(parsed.ok, expr).toBe(true);
      if (parsed.ok) expect(evalMathAst(parsed.value, scope)).toBeCloseTo(expected, 8);
    };
    check('2 + 3 * 4', 14);
    check('(2 + 3) * 4', 20);
    check('-x^2', -9, { x: 3 });
    check('(-x)^2', 9, { x: 3 });
    check('2^3^2', 512);
    check('2x + 3sin(x)', 4 + 3 * Math.sin(2), { x: 2 });
    check('2(x + 1)(x - 1)', 16, { x: 3 });
    check('pi', Math.PI);
    check('e^2', Math.exp(2));
    check('sigmoid(0)', 0.5);
    check('relu(-3) + relu(4)', 4);
    check('log(8, 2)', 3);
    check('sen(pi/2)', 1);
  });

  it('detecta parámetros libres excluyendo variables pedidas', () => {
    const oneD = compileMathExpression('a * sin(b * x + c)', ['x']);
    expect(oneD.ok).toBe(true);
    if (oneD.ok) expect(oneD.value.params).toEqual(['a', 'b', 'c']);

    const twoD = compileMathExpression('k * (x^2 + y^2) - omega', ['x', 'y']);
    expect(twoD.ok).toBe(true);
    if (twoD.ok) expect(twoD.value.params).toEqual(['k', 'omega']);
  });

  it('rechaza expresiones inválidas o inseguras sin ejecutar código', () => {
    for (const bad of ['', '2 +', 'sin', 'constructor()', 'unknown(2)', '(1 + 2', 'x @ y']) {
      expect(compileMathExpression(bad, ['x']).ok, bad).toBe(false);
    }
  });
});
