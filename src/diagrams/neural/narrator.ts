import type { Diagram, Narration, NarrationKind } from '@/core/model';
import { MERGE_TYPES, NeuralArtifact as N } from './artifactTypes';
import { LAYERS, optimizerName } from './layers';
import { layerName, readNetwork, type Layer } from './network';
import { formatCount, formatShape } from './shape';

/** Narrador de la red: qué recibe, qué le hace cada capa, qué responde, cuánto aprende y cómo se entrena. */
export function narrateNeural(diagram: Diagram): Narration {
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
