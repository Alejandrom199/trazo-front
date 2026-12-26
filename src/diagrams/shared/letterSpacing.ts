import type { CSSProperties } from 'react';
import type { DiagramNode } from '@/core/model';
import { readNumberProperty, type NumberPropertyDefinition } from '@/core/registry';

/** Espacio entre las letras de un texto o ecuación, en % del tamaño de letra: al agrandarla se mantiene la proporción. */
export const letterSpacing: NumberPropertyDefinition = {
  kind: 'number', key: 'letterSpacing', label: 'Espaciado entre letras', min: -10, max: 100, defaultValue: 0, unit: '%', slider: true, sliderEnds: ['Más juntas', 'Más separadas'],
};

/** Un nodo o una flecha: los dos lo guardan en sus propiedades. */
type TextOwner = Pick<DiagramNode, 'props'>;

/** El espaciado elegido, en veces el tamaño de letra (em). */
export const spacingOf = (owner: TextOwner): number => readNumberProperty(owner, letterSpacing) / 100;

export const spacingStyle = (owner: TextOwner): CSSProperties => ({ letterSpacing: `${spacingOf(owner)}em` });

/**
 * El navegador también deja el espacio tras la última letra: se le resta para que el texto
 * siga centrado. La variable la usan los acentos de las ecuaciones (index.css) por lo mismo.
 */
export const centeredSpacingStyle = (owner: TextOwner): CSSProperties =>
  ({ ...spacingStyle(owner), marginRight: `${-spacingOf(owner)}em`, '--letter-spacing': `${spacingOf(owner)}em` }) as CSSProperties;
