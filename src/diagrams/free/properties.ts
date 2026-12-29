import { inkOn, PALETTE, parseColor, type DiagramNode } from '@/core/model';
import { readSelectProperty, type NumberPropertyDefinition, type SelectPropertyDefinition, type TextPropertyDefinition } from '@/core/registry';

/** Propiedades que el usuario ajusta en las formas, textos, anotaciones y ecuaciones del diagrama libre. */

const fontSize = (defaultValue: number): NumberPropertyDefinition => ({
  kind: 'number', key: 'fontSize', label: 'Tamaño del texto', min: 8, max: 96, defaultValue, unit: 'px',
});
export const shapeFontSize = fontSize(13);
export const textFontSize = fontSize(15);
export const headingFontSize = fontSize(26);
export const equationFontSize = fontSize(22);

/** Las formas nacen con el texto centrado; los textos sueltos, a la izquierda. */
const alignment = (defaultValue: string): SelectPropertyDefinition => ({
  kind: 'select', key: 'align', label: 'Alineación', defaultValue,
  options: [
    { value: 'left', label: 'Izquierda' },
    { value: 'center', label: 'Centro' },
    { value: 'right', label: 'Derecha' },
    { value: 'justify', label: 'Justificada' },
  ],
});
export const textAlign = alignment('left');
export const shapeAlign = alignment('center');

const verticalAlignment = (defaultValue: string): SelectPropertyDefinition => ({
  kind: 'select', key: 'verticalAlign', label: 'Alineación vertical', defaultValue,
  options: [
    { value: 'top', label: 'Arriba' },
    { value: 'middle', label: 'En medio' },
    { value: 'bottom', label: 'Abajo' },
  ],
});
export const middleAlign = verticalAlignment('middle');
export const topAlign = verticalAlignment('top');

/** El valor de una alineación vertical como lo pide un contenedor flex. */
export const flexAlign = (value: string): 'flex-start' | 'center' | 'flex-end' => (value === 'top' ? 'flex-start' : value === 'bottom' ? 'flex-end' : 'center');

/** El color se mezcla con el fondo de las figuras, para que el texto se siga leyendo encima. En oklab: oklch mezclaría también el tono. */
const tint = (color: string) => `color-mix(in oklab, ${color} 24%, var(--shape-fill-base))`;

/** Un color de la paleta o uno escrito a mano (hex, rgb o rgba), que se usa tal cual. */
const colorProperty = (key: string, label: string, options: SelectPropertyDefinition['options'], defaultValue = 'plain'): SelectPropertyDefinition => ({
  kind: 'select', key, label, defaultValue, options, allowsCustomColor: true,
});

export const shapeFill = colorProperty('fill', 'Relleno', [
  { value: 'plain', label: 'Normal', swatch: 'var(--color-shape-fill)' },
  { value: 'none', label: 'Sin relleno', swatch: 'transparent' },
  ...PALETTE.map(({ id, label, css }) => ({ value: id, label, swatch: tint(css) })),
]);

const solidOptions = (plain: string) => [
  { value: 'plain', label: 'Normal', swatch: plain },
  ...PALETTE.map(({ id, label, css }) => ({ value: id, label, swatch: css })),
];
const strokeOptions = solidOptions('var(--color-shape-stroke)');

export const shapeStroke = colorProperty('stroke', 'Borde', [strokeOptions[0]!, { value: 'none', label: 'Sin borde', swatch: 'transparent' }, ...strokeOptions.slice(1)]);

/** Una línea suelta es solo trazo: sin él no se vería. */
export const lineStroke = colorProperty('stroke', 'Color', strokeOptions);

export const drawingTip: SelectPropertyDefinition = {
  kind: 'select', key: 'tip', label: 'Punta', defaultValue: 'pen',
  options: [
    { value: 'pen', label: 'Pluma' },
    { value: 'marker', label: 'Marcador (translúcido)' },
  ],
};
export const drawingWidth: NumberPropertyDefinition = {
  kind: 'number', key: 'strokeWidth', label: 'Grosor', min: 1, max: 60, defaultValue: 3, unit: 'px', slider: true, sliderEnds: ['Más fino', 'Más grueso'],
};

/** Relleno pleno, sin mezclar, de los números y las señales. */
export const solidFill = (defaultValue: string) => colorProperty('fill', 'Color', solidOptions('var(--color-accent)'), defaultValue);

export const textColor = colorProperty('textColor', 'Color del texto', solidOptions('var(--color-ink-900)'));

export const windowTitle: TextPropertyDefinition = {
  kind: 'text', key: 'windowTitle', label: 'Título de la ventana', defaultValue: 'Ventana', placeholder: 'Sin título',
};

export const windowTitleFontSize: NumberPropertyDefinition = {
  kind: 'number', key: 'titleFontSize', label: 'Tamaño del título', min: 8, max: 48, defaultValue: 12, unit: 'px',
};

export const windowTitleAlign: SelectPropertyDefinition = {
  kind: 'select', key: 'titleAlign', label: 'Alineación del título', defaultValue: 'left',
  options: [
    { value: 'left', label: 'Izquierda' },
    { value: 'center', label: 'Centro' },
    { value: 'right', label: 'Derecha' },
  ],
};

/** Fondo de la barra superior de una ventana, distinto al de la pantalla interior en ambos temas. */
const WINDOW_BAR_FILL = 'color-mix(in oklab, var(--color-ink-900) 9%, var(--shape-fill-base))';

export const windowBarFill = colorProperty('barFill', 'Relleno de la barra', [
  { value: 'plain', label: 'Normal', swatch: WINDOW_BAR_FILL },
  { value: 'none', label: 'Sin relleno', swatch: 'transparent' },
  ...PALETTE.map(({ id, label, css }) => ({ value: id, label, swatch: tint(css) })),
]);

export const windowBarTextColor = colorProperty('barTextColor', 'Color del título', solidOptions('var(--color-ink-900)'));

export const swatchOf = (node: DiagramNode, property: SelectPropertyDefinition): string => {
  const value = readSelectProperty(node, property);
  return property.options.find((option) => option.value === value)?.swatch ?? value;
};

export const fillColor = (node: DiagramNode, property: SelectPropertyDefinition = shapeFill): string => swatchOf(node, property);

/** Color elegido para el trazo, o null si usa el del tema (que además cambia al seleccionar la figura). */
export const chosenStroke = (node: DiagramNode, property: SelectPropertyDefinition = shapeStroke): string | null =>
  readSelectProperty(node, property) === 'plain' ? null : swatchOf(node, property);

/** Color del texto: el elegido o, sobre un relleno escrito a mano, el que se lea encima. null = el del tema. */
export function chosenInk(
  node: DiagramNode,
  color: SelectPropertyDefinition = textColor,
  fillProperty: SelectPropertyDefinition = shapeFill,
): string | null {
  if (readSelectProperty(node, color) !== color.defaultValue) return swatchOf(node, color);
  const fill = parseColor(readSelectProperty(node, fillProperty));
  return fill && inkOn(fill);
}

export const lineDirection: SelectPropertyDefinition = {
  kind: 'select', key: 'direction', label: 'Dirección', defaultValue: 'horizontal',
  hint: 'En vertical o diagonal, estira su recuadro para darle largo.',
  options: [
    { value: 'horizontal', label: 'Horizontal' },
    { value: 'vertical', label: 'Vertical' },
    { value: 'down', label: 'Diagonal hacia abajo' },
    { value: 'up', label: 'Diagonal hacia arriba' },
  ],
};

export const dimensionDirection: SelectPropertyDefinition = {
  kind: 'select', key: 'direction', label: 'Dirección', defaultValue: 'horizontal',
  options: [
    { value: 'horizontal', label: 'Horizontal' },
    { value: 'vertical', label: 'Vertical' },
  ],
};

export const lineTips: SelectPropertyDefinition = {
  kind: 'select', key: 'tips', label: 'Puntas', defaultValue: 'none',
  options: [
    { value: 'none', label: 'Sin puntas' },
    { value: 'end', label: 'Al final' },
    { value: 'both', label: 'En ambos extremos' },
  ],
};

export const calloutTail: SelectPropertyDefinition = {
  kind: 'select', key: 'tail', label: 'Hacia dónde señala', defaultValue: 'bottomLeft',
  options: [
    { value: 'bottomLeft', label: 'Abajo a la izquierda' },
    { value: 'bottomRight', label: 'Abajo a la derecha' },
    { value: 'topLeft', label: 'Arriba a la izquierda' },
    { value: 'topRight', label: 'Arriba a la derecha' },
  ],
};

export const braceSide: SelectPropertyDefinition = {
  kind: 'select', key: 'side', label: 'Qué lado abarca', defaultValue: 'left',
  options: [
    { value: 'left', label: 'Lo que está a su izquierda' },
    { value: 'right', label: 'Lo que está a su derecha' },
    { value: 'top', label: 'Lo que está encima' },
    { value: 'bottom', label: 'Lo que está debajo' },
  ],
};
