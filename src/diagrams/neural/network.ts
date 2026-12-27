import { nodeName, type Diagram, type DiagramEdge, type DiagramNode } from '@/core/model';
import type { NodeDetail } from '@/core/registry';
import { LAYER_TYPES, NeuralArtifact as N } from './artifactTypes';
import { LAYERS, type LayerProblem } from './layers';
import { formatCount, formatShape, type Shape } from './shape';

/** Una capa dentro de su red: qué le llega, qué sale y cuánto aprende. */
export interface Layer {
  node: DiagramNode;
  incoming: DiagramEdge[];
  outgoing: DiagramEdge[];
  /** Formas que le llegan, en el orden de sus flechas; vacía si falta alguna. */
  inputs: Shape[];
  /** null si no se puede saber: no le llega el dato o algo no encaja. */
  output: Shape | null;
  params: number;
  problem: LayerProblem | null;
  /** Si el dato de alguna entrada llega hasta aquí. */
  reached: boolean;
}

export interface Network {
  /** Todas las capas, por id. */
  layers: ReadonlyMap<string, Layer>;
  /** Las capas a las que llega el dato, en el orden en que se calculan: cada una después de todas las que la alimentan. */
  order: Layer[];
  /** Capas que forman un ciclo: no hay por dónde empezar a calcularlas. */
  cyclic: Layer[];
  totalParams: number;
}

const cache = new WeakMap<Diagram, Network>();

/** La red que describe el diagrama. Se calcula una vez por versión: la piden el lienzo, las reglas, la narración y el recorrido. */
export function readNetwork(diagram: Diagram): Network {
  const known = cache.get(diagram);
  if (known) return known;
  const network = buildNetwork(diagram);
  cache.set(diagram, network);
  return network;
}

function buildNetwork(diagram: Diagram): Network {
  const layers = new Map<string, Layer>();
  for (const node of diagram.nodes) {
    if (LAYER_TYPES.has(node.artifactType)) layers.set(node.id, { node, incoming: [], outgoing: [], inputs: [], output: null, params: 0, problem: null, reached: node.artifactType === N.input });
  }
  for (const edge of diagram.edges) {
    if (edge.artifactType !== N.dataFlow || !layers.has(edge.sourceId) || !layers.has(edge.targetId)) continue;
    layers.get(edge.sourceId)!.outgoing.push(edge);
    layers.get(edge.targetId)!.incoming.push(edge);
  }

  const sorted = inCalculationOrder(layers);
  for (const layer of sorted) computeLayer(layer, layers);
  const placed = new Set(sorted);
  return {
    layers,
    order: sorted.filter((layer) => layer.reached),
    cyclic: [...layers.values()].filter((layer) => !placed.has(layer)),
    totalParams: sorted.reduce((total, layer) => total + layer.params, 0),
  };
}

/** Orden topológico: una capa (o una neurona) entra cuando ya entraron todas las que la alimentan. Deja fuera los ciclos. */
export function inCalculationOrder<T extends Pick<Layer, 'incoming' | 'outgoing'>>(layers: ReadonlyMap<string, T>): T[] {
  const pending = new Map([...layers].map(([id, layer]) => [id, layer.incoming.length]));
  const ready = [...layers.values()].filter((layer) => layer.incoming.length === 0);
  const sorted: T[] = [];
  for (let layer = ready.shift(); layer; layer = ready.shift()) {
    sorted.push(layer);
    for (const { targetId } of layer.outgoing) {
      const left = pending.get(targetId)! - 1;
      pending.set(targetId, left);
      if (left === 0) ready.push(layers.get(targetId)!);
    }
  }
  return sorted;
}

function computeLayer(layer: Layer, layers: ReadonlyMap<string, Layer>): void {
  const isInput = layer.node.artifactType === N.input;
  const sources = layer.incoming.map((edge) => layers.get(edge.sourceId)!);
  layer.reached ||= sources.some((source) => source.reached);
  if (!isInput && (sources.length === 0 || sources.some((source) => source.output === null))) return;
  layer.inputs = sources.map((source) => source.output!);
  const result = LAYERS[layer.node.artifactType]!.compute(layer.node, layer.inputs);
  if ('problem' in result) layer.problem = result.problem;
  else {
    layer.output = result.output;
    layer.params = result.params;
  }
}

/** Nombre de una capa: el que le pusieron o, si no tiene, lo que es. */
export const layerName = (layer: Layer): string => `«${nodeName(layer.node, LAYERS[layer.node.artifactType]!.summary(layer.node))}»`;

/** Lo que cada figura muestra calculado: la forma de lo que sale y, en el panel, también lo que entra y sus parámetros. */
export function describeLayers(diagram: Diagram): ReadonlyMap<string, NodeDetail> {
  const { layers } = readNetwork(diagram);
  return new Map([...layers].map(([id, layer]) => [id, detailOf(layer)]));
}

function detailOf({ node, inputs, output, params, problem }: Layer): NodeDetail {
  const unknown = 'Sin calcular';
  return {
    short: output && node.artifactType !== N.loss ? formatShape(output) : '',
    facts: [
      ...(node.artifactType === N.input ? [] : [{ name: 'Entra', value: inputs.map(formatShape).join(' y ') || unknown }]),
      ...(node.artifactType === N.loss ? [] : [{ name: 'Sale', value: output ? formatShape(output) : unknown }]),
      { name: 'Parámetros', value: formatCount(params) },
    ],
    ...(problem ? { problem: `${problem.message} ${problem.suggestion}` } : {}),
  };
}

/** Lo que una capa muestra bajo su nombre, para exportarla como texto; vacío si no es una capa. */
export function layerTextLines(diagram: Diagram, nodeId: string): string[] {
  const layer = readNetwork(diagram).layers.get(nodeId);
  return layer ? [LAYERS[layer.node.artifactType]!.summary(layer.node), detailOf(layer).short].filter(Boolean) : [];
}
