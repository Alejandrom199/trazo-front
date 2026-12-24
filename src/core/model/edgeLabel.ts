import type { DiagramEdge, Position } from './diagram';

/**
 * El texto de una conexión (guarda o nombre de mensaje) se dibuja en su punto
 * medio; el usuario puede arrastrarlo a un lado para que no tape nada. Ese
 * desplazamiento se guarda en edge.props, relativo al punto medio, así acompaña
 * a la flecha cuando se mueven sus nodos.
 */
export const LABEL_OFFSET_KEY = 'labelOffset';

const NO_OFFSET: Position = { x: 0, y: 0 };

export function readLabelOffset(edge: DiagramEdge): Position {
  const value = edge.props[LABEL_OFFSET_KEY];
  if (typeof value !== 'object' || value === null) return NO_OFFSET;
  const { x, y } = value as Record<string, unknown>;
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : NO_OFFSET;
}

/** Cómo se lee el texto de una conexión: tal cual, o como LaTeX que se dibuja como ecuación. */
export type EdgeLabelFormat = 'text' | 'equation';

const LABEL_FORMAT_KEY = 'labelFormat';

export const isEquationLabel = (edge: Pick<DiagramEdge, 'props'>): boolean => edge.props[LABEL_FORMAT_KEY] === 'equation';

export function withLabelFormat(props: DiagramEdge['props'], format: EdgeLabelFormat): DiagramEdge['props'] {
  const { [LABEL_FORMAT_KEY]: _previous, ...rest } = props;
  return format === 'equation' ? { ...rest, [LABEL_FORMAT_KEY]: format } : rest;
}

/** Palabras: con espacios, letras fuera del inglés o varias letras seguidas. «b», «w_1» o «2x+1» ya son matemáticas. */
const LOOKS_LIKE_WORDS = /\p{L}\s+\p{L}|[^\p{ASCII}]|[A-Za-z]{4,}/u;

/** El texto de una flecha como ecuación: las palabras se conservan como texto, porque en LaTeX perderían sus espacios. */
export function textToLatex(text: string): string {
  const trimmed = text.trim();
  if (!LOOKS_LIKE_WORDS.test(trimmed) || trimmed.includes('\\')) return trimmed;
  return `\\text{${trimmed.replace(/[{}$%#&_]/g, (symbol) => `\\${symbol}`)}}`;
}

/** Lo contrario: una ecuación que solo es texto vuelve a serlo; cualquier otra queda escrita en LaTeX. */
export function latexToText(latex: string): string {
  const words = /^\\text\{((?:[^{}\\]|\\[{}$%#&_])*)\}$/.exec(latex.trim());
  return words ? words[1]!.replace(/\\([{}$%#&_])/g, '$1') : latex.trim();
}
