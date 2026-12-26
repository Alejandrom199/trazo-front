/**
 * Forma de un dato: cuántos valores tiene en cada dimensión, sin contar el lote.
 * Una imagen es alto × ancho × canales; un texto, palabras × valores por palabra.
 */
export type Shape = readonly number[];

const MAX_DIMENSIONS = 4;

/** Lee «28 × 28 × 1» (también con x, * o comas); null si no son enteros positivos. */
export function parseShape(text: string): Shape | null {
  const parts = text.trim().split(/\s*[×x*,;]\s*/i);
  if (parts.length > MAX_DIMENSIONS || !parts.every((part) => /^\d+$/.test(part))) return null;
  const shape = parts.map(Number);
  return shape.every((size) => Number.isSafeInteger(size) && size > 0) ? shape : null;
}

/** Con espacio fijo entre miles desde cinco cifras, como pide la ortografía: 1290, 34 826. */
export const formatCount = (count: number): string =>
  count < 10_000 ? String(count) : String(count).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

export const formatShape = (shape: Shape): string => shape.map(formatCount).join(' × ');

export const valuesIn = (shape: Shape): number => shape.reduce((total, size) => total * size, 1);

export const sameShape = (a: Shape, b: Shape): boolean => a.length === b.length && a.every((size, index) => size === b[index]);

/** Alto × ancho × canales. */
export const isImage = (shape: Shape): boolean => shape.length === 3;
/** Pasos × valores por paso: un texto ya incrustado o una serie de tiempo. */
export const isSequence = (shape: Shape): boolean => shape.length === 2;
