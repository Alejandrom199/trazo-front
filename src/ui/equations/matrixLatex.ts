/**
 * Filas y columnas de una matriz escrita en LaTeX. MathLive trae órdenes para esto, pero
 * dejan las columnas nuevas sin cuadritos (no se ven ni se sabe dónde escribir) y, con el
 * cursor fuera de la matriz, parten la ecuación en líneas.
 */

export type MatrixCommand = 'addRow' | 'addColumn' | 'removeRow' | 'removeColumn';

export interface MatrixEdit {
  latex: string;
  /** Dónde empieza en `latex` la celda en la que debe quedar el cursor. */
  caret: number;
  /** Si esa celda es un cuadrito sin rellenar. */
  isBlank: boolean;
}

interface Matrix {
  /** Límites del contenido, entre \begin{…} y \end{…}. */
  start: number;
  end: number;
}

const BLANK = String.raw`\placeholder{}`;
const ENVIRONMENT = /\\(begin|end)\{((?:[bBpvV]|small)?matrix\*?|[dr]?cases)\}/g;

/**
 * Agrega o quita una fila o columna junto a la celda del cursor (`caret`, una posición en
 * el LaTeX). Con el cursor fuera de toda matriz actúa al final de la última. Devuelve null
 * si no hay ninguna o si se quitaría su única fila o columna.
 */
export function editMatrix(latex: string, caret: number, command: MatrixCommand): MatrixEdit | null {
  const matrices = findMatrices(latex);
  const inside = matrices.filter(({ start, end }) => caret >= start && caret <= end).sort((a, b) => a.end - a.start - (b.end - b.start))[0];
  const matrix = inside ?? matrices.sort((a, b) => a.end - b.end).at(-1);
  if (!matrix) return null;

  const { cells, row, column } = readCells(latex.slice(matrix.start, matrix.end), inside ? caret - matrix.start : Infinity);
  const next = applyCommand(cells, row, column, command);
  return next && write(latex, matrix, next.cells, next.row, next.column);
}

function findMatrices(latex: string): Matrix[] {
  const open: number[] = [];
  const found: Matrix[] = [];
  for (const match of latex.matchAll(ENVIRONMENT)) {
    if (match[1] === 'begin') open.push(match.index + match[0].length);
    else {
      const start = open.pop();
      if (start !== undefined) found.push({ start, end: match.index });
    }
  }
  return found;
}

/** Celdas del contenido, con las vacías y las que faltan como cuadritos, y la celda en la que cae `caret`. */
function readCells(content: string, caret: number): { cells: string[][]; row: number; column: number } {
  const rows: string[][] = [['']];
  let depth = 0;
  let row = 0;
  let column = 0;
  // Trozos: \\, órdenes (\begin, \&, \{…) o un carácter suelto.
  for (const { 0: token, index } of content.matchAll(/\\[a-zA-Z]+|\\[\s\S]|[\s\S]/g)) {
    const isBreak = depth === 0 && token === '\\\\';
    const isSeparator = depth === 0 && token === '&';
    if (isBreak) rows.push(['']);
    else if (isSeparator) rows.at(-1)!.push('');
    else rows.at(-1)![rows.at(-1)!.length - 1] += token;
    if (token === '{' || token === '\\begin') depth += 1;
    if (token === '}' || token === '\\end') depth -= 1;
    if (index + token.length <= caret) {
      row = rows.length - 1;
      column = rows.at(-1)!.length - 1;
    }
  }
  const width = Math.max(...rows.map((cells) => cells.length));
  return { cells: rows.map((cells) => Array.from({ length: width }, (_, index) => cells[index]?.trim() || BLANK)), row, column };
}

const inserted = <T>(items: T[], index: number, item: T): T[] => [...items.slice(0, index), item, ...items.slice(index)];
const without = <T>(items: T[], index: number): T[] => items.filter((_, other) => other !== index);

function applyCommand(cells: string[][], row: number, column: number, command: MatrixCommand): { cells: string[][]; row: number; column: number } | null {
  const width = cells[0]!.length;
  switch (command) {
    case 'addRow':
      return { cells: inserted(cells, row + 1, Array<string>(width).fill(BLANK)), row: row + 1, column: 0 };
    case 'addColumn':
      return { cells: cells.map((line) => inserted(line, column + 1, BLANK)), row, column: column + 1 };
    case 'removeRow':
      return cells.length === 1 ? null : { cells: without(cells, row), row: Math.min(row, cells.length - 2), column };
    case 'removeColumn':
      return width === 1 ? null : { cells: cells.map((line) => without(line, column)), row, column: Math.min(column, width - 2) };
  }
}

function write(latex: string, { start, end }: Matrix, cells: string[][], row: number, column: number): MatrixEdit {
  let content = '';
  let caret = start;
  cells.forEach((line, i) => {
    line.forEach((cell, j) => {
      content += j > 0 ? ' & ' : i > 0 ? '\\\\ ' : '';
      if (i === row && j === column) caret = start + content.length;
      // Tras \\, un corchete se leería como la separación entre filas.
      content += j === 0 && cell.startsWith('[') ? `{}${cell}` : cell;
    });
  });
  return { latex: latex.slice(0, start) + content + latex.slice(end), caret, isBlank: cells[row]![column] === BLANK };
}
