import { describe, expect, it } from 'vitest';
import { isEquationLabel, latexToText, textToLatex, withLabelFormat } from './edgeLabel';

describe('texto de una flecha como ecuación', () => {
  it.each(['b', 'w_1', '2x+1', 'wx + b', String.raw`\frac{a}{b}`])('«%s» ya es matemática y no cambia', (text) => {
    expect(textToLatex(text)).toBe(text);
    expect(latexToText(text)).toBe(text);
  });

  it.each(['envía datos', 'pago', 'sí', 'usa el 50% de a_b'])('«%s» son palabras: se conservan al ir y volver', (text) => {
    expect(textToLatex(text)).toMatch(/^\\text\{/);
    expect(latexToText(textToLatex(text))).toBe(text);
  });

  it('el formato se guarda sin tocar las demás propiedades, y el texto normal no deja rastro', () => {
    const equation = withLabelFormat({ color: 'red' }, 'equation');
    expect(isEquationLabel({ props: equation })).toBe(true);
    expect(withLabelFormat(equation, 'text')).toEqual({ color: 'red' });
  });
});
