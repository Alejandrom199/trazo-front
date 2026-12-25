import { parseColor } from './color';
import type { DiagramEdge } from './diagram';

/**
 * Colores que el usuario puede dar a formas y flechas. Se guarda la clave y no el
 * color: cada tema define el suyo en index.css (--color-mark-*), así se distinguen
 * igual en claro y en oscuro.
 */
export interface PaletteColor {
  id: string;
  label: string;
  css: string;
}

export const PALETTE: readonly PaletteColor[] = [
  { id: 'gray', label: 'Gris', css: 'var(--color-mark-gray)' },
  { id: 'blue', label: 'Azul', css: 'var(--color-mark-blue)' },
  { id: 'teal', label: 'Turquesa', css: 'var(--color-mark-teal)' },
  { id: 'green', label: 'Verde', css: 'var(--color-mark-green)' },
  { id: 'yellow', label: 'Amarillo', css: 'var(--color-mark-yellow)' },
  { id: 'orange', label: 'Naranja', css: 'var(--color-mark-orange)' },
  { id: 'red', label: 'Rojo', css: 'var(--color-mark-red)' },
  { id: 'pink', label: 'Rosado', css: 'var(--color-mark-pink)' },
  { id: 'purple', label: 'Morado', css: 'var(--color-mark-purple)' },
];

/** Propiedad de una flecha con la clave de su color, o uno escrito a mano (hex o rgba); sin ella, usa el del tema. */
export const EDGE_COLOR_KEY = 'color';

export function readEdgeColor(edge: DiagramEdge): PaletteColor | null {
  const value = edge.props[EDGE_COLOR_KEY];
  const custom = parseColor(value);
  return PALETTE.find((color) => color.id === value) ?? (custom ? { id: custom, label: custom, css: custom } : null);
}

/** Propiedades de la flecha con ese color; null le devuelve el del tema. */
export function withEdgeColor(edge: DiagramEdge, colorId: string | null): Record<string, unknown> {
  const { [EDGE_COLOR_KEY]: _previous, ...props } = edge.props;
  return colorId === null ? props : { ...props, [EDGE_COLOR_KEY]: colorId };
}
