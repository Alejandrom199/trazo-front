import type { DiagramNode } from './diagram';

/**
 * Texto con formato: tramos en negrita, cursiva, subrayado o tachado, con ecuaciones
 * intercaladas en la misma línea. La etiqueta del nodo sigue siendo texto simple (es lo
 * que se busca, se narra y se exporta); los tramos se guardan aparte, en sus propiedades,
 * y solo valen mientras digan lo mismo que ella: si algo cambia la etiqueta por otro
 * camino, manda la etiqueta y el formato se pierde.
 */
export const TEXT_MARKS = ['bold', 'italic', 'underline', 'strike'] as const;
export type TextMark = (typeof TEXT_MARKS)[number];
export type TextMarks = Partial<Record<TextMark, true>>;

export type TextRun = { text: string } & TextMarks;
export type EquationRun = { equation: string };
export type RichRun = TextRun | EquationRun;

const RICH_TEXT_KEY = 'richText';

type Labelled = Pick<DiagramNode, 'label' | 'props'>;

export const isEquationRun = (run: RichRun): run is EquationRun => 'equation' in run;

/** Lo mismo sin formato; una ecuación queda escrita en LaTeX. */
export const plainText = (runs: readonly RichRun[]): string => runs.map((run) => (isEquationRun(run) ? run.equation : run.text)).join('');

/** Los tramos del texto de un nodo. `base` es el formato con que nace (un título, en negrita). */
export function readRichText(node: Labelled, base: TextMarks = {}): RichRun[] {
  const stored = parseRuns(node.props[RICH_TEXT_KEY]);
  if (stored && plainText(stored) === node.label) return stored;
  return node.label ? [{ text: node.label, ...base }] : [];
}

/** La etiqueta y las propiedades del nodo con ese texto. Si no tiene más formato que `base`, queda como texto simple. */
export function withRichText(node: Labelled, runs: readonly RichRun[], base: TextMarks = {}): Labelled {
  const tidy = tidyRuns(runs);
  const { [RICH_TEXT_KEY]: _previous, ...props } = node.props;
  const isPlain = tidy.every((run) => !isEquationRun(run) && sameMarks(run, base));
  return { label: plainText(tidy), props: isPlain ? props : { ...props, [RICH_TEXT_KEY]: tidy } };
}

/** Si todo el texto lleva ese formato (los espacios y las ecuaciones no cuentan). */
export function hasMark(runs: readonly RichRun[], mark: TextMark): boolean {
  const words = runs.filter((run): run is TextRun => !isEquationRun(run) && run.text.trim() !== '');
  return words.length > 0 && words.every((run) => run[mark]);
}

/** Pone o quita un formato a todo el texto. */
export function withMark(runs: readonly RichRun[], mark: TextMark, on: boolean): RichRun[] {
  return runs.map((run) => {
    if (isEquationRun(run)) return run;
    const { [mark]: _previous, ...rest } = run;
    return on ? { ...rest, [mark]: true } : rest;
  }) as RichRun[];
}

const sameMarks = (a: TextMarks, b: TextMarks) => TEXT_MARKS.every((mark) => Boolean(a[mark]) === Boolean(b[mark]));

/** Junta los tramos seguidos con el mismo formato y quita los vacíos y los espacios de los extremos. */
function tidyRuns(runs: readonly RichRun[]): RichRun[] {
  const merged: RichRun[] = [];
  for (const run of runs) {
    if (isEquationRun(run)) {
      if (run.equation.trim()) merged.push({ equation: run.equation.trim() });
      continue;
    }
    const last = merged.at(-1);
    if (last && !isEquationRun(last) && sameMarks(last, run)) merged[merged.length - 1] = { ...last, text: last.text + run.text };
    else if (run.text) merged.push(run);
  }
  return trimEnds(merged);
}

function trimEnds(runs: RichRun[]): RichRun[] {
  // Conserva tabulaciones (\t) para permitir sangría al inicio o final del texto.
  const first = runs[0];
  if (first && !isEquationRun(first)) {
    const text = first.text.replace(/^[ \n\r]+/, '');
    if (!text) return trimEnds(runs.slice(1));
    runs = [{ ...first, text }, ...runs.slice(1)];
  }
  const last = runs.at(-1);
  if (last && !isEquationRun(last)) {
    const text = last.text.replace(/[ \n\r]+$/, '');
    if (!text) return trimEnds(runs.slice(0, -1));
    runs = [...runs.slice(0, -1), { ...last, text }];
  }
  return runs;
}

/** Los tramos guardados, o null si no son válidos (un archivo editado a mano). */
function parseRuns(value: unknown): RichRun[] | null {
  if (!Array.isArray(value)) return null;
  const runs: RichRun[] = [];
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null) return null;
    const { text, equation, ...marks } = item as Record<string, unknown>;
    if (typeof equation === 'string') runs.push({ equation });
    else if (typeof text === 'string') runs.push({ text, ...Object.fromEntries(TEXT_MARKS.filter((mark) => marks[mark] === true).map((mark) => [mark, true])) });
    else return null;
  }
  return runs;
}
