import type { DiagramEdge } from '@/core/model';
import { formatNumber, isInput, plainName, type Neuron, type NeuronNet } from './neurons';

/** Notación matemática (LaTeX) de una red dibujada neurona por neurona: w_{1A}, z_A, a_A, ŷ, δ_A. */

/** Un nombre corto va como símbolo; uno con espacios o signos, como texto. */
const asSubscript = (name: string): string => (/^[A-Za-z0-9]+$/.test(name) ? name : `\\text{${name.replace(/[\\{}$%#&_^~]/g, ' ')}}`);

/** «x1» se escribe x₁ y, en el subíndice de un peso, solo 1. */
const NUMBERED = /^([A-Za-z])(\d+)$/;
const inputSymbol = (name: string): string => (NUMBERED.test(name) ? name.replace(NUMBERED, '$1_{$2}') : asSubscript(name));
const shortName = (neuron: Neuron): string => (isInput(neuron) ? plainName(neuron).replace(NUMBERED, '$2') : plainName(neuron));

const withSubscript = (symbol: string) => (neuron: Neuron): string => `${symbol}_{${asSubscript(plainName(neuron))}}`;
export const sumSymbol = withSubscript('z');
export const biasSymbol = withSubscript('b');
export const deltaSymbol = withSubscript('\\delta');

/** Lo que entrega una neurona: una entrada, la predicción de la red o la activación de una oculta. */
export function valueSymbol(net: NeuronNet, neuron: Neuron): string {
  if (isInput(neuron)) return inputSymbol(plainName(neuron));
  if (!net.outputs.includes(neuron)) return withSubscript('a')(neuron);
  return net.outputs.length === 1 ? '\\hat{y}' : withSubscript('\\hat{y}')(neuron);
}

export const answerSymbol = (net: NeuronNet, neuron: Neuron): string => (net.targets.size === 1 ? 'y' : withSubscript('y')(neuron));

const endsOf = ({ neurons }: NeuronNet, edge: DiagramEdge): string[] => [edge.sourceId, edge.targetId].map((id) => shortName(neurons.get(id)!));

/** De dónde sale y a dónde llega: w_{1A}, o w_{A,sal} si algún nombre tiene varias letras. */
export function weightSymbol(net: NeuronNet, edge: DiagramEdge): string {
  const ends = endsOf(net, edge);
  return `w_{${ends.map(asSubscript).join(ends.every((name) => name.length === 1) ? '' : ',')}}`;
}

/** Con nombres largos, el símbolo taparía la flecha: ahí va solo el número. */
const MAX_NAME_ON_CANVAS = 4;
export const fitsOnCanvas = (net: NeuronNet, edge: DiagramEdge): boolean => endsOf(net, edge).every((name) => name.length <= MAX_NAME_ON_CANVAS);

/** El mismo número que en el lienzo; dentro de una suma o un producto, los negativos van entre paréntesis. */
export const tex = (value: number): string => formatNumber(value).replace('−', '-');
export const texFactor = (value: number): string => (tex(value).startsWith('-') ? `(${tex(value)})` : tex(value));

/** Varias igualdades, una por renglón y alineadas a la izquierda. */
export const lines = (rows: readonly string[]): string => (rows.length === 1 ? rows[0]! : `\\begin{aligned}${rows.map((row) => `& ${row}`).join(' \\\\ ')}\\end{aligned}`);

/* En texto corrido, fuera de las ecuaciones. */

/** «x1, x2 y b». */
export const listed = (parts: readonly string[]): string => (parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}`);
/** Cómo se nombra en los títulos: si la red tiene una sola salida, «la salida». */
export const roleName = (net: NeuronNet, neuron: Neuron): string => (net.outputs.length === 1 && net.outputs[0] === neuron ? 'la salida' : plainName(neuron));
export const factor = (value: number): string => (formatNumber(value).startsWith('−') ? `(${formatNumber(value)})` : formatNumber(value));

/* Ecuaciones de varios términos. */

/** Más términos no caben a lo ancho de la tarjeta. */
const TERMS_PER_LINE = 4;
export function sumOf(left: string, terms: readonly string[], result = ''): string {
  const rows = chunk(terms, TERMS_PER_LINE).map((part) => part.join(' + '));
  return lines([`${left} = ${rows[0]}${rows.length === 1 ? result : ''}`, ...rows.slice(1).map((row, index) => `\\quad + ${row}${index === rows.length - 2 ? result : ''}`)]);
}

/** Igualdades cortas, varias por renglón. */
export const sideBySide = (equations: readonly string[], perLine: number): string => lines(chunk(equations, perLine).map((part) => part.join(' \\qquad ')));

const COLUMNS_PER_TABLE = 9;
/** Tabla de una columna por dato, en letra algo menor; si son muchos, sigue debajo. */
export function table(header: readonly string[], columns: readonly (readonly string[])[]): string {
  const parts = chunk(columns, COLUMNS_PER_TABLE).map((part) => {
    const rows = header.map((title, row) => [`\\text{${title}}`, ...part.map((column) => column[row]!)].join(' & '));
    return `\\begin{array}{l|${'r'.repeat(part.length)}} ${rows[0]} \\\\ \\hline ${rows.slice(1).join(' \\\\ ')} \\end{array}`;
  });
  return `\\small ${parts.join(' \\\\[6pt] ')}`;
}

const chunk = <T>(items: readonly T[], size: number): T[][] => Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));
