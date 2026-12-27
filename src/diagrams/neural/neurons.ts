import { nodeName, type Diagram, type DiagramEdge, type DiagramNode } from '@/core/model';
import { readSelectProperty, readTextProperty } from '@/core/registry';
import { NeuralArtifact as N } from './artifactTypes';
import { inCalculationOrder } from './network';
import * as P from './properties';

/**
 * Redes pequeñas dibujadas neurona por neurona. A diferencia de las capas, aquí sí se hace la
 * cuenta: cada neurona suma lo que le llega por sus pesos, más su sesgo (z), y entrega su
 * activación (a). Las que no reciben nada son las entradas, y su valor lo escribe el usuario.
 * El error, si está dibujado, compara la salida con la respuesta correcta (ver training.ts).
 */
export interface Neuron {
  node: DiagramNode;
  incoming: DiagramEdge[];
  outgoing: DiagramEdge[];
}

export interface NeuronNet {
  neurons: ReadonlyMap<string, Neuron>;
  /** Cada neurona después de todas las que la alimentan. */
  order: Neuron[];
  /** Las que forman un ciclo o dependen de él: no hay por dónde empezar la cuenta. */
  cyclic: Neuron[];
  /** De arriba abajo, como se leen. */
  inputs: Neuron[];
  outputs: Neuron[];
  /** Donde se mide el error, y la flecha con la respuesta correcta de cada neurona que llega ahí. */
  error: DiagramNode | null;
  targets: ReadonlyMap<string, DiagramEdge>;
}

/** Resultado de una neurona; null si no se puede saber. Las entradas no suman: solo tienen `a`. */
export interface Activation {
  z: number | null;
  a: number | null;
}
export type Results = ReadonlyMap<string, Activation>;

/** Lo que la red aprende: el peso de cada flecha y el sesgo de cada neurona. Falta lo que no sea un número. */
export interface Parameters {
  weights: ReadonlyMap<string, number>;
  biases: ReadonlyMap<string, number>;
}

const byHeight = (a: Neuron, b: Neuron) => a.node.position.y - b.node.position.y;

const cache = new WeakMap<Diagram, NeuronNet>();

export function readNeurons(diagram: Diagram): NeuronNet {
  const known = cache.get(diagram);
  if (known) return known;
  const neurons = new Map<string, Neuron>(diagram.nodes.filter((node) => node.artifactType === N.neuron).map((node) => [node.id, { node, incoming: [], outgoing: [] }]));
  const error = diagram.nodes.find((node) => node.artifactType === N.neuronError) ?? null;
  const targets = new Map<string, DiagramEdge>();
  for (const edge of diagram.edges) {
    if (edge.artifactType === N.target && edge.targetId === error?.id && neurons.has(edge.sourceId)) targets.set(edge.sourceId, edge);
    if (edge.artifactType !== N.weight || !neurons.has(edge.sourceId) || !neurons.has(edge.targetId)) continue;
    neurons.get(edge.sourceId)!.outgoing.push(edge);
    neurons.get(edge.targetId)!.incoming.push(edge);
  }
  const order = inCalculationOrder(neurons);
  const placed = new Set(order);
  const net: NeuronNet = {
    neurons,
    order,
    cyclic: [...neurons.values()].filter((neuron) => !placed.has(neuron)),
    inputs: order.filter(isInput).sort(byHeight),
    outputs: order.filter((neuron) => !isInput(neuron) && neuron.outgoing.length === 0).sort(byHeight),
    error,
    targets,
  };
  cache.set(diagram, net);
  return net;
}

/** Un número escrito a mano: admite coma o punto decimal y el signo menos tipográfico. */
export function parseNumber(text: string): number | null {
  const clean = text.trim().replace('−', '-').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
}

/** Con cuatro decimales. El redondeo es solo para mostrar: las cuentas usan el valor completo. */
export const formatNumber = (value: number): string => String(Math.round(value * 10_000) / 10_000).replace('-', '−');

export const isInput = (neuron: Neuron): boolean => neuron.incoming.length === 0;
export const plainName = ({ node }: Neuron): string => nodeName(node, 'Neurona');
export const neuronName = (neuron: Neuron): string => `«${plainName(neuron)}»`;
export const usesSigmoid = ({ node }: Pick<Neuron, 'node'>): boolean => readSelectProperty(node, P.neuronActivation) === 'sigmoid';
export const givenValue = ({ node }: Neuron): number | null => parseNumber(readTextProperty(node, P.neuronValue));

/** Los pesos y sesgos escritos en el diagrama. */
export function writtenParameters({ order, cyclic }: NeuronNet): Parameters {
  const weights = new Map<string, number>();
  const biases = new Map<string, number>();
  for (const neuron of [...order, ...cyclic]) {
    if (isInput(neuron)) continue;
    const bias = parseNumber(readTextProperty(neuron.node, P.bias));
    if (bias !== null) biases.set(neuron.node.id, bias);
    for (const edge of neuron.incoming) {
      const weight = parseNumber(edge.label);
      if (weight !== null) weights.set(edge.id, weight);
    }
  }
  return { weights, biases };
}

/** Los decimales no son exactos (0.1 + 0.2 − 0.3 no da 0): sin este margen, una suma justa no llegaría a 0. */
const ROUNDING = 1e-9;
const step = (z: number): number => Number(z >= -ROUNDING);
const sigmoid = (z: number): number => 1 / (1 + Math.exp(-z));

/** La cuenta de toda la red con esas entradas y esos parámetros. */
export function activate(net: NeuronNet, given: (input: Neuron) => number | null, { weights, biases } = writtenParameters(net)): Results {
  const results = new Map<string, Activation>();
  for (const neuron of net.order) {
    const { id } = neuron.node;
    if (isInput(neuron)) {
      results.set(id, { z: null, a: given(neuron) });
      continue;
    }
    const z = neuron.incoming.reduce<number | null>((total, edge) => {
      const value = results.get(edge.sourceId)!.a;
      const weight = weights.get(edge.id);
      return total === null || value === null || weight === undefined ? null : total + value * weight;
    }, biases.get(id) ?? null);
    results.set(id, { z, a: z === null ? null : usesSigmoid(neuron) ? sigmoid(z) : step(z) });
  }
  return results;
}

/** Lo escrito que no es un número y detiene la cuenta; null si todo está bien. */
export function neuronProblem(neuron: Neuron): string | null {
  if (isInput(neuron)) {
    const written = readTextProperty(neuron.node, P.neuronValue).trim();
    return written !== '' && parseNumber(written) === null ? `Su valor, «${written}», no es un número.` : null;
  }
  const bias = readTextProperty(neuron.node, P.bias);
  if (parseNumber(bias) === null) return `Su sesgo, «${bias}», no es un número.`;
  const wrong = neuron.incoming.find((edge) => parseNumber(edge.label) === null);
  if (!wrong) return null;
  return wrong.label.trim() ? `Le llega un peso que no es un número: «${wrong.label.trim()}».` : 'Le llega una flecha sin peso.';
}

/** Con más entradas, la tabla no cabría y el recorrido ofrecería demasiados ejemplos. */
export const MAX_COMBINED_INPUTS = 3;

/** Todas las combinaciones de 0 y 1 para las entradas; vacío si son demasiadas. */
export function inputCombinations({ inputs }: NeuronNet): number[][] {
  if (inputs.length === 0 || inputs.length > MAX_COMBINED_INPUTS) return [];
  return Array.from({ length: 2 ** inputs.length }, (_, row) => inputs.map((_input, column) => (row >> (inputs.length - 1 - column)) & 1));
}

/** Los valores de una combinación, en el orden de las entradas. */
export const asGiven = ({ inputs }: NeuronNet, values: readonly number[]) => (input: Neuron): number | null => values[inputs.indexOf(input)] ?? null;
