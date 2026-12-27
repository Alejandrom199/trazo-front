import { readTextProperty } from '@/core/registry';
import { isInput, neuronName, parseNumber, usesSigmoid, type Neuron, type NeuronNet, type Parameters, type Results } from './neurons';
import * as P from './properties';

/**
 * Cómo aprende una red dibujada neurona por neurona: mide el error de la salida, reparte la
 * culpa hacia atrás (backpropagation) y corrige cada peso y cada sesgo en contra de su
 * pendiente. Solo funciones puras; quién las cuenta paso a paso es lesson.ts.
 */

/** La respuesta correcta de cada neurona unida al error. */
export type Answers = ReadonlyMap<string, number>;

export interface Gradients {
  /** Culpa de cada neurona: cuánto cambia el error si su suma sube un poco (dL/dz). */
  deltas: ReadonlyMap<string, number>;
  /** Pendiente de cada peso y de cada sesgo (dL/dw y dL/db). */
  weights: ReadonlyMap<string, number>;
  biases: ReadonlyMap<string, number>;
}

/** ln(0) es infinito: una predicción de 0 o 1 exactos se aparta lo mínimo. */
const NEARLY_ZERO = 1e-12;
const safe = (prediction: number) => Math.min(1 - NEARLY_ZERO, Math.max(NEARLY_ZERO, prediction));

/** Entropía cruzada binaria de una predicción. */
export const lossOf = (prediction: number, answer: number): number => -(answer * Math.log(safe(prediction)) + (1 - answer) * Math.log(1 - safe(prediction)));

export const totalLoss = (answers: Answers, results: Results): number => [...answers].reduce((total, [id, answer]) => total + lossOf(results.get(id)!.a!, answer), 0);

/** Las neuronas que influyen en el error, de la salida hacia las entradas y por capas: primero las que están a menos pasos de entregar. */
export function backwardLayers({ order, targets }: NeuronNet): Neuron[][] {
  const depth = new Map<string, number>();
  for (const neuron of order) depth.set(neuron.node.id, isInput(neuron) ? 0 : 1 + Math.max(...neuron.incoming.map((edge) => depth.get(edge.sourceId)!)));
  const involved = new Set<string>();
  for (const neuron of [...order].reverse()) {
    if (targets.has(neuron.node.id) || neuron.outgoing.some((edge) => involved.has(edge.targetId))) involved.add(neuron.node.id);
  }
  const layers = new Map<number, Neuron[]>();
  for (const neuron of order) {
    if (isInput(neuron) || !involved.has(neuron.node.id)) continue;
    const level = depth.get(neuron.node.id)!;
    layers.set(level, [...(layers.get(level) ?? []), neuron]);
  }
  return [...layers].sort(([a], [b]) => b - a).map(([, neurons]) => neurons);
}

/** Todas las pendientes con una sola pasada hacia atrás. */
export function backpropagate(net: NeuronNet, answers: Answers, parameters: Parameters, results: Results): Gradients {
  const deltas = new Map<string, number>();
  const weights = new Map<string, number>();
  const biases = new Map<string, number>();
  for (const { node, incoming, outgoing } of backwardLayers(net).flat()) {
    const a = results.get(node.id)!.a!;
    const answer = answers.get(node.id);
    const fromNext = outgoing.reduce((total, edge) => total + (deltas.get(edge.targetId) ?? 0) * parameters.weights.get(edge.id)!, 0);
    const delta = (answer === undefined ? 0 : a - answer) + fromNext * a * (1 - a);
    deltas.set(node.id, delta);
    biases.set(node.id, delta);
    for (const edge of incoming) weights.set(edge.id, delta * results.get(edge.sourceId)!.a!);
  }
  return { deltas, weights, biases };
}

/** Descenso de gradiente: cada parámetro se mueve en contra de su pendiente. */
export function correct(parameters: Parameters, gradients: Pick<Gradients, 'weights' | 'biases'>, rate: number): Parameters {
  const move = (values: ReadonlyMap<string, number>, slopes: ReadonlyMap<string, number>) => new Map([...values].map(([id, value]) => [id, value - rate * (slopes.get(id) ?? 0)]));
  return { weights: move(parameters.weights, gradients.weights), biases: move(parameters.biases, gradients.biases) };
}

export const learningRate = ({ error }: NeuronNet): number | null => (error ? parseNumber(readTextProperty(error, P.learningRate)) : null);

/** Las respuestas correctas escritas en las flechas que llegan al error. */
export const writtenAnswers = ({ targets }: NeuronNet): Answers => new Map([...targets].map(([id, edge]) => [id, parseNumber(edge.label)!]));

/** Por qué la red no puede entrenarse, aunque el error esté unido; null si puede. */
export function trainingProblem(net: NeuronNet): string | null {
  const rate = learningRate(net);
  if (rate === null || rate <= 0) return 'La tasa de aprendizaje debe ser un número mayor que 0.';
  for (const edge of net.targets.values()) {
    const answer = parseNumber(edge.label);
    if (answer === null || answer < 0 || answer > 1) return `La respuesta correcta, «${edge.label.trim()}», debe estar entre 0 y 1.`;
  }
  const stepped = backwardLayers(net).flat().find((neuron) => !usesSigmoid(neuron));
  return stepped ? `${neuronName(stepped)} usa el escalón: un cambio pequeño no se nota en su salida y no hay cómo repartirle el error. Elige la sigmoide.` : null;
}
