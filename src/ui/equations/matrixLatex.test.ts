import { describe, expect, it } from 'vitest';
import { renderLatex } from '@/core/utils/latex';
import { editMatrix, type MatrixCommand } from './matrixLatex';

const r = String.raw;
/** La barra | marca el cursor, antes y después. */
function edit(source: string, command: MatrixCommand): string | null {
  const caret = source.indexOf('|');
  const result = editMatrix(source.replace('|', ''), caret, command);
  if (!result) return null;
  expect(() => renderLatex(result.latex, { strict: true })).not.toThrow();
  return `${result.latex.slice(0, result.caret)}|${result.latex.slice(result.caret)}`.replaceAll(r`\placeholder{}`, '□');
}

describe('filas y columnas de una matriz', () => {
  const matrix = r`\begin{bmatrix}a| & b\\ c & d\end{bmatrix}`;

  it('agrega junto a la celda del cursor, con cuadritos en todas las celdas nuevas', () => {
    expect(edit(matrix, 'addColumn')).toBe(r`\begin{bmatrix}a & |□ & b\\ c & □ & d\end{bmatrix}`);
    expect(edit(matrix, 'addRow')).toBe(r`\begin{bmatrix}a & b\\ |□ & □\\ c & d\end{bmatrix}`);
  });

  it('quita la fila o columna del cursor, pero nunca la última', () => {
    expect(edit(r`\begin{bmatrix}a & b\\ c & d|\end{bmatrix}`, 'removeRow')).toBe(r`\begin{bmatrix}a & |b\end{bmatrix}`);
    expect(edit(r`\begin{bmatrix}a & b\\ c & d|\end{bmatrix}`, 'removeColumn')).toBe(r`\begin{bmatrix}a\\ |c\end{bmatrix}`);
    expect(edit(r`\begin{bmatrix}a| & b\end{bmatrix}`, 'removeRow')).toBeNull();
    expect(edit(r`\begin{bmatrix}a|\\ b\end{bmatrix}`, 'removeColumn')).toBeNull();
  });

  it('Dadas celdas vacías o filas cortas, Entonces se completan con cuadritos', () => {
    expect(edit(r`\begin{bmatrix}a| &  & b\\ c\end{bmatrix}`, 'addRow')).toBe(r`\begin{bmatrix}a & □ & b\\ |□ & □ & □\\ c & □ & □\end{bmatrix}`);
  });

  it('Dado el cursor fuera de la matriz, Entonces actúa al final de la última', () => {
    expect(edit(r`x=\begin{bmatrix}a\end{bmatrix}+\begin{pmatrix}b\end{pmatrix}ds|`, 'addRow')).toBe(r`x=\begin{bmatrix}a\end{bmatrix}+\begin{pmatrix}b\\ |□\end{pmatrix}ds`);
    expect(edit(r`x+1|`, 'addRow')).toBeNull();
  });

  it('Dada una matriz dentro de otra, Entonces cambia la de dentro sin confundir sus separadores', () => {
    expect(edit(r`\begin{bmatrix}\begin{pmatrix}a| & b\end{pmatrix} & \frac{c}{d}\end{bmatrix}`, 'addRow')).toBe(
      r`\begin{bmatrix}\begin{pmatrix}a & b\\ |□ & □\end{pmatrix} & \frac{c}{d}\end{bmatrix}`,
    );
    expect(edit(r`\begin{bmatrix}\begin{pmatrix}a & b\end{pmatrix} & \frac{c}{d}|\end{bmatrix}`, 'removeColumn')).toBe(
      r`\begin{bmatrix}|\begin{pmatrix}a & b\end{pmatrix}\end{bmatrix}`,
    );
  });

  it('sirve para sistemas y funciones por partes, y respeta un corchete al empezar una fila', () => {
    expect(edit(r`f=\begin{cases}a|\\ [b]\end{cases}`, 'addRow')).toBe(r`f=\begin{cases}a\\ |□\\ {}[b]\end{cases}`);
  });
});
