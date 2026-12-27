import type { Diagram, Narration, NarrationKind } from '@/core/model';
import { MERGE_TYPES, NeuralArtifact as N } from './artifactTypes';
import { LAYERS, optimizerName } from './layers';
import { layerName, readNetwork, type Layer } from './network';
import { readLesson, stepText, type Lesson } from './lesson';
import { formatNumber, isInput, neuronName, readNeurons, usesSigmoid, writtenParameters, type Neuron, type NeuronNet } from './neurons';
import { listed } from './notation';
import { formatCount, formatShape } from './shape';

/** Narrador de la red: qué recibe, qué le hace cada capa, qué responde, cuánto aprende y cómo se entrena. */
export function narrateNeural(diagram: Diagram): Narration {
  return [...narrateLayers(diagram), ...narrateNeurons(readNeurons(diagram), readLesson(diagram))];
}

/** La lección completa si las entradas tienen valor; si no, qué suma cada neurona y qué entrega. */
function narrateNeurons(net: NeuronNet, lesson: Lesson | string): Narration {
  const { neurons, inputs, outputs, order } = net;
  if (neurons.size === 0) return [];
  const inside = order.filter((neuron) => !isInput(neuron) && neuron.outgoing.length > 0).length;
  const counts = [`${inputs.length} de entrada`, inside > 0 && `${inside} en capas ocultas`, outputs.length > 0 && `${outputs.length} de salida`].filter((part): part is string => Boolean(part));
  const computed = typeof lesson === 'string'
    ? order.filter((neuron) => !isInput(neuron)).map((neuron): Narration[number] => ({ text: neuronPlan(neuron, net), kind: neuron.outgoing.length === 0 ? 'end' : 'step', depth: 0, nodeIds: [neuron.node.id], edgeIds: neuron.incoming.map((edge) => edge.id) }))
    : lesson.steps.map((step, index): Narration[number] => ({ text: stepText(step), kind: index === lesson.steps.length - 1 ? 'end' : 'step', depth: 0, nodeIds: step.nodeIds, edgeIds: step.edgeIds }));
  return [
    { text: `La red tiene ${neurons.size} ${neurons.size === 1 ? 'neurona' : 'neuronas'}: ${counts.join(', ')}.`, kind: 'start', depth: 0, nodeIds: inputs.map(({ node }) => node.id), edgeIds: [] },
    ...computed,
  ];
}

function neuronPlan(neuron: Neuron, net: NeuronNet): string {
  const { weights, biases } = writtenParameters(net);
  const written = (value: number | undefined) => (value === undefined ? 'sin definir' : formatNumber(value));
  const sources = neuron.incoming.map((edge) => `${neuronName(net.neurons.get(edge.sourceId)!)} (peso ${written(weights.get(edge.id))})`);
  return `${neuronName(neuron)} suma lo que le llega de ${listed(sources)}, más su sesgo (${written(biases.get(neuron.node.id))}), y ${usesSigmoid(neuron) ? 'entrega un valor entre 0 y 1' : 'vale 1 si llega a 0'}.`;
}

function narrateLayers(diagram: Diagram): Narration {
  const { order, layers, totalParams } = readNetwork(diagram);
  if (layers.size === 0) return [];
  if (order.length === 0) return [{ text: 'La red no tiene entrada: no se sabe qué dato procesa.', kind: 'warning', depth: 0, nodeIds: [...layers.keys()], edgeIds: [] }];
  return [...order.map(narrateLayer), ...summary(order, totalParams)];
}

function narrateLayer(layer: Layer): Narration[number] {
  const { node, incoming, outgoing, inputs, output, params, problem } = layer;
  const line = (text: string, kind: NarrationKind) => ({ text, kind, depth: 0, nodeIds: [node.id], edgeIds: incoming.map((edge) => edge.id) });
  if (problem) return line(`${layerName(layer)} no puede procesar lo que le llega. ${problem.message}`, 'warning');
  if (!output) return line(`${layerName(layer)} espera un dato que no le llega.`, 'warning');
  if (node.artifactType === N.input) return line(`La red recibe ${layerName(layer)}: ${formatShape(output)}.`, 'start');
  if (node.artifactType === N.output) return line(`Responde ${layerName(layer)}: ${formatShape(output)}.`, 'end');
  if (node.artifactType === N.loss) return line(`Para aprender, ${layerName(layer)}: ${lower(LAYERS[N.loss]!.forward(node, inputs, true))}. Después ${optimizerName(node)} corrige los pesos.`, 'step');
  const learned = params > 0 ? ` Aprende ${formatCount(params)} parámetros.` : '';
  const branches = outgoing.length > 1 ? ` De aquí salen ${outgoing.length} ramas.` : '';
  return line(`${layerName(layer)} (${LAYERS[node.artifactType]!.summary(node)}): ${lower(LAYERS[node.artifactType]!.forward(node, inputs, true))}. Sale ${formatShape(output)}.${learned}${branches}`, MERGE_TYPES.has(node.artifactType) ? 'merge' : 'step');
}

function summary(order: readonly Layer[], totalParams: number): Narration {
  const learning = order.filter((layer) => layer.params > 0);
  if (learning.length === 0) return [];
  const largest = learning.reduce((top, layer) => (layer.params > top.params ? layer : top));
  const share = learning.length > 1 ? ` La que más tiene es ${layerName(largest)}, con ${formatCount(largest.params)}.` : '';
  return [{ text: `En total la red aprende ${formatCount(totalParams)} parámetros.${share}`, kind: 'participants', depth: 0, nodeIds: learning.map((layer) => layer.node.id), edgeIds: [] }];
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
