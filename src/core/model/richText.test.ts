import { describe, expect, it } from 'vitest';
import { hasMark, readRichText, withMark, withRichText, type RichRun } from './richText';

const node = (label: string, props: Record<string, unknown> = {}) => ({ label, props });
const mixed: RichRun[] = [{ text: 'El total ' }, { text: 'sube', bold: true }, { text: '\ncon ' }, { equation: 'x^2' }];

describe('texto con formato', () => {
  it('Dado un texto con formato y una ecuación, Entonces la etiqueta es el texto simple y se recupera igual', () => {
    const saved = withRichText(node('', { fill: 'blue' }), mixed);
    expect(saved.label).toBe('El total sube\ncon x^2');
    expect(saved.props.fill).toBe('blue');
    expect(readRichText(saved)).toEqual(mixed);
  });

  it('Dado que la etiqueta cambió por otro camino, Entonces manda la etiqueta', () => {
    const saved = { ...withRichText(node(''), mixed), label: 'Otro' };
    expect(readRichText(saved)).toEqual([{ text: 'Otro' }]);
  });

  it('Dado solo el formato con que nace, Entonces no se guarda nada aparte', () => {
    const base = { bold: true } as const;
    expect(readRichText(node('Título'), base)).toEqual([{ text: 'Título', bold: true }]);
    expect(withRichText(node('x', { richText: mixed }), [{ text: 'Título', bold: true }], base)).toEqual(node('Título'));
    expect(withRichText(node('x'), [{ text: 'Título' }], base).props.richText).toEqual([{ text: 'Título' }]);
  });

  it('junta los tramos iguales y quita los vacíos y los espacios de los extremos', () => {
    const runs: RichRun[] = [{ text: ' \n' }, { text: ' a', bold: true }, { text: 'b', bold: true }, { text: '' }, { equation: ' ' }, { text: ' \n' }];
    expect(withRichText(node(''), runs).props.richText).toEqual([{ text: 'ab', bold: true }]);
    expect(withRichText(node('x'), [{ text: '  ' }])).toEqual(node(''));
  });

  it('conserva las tabulaciones al inicio y dentro del texto', () => {
    const runs: RichRun[] = [{ text: '\tUno\n\t\tDos\t' }];
    expect(withRichText(node(''), runs).label).toBe('\tUno\n\t\tDos\t');
    expect(readRichText(withRichText(node(''), runs))).toEqual(runs);
  });

  it('un formato vale para todo el texto si lo llevan todas las palabras', () => {
    expect(hasMark(mixed, 'bold')).toBe(false);
    const bold = withMark(mixed, 'bold', true);
    expect(hasMark(bold, 'bold')).toBe(true);
    expect(hasMark(withMark(bold, 'bold', false), 'bold')).toBe(false);
    expect(hasMark([], 'bold')).toBe(false);
  });

  it.each([[[{ text: 7 }]], ['texto'], [[null]]])('Dado un archivo con tramos no válidos, Entonces se ve la etiqueta', (richText) => {
    expect(readRichText(node('Hola', { richText }))).toEqual([{ text: 'Hola' }]);
  });
});
