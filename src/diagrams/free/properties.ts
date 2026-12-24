import { PALETTE, type DiagramNode } from '@/core/model';
import { readSelectProperty, type NumberPropertyDefinition, type SelectPropertyDefinition } from '@/core/registry';

/** Propiedades que el usuario ajusta en las formas, textos y ecuaciones del diagrama libre. */

const fontSize = (defaultValue: number): NumberPropertyDefinition => ({
  kind: 'number', key: 'fontSize', label: 'Tamaño del texto', min: 8, max: 96, defaultValue, unit: 'px',
});
export const shapeFontSize = fontSize(13);
export const textFontSize = fontSize(15);
export const headingFontSize = fontSize(26);
export const equationFontSize = fontSize(22);

export const textAlign: SelectPropertyDefinition = {
  kind: 'select', key: 'align', label: 'Alineación', defaultValue: 'left',
  options: [
    { value: 'left', label: 'Izquierda' },
    { value: 'center', label: 'Centro' },
    { value: 'right', label: 'Derecha' },
  ],
};

/** El color se mezcla con el fondo de las figuras, para que el texto se siga leyendo encima. En oklab: oklch mezclaría también el tono. */
const tint = (color: string) => `color-mix(in oklab, ${color} 24%, var(--shape-fill-base))`;

export const shapeFill: SelectPropertyDefinition = {
  kind: 'select', key: 'fill', label: 'Relleno', defaultValue: 'plain',
  options: [
    { value: 'plain', label: 'Normal', swatch: 'var(--color-shape-fill)' },
    { value: 'none', label: 'Sin relleno', swatch: 'transparent' },
    ...PALETTE.map(({ id, label, css }) => ({ value: id, label, swatch: tint(css) })),
  ],
};

const strokeOptions = [
  { value: 'plain', label: 'Normal', swatch: 'var(--color-shape-stroke)' },
  ...PALETTE.map(({ id, label, css }) => ({ value: id, label, swatch: css })),
];

export const shapeStroke: SelectPropertyDefinition = {
  kind: 'select', key: 'stroke', label: 'Borde', defaultValue: 'plain',
  options: [strokeOptions[0]!, { value: 'none', label: 'Sin borde', swatch: 'transparent' }, ...strokeOptions.slice(1)],
};

/** Una línea suelta es solo trazo: sin él no se vería. */
export const lineStroke: SelectPropertyDefinition = { ...shapeStroke, label: 'Color', options: strokeOptions };

const swatchOf = (node: DiagramNode, property: SelectPropertyDefinition): string => {
  const value = readSelectProperty(node, property);
  return property.options.find((option) => option.value === value)!.swatch!;
};

export const fillColor = (node: DiagramNode): string => swatchOf(node, shapeFill);

/** Color elegido para el trazo, o null si usa el del tema (que además cambia al seleccionar la figura). */
export const chosenStroke = (node: DiagramNode, property: SelectPropertyDefinition = shapeStroke): string | null =>
  readSelectProperty(node, property) === property.defaultValue ? null : swatchOf(node, property);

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

export const lineTips: SelectPropertyDefinition = {
  kind: 'select', key: 'tips', label: 'Puntas', defaultValue: 'none',
  options: [
    { value: 'none', label: 'Sin puntas' },
    { value: 'end', label: 'Al final' },
    { value: 'both', label: 'En ambos extremos' },
  ],
};
