import type { Diagram } from '@/core/model';
import type { EdgeDetail, NodeDetail } from '@/core/registry';
import { NeuralArtifact as N } from './artifactTypes';
import { chosenStep, lessonCardDetail } from './lessonCard';
import { readLesson, type Lesson, type LessonStep, type StepKind } from './lesson';
import { describeLayers, layerTextLines } from './network';
import { activate, asGiven, formatNumber, givenValue, inputCombinations, isInput, MAX_COMBINED_INPUTS, neuronProblem, plainName, readNeurons, writtenParameters, type Neuron, type NeuronNet, type Parameters } from './neurons';
import { fitsOnCanvas, weightSymbol } from './notation';
import { learningRate, trainingProblem } from './training';

/** Lo que cada figura y cada flecha muestra calculado: la forma de una capa, o la cuenta de una red de neuronas hasta el paso que se está viendo. */

/** Nombres de los datos de una neurona y del error; la figura los busca por aquí. */
export const FACT = { sum: 'Suma (z)', value: 'Vale (a)', bias: 'Sesgo (b)', newBias: 'Sesgo nuevo', delta: 'Culpa (δ)', loss: 'Pérdida (L)', rate: 'Tasa (η)' } as const;

export const factOf = (detail: NodeDetail | undefined, name: string): string | undefined => detail?.facts.find((fact) => fact.name === name)?.value;

/** Qué parte de la lección ya pasó. Sin un paso elegido se ve la ida y la vuelta, con los parámetros de partida. */
interface Progress {
  lesson: Lesson | null;
  current: LessonStep | null;
  has: (kind: StepKind, nodeId?: string) => boolean;
}

const LATER: ReadonlySet<StepKind> = new Set<StepKind>(['update', 'check', 'repeat']);

function progressOf(diagram: Diagram): Progress {
  const lesson = readLesson(diagram);
  if (typeof lesson === 'string') return { lesson: null, current: null, has: () => false };
  const current = chosenStep(diagram, lesson);
  const done = current ? lesson.steps.slice(0, lesson.steps.indexOf(current) + 1) : lesson.steps.filter((step) => !LATER.has(step.kind));
  return { lesson, current, has: (kind, nodeId) => done.some((step) => step.kind === kind && (nodeId === undefined || step.nodeIds[0] === nodeId)) };
}

export const describeNeural = (diagram: Diagram): ReadonlyMap<string, NodeDetail> => new Map([...describeLayers(diagram), ...describeNeurons(diagram)]);

export function describeNeurons(diagram: Diagram): ReadonlyMap<string, NodeDetail> {
  const net = readNeurons(diagram);
  const progress = progressOf(diagram);
  const details = new Map<string, NodeDetail>();
  for (const neuron of net.neurons.values()) details.set(neuron.node.id, neuronDetail(net, neuron, progress));
  for (const node of diagram.nodes) {
    if (node.artifactType === N.lesson) details.set(node.id, lessonCardDetail(readLesson(diagram), progress.current));
    if (node.artifactType === N.neuronError) details.set(node.id, node === net.error ? errorDetail(net, progress) : { short: '', facts: [], problem: 'La red ya tiene otro error: usa uno solo.' });
    if (node.artifactType === N.truthTable) details.set(node.id, tableDetail(net, progress));
  }
  return details;
}

function neuronDetail(net: NeuronNet, neuron: Neuron, { lesson, current, has }: Progress): NodeDetail {
  const { id } = neuron.node;
  const problem = neuronProblem(neuron);
  // Tras la comprobación se ve la ida con los parámetros nuevos.
  const result = (has('check') ? lesson?.training?.nextResults : lesson?.results)?.get(id);
  const fact = (name: string, value: number | null | undefined) => (value === null || value === undefined ? [] : [{ name, value: formatNumber(value) }]);
  const input = isInput(neuron);
  const value = input ? givenValue(neuron) : has('activation', id) ? result?.a : undefined;
  return {
    short: value === null || value === undefined ? '' : formatNumber(value),
    facts: [
      ...(input ? [] : fact(FACT.bias, writtenParameters(net).biases.get(id))),
      ...(has('update') ? fact(FACT.newBias, lesson?.training?.next.biases.get(id)) : []),
      ...(has('sum', id) ? fact(FACT.sum, result?.z) : []),
      ...fact(FACT.value, value),
      ...(has('delta', id) ? fact(FACT.delta, lesson?.training?.gradients.deltas.get(id)) : []),
    ],
    ...(current?.nodeIds.includes(id) ? { active: true } : {}),
    ...(problem ? { problem } : {}),
  };
}

function errorDetail(net: NeuronNet, { lesson, current, has }: Progress): NodeDetail {
  const training = has('loss') ? lesson?.training : undefined;
  const loss = training ? formatNumber(has('check') ? training.nextLoss : training.loss) : '';
  const rate = learningRate(net);
  const problem = net.targets.size === 0 ? 'Une aquí la salida de la red.' : trainingProblem(net);
  return {
    short: loss,
    facts: [...(loss ? [{ name: FACT.loss, value: loss }] : []), ...(rate === null ? [] : [{ name: FACT.rate, value: formatNumber(rate) }])],
    ...(current?.nodeIds.includes(net.error!.id) ? { active: true } : {}),
    ...(problem ? { problem } : {}),
  };
}

/** Encabezado y una fila por combinación; `short` es la fila de los valores que tienen ahora las entradas. */
function tableDetail(net: NeuronNet, { lesson, has }: Progress): NodeDetail {
  const parameters: Parameters = (has('check') && lesson?.training?.next) || writtenParameters(net);
  const names = (neurons: readonly Neuron[]) => neurons.map(plainName).join(', ');
  const join = (values: readonly (number | null)[]) => values.map((value) => (value === null ? '?' : formatNumber(value))).join(', ');
  const combinations = net.outputs.length > 0 ? inputCombinations(net) : [];
  const rows = combinations.map((values) => {
    const results = activate(net, asGiven(net, values), parameters);
    return { name: join(values), value: join(net.outputs.map(({ node }) => results.get(node.id)!.a)) };
  });
  return {
    short: join(net.inputs.map(givenValue)),
    facts: rows.length > 0 ? [{ name: names(net.inputs), value: names(net.outputs) }, ...rows] : [],
    ...(net.inputs.length > MAX_COMBINED_INPUTS ? { problem: `La tabla admite hasta ${MAX_COMBINED_INPUTS} entradas, y la red tiene ${net.inputs.length}.` } : {}),
  };
}

/** Cada peso con su símbolo y, cuando ya se calcularon, su pendiente o su valor nuevo. */
export function describeNeuralEdges(diagram: Diagram): ReadonlyMap<string, EdgeDetail> {
  const net = readNeurons(diagram);
  const { lesson, has } = progressOf(diagram);
  const details = new Map<string, EdgeDetail>();
  for (const edge of net.targets.values()) details.set(edge.id, { symbol: 'y' });
  for (const { incoming } of net.neurons.values()) {
    for (const edge of incoming) {
      const slope = has('gradient', edge.targetId) ? lesson?.training?.gradients.weights.get(edge.id) : undefined;
      const updated = has('update') ? lesson?.training?.next.weights.get(edge.id) : undefined;
      details.set(edge.id, {
        ...(fitsOnCanvas(net, edge) ? { symbol: weightSymbol(net, edge) } : {}),
        ...(updated !== undefined ? { note: { text: `nuevo ${formatNumber(updated)}`, tone: 'accent' } } : slope !== undefined ? { note: { text: `pendiente ${formatNumber(slope)}`, tone: 'danger' } } : {}),
      });
    }
  }
  return details;
}

/** Lo mismo como renglones bajo su nombre, para exportar el diagrama como texto. */
export function neuralTextLines(diagram: Diagram, nodeId: string): string[] {
  const detail = describeNeurons(diagram).get(nodeId);
  const type = diagram.nodes.find((node) => node.id === nodeId)?.artifactType;
  if (!detail) return layerTextLines(diagram, nodeId);
  if (type === N.lesson) return detail.short ? [detail.short] : [];
  return detail.facts.map(({ name, value }) => `${name}: ${value}`);
}
