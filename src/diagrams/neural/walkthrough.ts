import type { Diagram, WalkEntry, WalkOption, WalkReading, WalkState, WalkthroughEngine } from '@/core/model';
import { NeuralArtifact as N } from './artifactTypes';
import { LAYERS, optimizerName } from './layers';
import { layerName, readNetwork, type Layer, type Network } from './network';
import { hasNeurons, neuronReadings, startNeurons, stepNeurons } from './neuronWalk';
import { formatCount, formatShape, sameShape, valuesIn } from './shape';
import { add, entry, IDLE } from './walkKit';

/**
 * Recorrido de una red neuronal. No calcula valores: muestra qué le hace cada capa al dato,
 * con qué forma sale y cuánto aprende.
 * - Ida: el dato pasa por las capas en su orden de cálculo; una unión espera a todas sus ramas.
 * - Con pérdida se puede elegir entrenar: tras la ida se mide el error, vuelve capa por capa
 *   en sentido contrario y el optimizador corrige los pesos. Después se repite con otro lote o se termina.
 * - Sin pérdida, o si se elige usar la red, solo hay ida.
 * El token está en la última capa calculada; `stage` dice en qué etapa va.
 * Si no hay capas sino neuronas sueltas, el recorrido hace la cuenta de cada una (neuronWalk.ts).
 */
type Stage = 'ask' | 'use' | 'train' | 'back' | 'update';

const STAGE_NAMES: Record<Stage, string> = { ask: 'Antes de empezar', use: 'Uso', train: 'Ida', back: 'Vuelta', update: 'Corrección' };

/** Opciones que no son flechas del diagrama: las decide quien entrena la red. */
const TRAIN: WalkOption = { edgeId: 'neural:train', label: 'Entrenar la red: ida, error y vuelta' };
const USE: WalkOption = { edgeId: 'neural:use', label: 'Usar la red: solo la ida' };
const REPEAT: WalkOption = { edgeId: 'neural:repeat', label: 'Repetir con otro lote de ejemplos' };
const STOP: WalkOption = { edgeId: 'neural:stop', label: 'Terminar el entrenamiento' };
const OPTIONS = [TRAIN, USE, REPEAT, STOP];

const stageOf = (state: WalkState) => state.stage as Stage;

/** Manda la red por capas; las neuronas sueltas solo se recorren si no hay ninguna capa. */
const isByNeurons = (diagram: Diagram) => readNetwork(diagram).layers.size === 0 && hasNeurons(diagram);

function start(diagram: Diagram): WalkState {
  if (isByNeurons(diagram)) return startNeurons(diagram);
  const empty: WalkState = { ...IDLE, stage: 'use' };
  const { order } = readNetwork(diagram);
  const first = order[0];
  if (!first) return { ...empty, status: 'stuck', log: [entry('No hay una entrada: la red no recibe ningún dato.', 'warning')] };
  const title = diagram.name.trim();
  const opening = { ...empty, log: [entry(title ? `Empieza «${title}».` : 'Empieza la red.', 'step', [first.node.id])] };
  if (!order.some((layer) => layer.node.artifactType === N.loss)) return enterLayer(opening, order, first);
  return ask({ ...opening, stage: 'ask' }, first, [TRAIN, USE], 'La red tiene pérdida, así que puede aprender: elige qué recorrer.');
}

function ask(state: WalkState, at: Layer, options: WalkOption[], text: string): WalkState {
  const token = { id: state.nextTokenId, nodeId: at.node.id, viaEdgeId: null };
  return {
    ...state,
    tokens: [token],
    nextTokenId: state.nextTokenId + 1,
    status: 'choice',
    choice: { tokenId: token.id, nodeId: at.node.id, options, suggested: null },
    log: [...state.log, entry(text, 'choice', [at.node.id])],
  };
}

function step(diagram: Diagram, state: WalkState, chosenId?: string): WalkState {
  if (isByNeurons(diagram)) return stepNeurons(diagram, state, chosenId);
  const network = readNetwork(diagram);
  if (state.status === 'choice') return choose(network, state, chosenId);
  if (state.status !== 'running') return state;
  switch (stageOf(state)) {
    case 'back': return stepBack(network, state);
    case 'update': return askAgain(network, state);
    default: return stepForward(network, state);
  }
}

function choose({ order }: Network, state: WalkState, chosenId?: string): WalkState {
  const option = OPTIONS.find(({ edgeId }) => edgeId === chosenId);
  const first = order[0];
  if (!option || !first || !state.choice?.options.some(({ edgeId }) => edgeId === chosenId)) return state;
  const chosen: WalkState = { ...state, choice: null, status: 'running', choices: [...state.choices, { nodeId: state.choice.nodeId, edgeId: option.edgeId, label: option.label }] };
  if (option === STOP) return finish(chosen, 'La red queda entrenada: ya se puede usar con datos que nunca vio.', []);
  return enterLayer({ ...chosen, stage: option === USE ? 'use' : 'train' }, order, first);
}

const finish = (state: WalkState, text: string, nodeIds: string[]): WalkState => ({ ...state, tokens: [], status: 'finished', log: [...state.log, entry(text, 'end', nodeIds)] });

/** Las capas que se calculan en esta ida: al usar la red no se mide el error. */
const layersFor = (order: readonly Layer[], stage: Stage) => (stage === 'use' ? order.filter((layer) => layer.node.artifactType !== N.loss) : [...order]);

const position = (layers: readonly Layer[], state: WalkState) => layers.findIndex((layer) => layer.node.id === state.tokens[0]?.nodeId);

function stepForward({ order, cyclic }: Network, state: WalkState): WalkState {
  const layers = layersFor(order, stageOf(state));
  const next = layers[position(layers, state) + 1];
  if (next) return enterLayer(state, order, next);
  const end = layers.at(-1)!;
  if (cyclic.length > 0) {
    const nodeIds = cyclic.map((layer) => layer.node.id);
    return { ...state, status: 'stuck', log: [...state.log, entry(`El dato no puede seguir: ${cyclic.map(layerName).join(', ')} forman un ciclo o dependen de él, y cada una espera a la otra.`, 'warning', nodeIds)] };
  }
  if (stageOf(state) === 'use') return finish(state, `La red termina en ${layerName(end)}${end.output ? `: ${formatShape(end.output)}` : ''}.`, [end.node.id]);
  return stepBack({ order }, { ...state, stage: 'back', tokens: [] });
}

/** Calcula una capa: el token pasa a ella, y el recorrido se traba si no puede procesar lo que le llega. */
function enterLayer(state: WalkState, order: readonly Layer[], layer: Layer): WalkState {
  const { node, incoming, inputs, output, params, problem } = layer;
  const edgeIds = incoming.map((edge) => edge.id);
  const moved: WalkState = {
    ...state,
    tokens: [{ id: state.nextTokenId, nodeId: node.id, viaEdgeId: edgeIds[0] ?? null }],
    nextTokenId: state.nextTokenId + 1,
    visitedNodeIds: add(state.visitedNodeIds, [node.id]),
    visitedEdgeIds: add(state.visitedEdgeIds, edgeIds),
  };
  const say = (text: string, tone: WalkEntry['tone']): WalkState => ({ ...moved, log: [...moved.log, entry(text, tone, [node.id], edgeIds)] });
  if (problem) return { ...say(`${layerName(layer)} no puede seguir. ${problem.message} ${problem.suggestion}`, 'warning'), status: 'stuck' };
  if (!output) {
    const missing = incoming.filter((edge) => !order.some((candidate) => candidate.node.id === edge.sourceId)).length;
    return { ...say(`${layerName(layer)} espera ${missing === 1 ? 'una rama' : `${missing} ramas`} a la que nunca llega el dato: la red se queda aquí.`, 'warning'), status: 'stuck' };
  }
  const learned = params > 0 ? ` Aprende ${formatCount(params)} parámetros.` : '';
  return say(`${layerName(layer)}: ${uncapitalized(LAYERS[node.artifactType]!.forward(node, inputs, stageOf(state) !== 'use'))}. ${shapeChange(layer)}${learned}`, 'step');
}

const uncapitalized = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function shapeChange({ node, inputs, output }: Layer): string {
  const shape = formatShape(output!);
  if (node.artifactType === N.input) return `Son ${shape}${output!.length > 1 ? `, es decir, ${formatCount(valuesIn(output!))} valores` : output![0] === 1 ? ' valor' : ' valores'}.`;
  if (node.artifactType === N.loss) return `Recibe ${inputs.map(formatShape).join(' y ')}.`;
  if (inputs.every((input) => sameShape(input, output!))) return `La forma no cambia: ${shape}.`;
  return `Entra ${inputs.map(formatShape).join(' y ')} y sale ${shape}.`;
}

/** Las capas por las que vuelve el error: las que llevan a una pérdida, de la última a la primera. */
function backwardOrder(order: readonly Layer[]): Layer[] {
  const involved = new Set<string>();
  const back = [...order].reverse();
  for (const layer of back) {
    if (layer.node.artifactType === N.loss || layer.outgoing.some((edge) => involved.has(edge.targetId))) involved.add(layer.node.id);
  }
  return back.filter((layer) => involved.has(layer.node.id));
}

function stepBack({ order }: Pick<Network, 'order'>, state: WalkState): WalkState {
  const layers = backwardOrder(order);
  const layer = layers[position(layers, state) + 1];
  if (!layer) return correct(order, state);
  const { node, params, outgoing } = layer;
  const weights = params > 0 ? ` (${formatCount(params)} parámetros)` : '';
  return {
    ...state,
    tokens: [{ id: state.nextTokenId, nodeId: node.id, viaEdgeId: null }],
    nextTokenId: state.nextTokenId + 1,
    log: [...state.log, entry(`Vuelta por ${layerName(layer)}${weights}. ${LAYERS[node.artifactType]!.backward(node)}.`, 'parallel', [node.id], outgoing.map((edge) => edge.id))],
  };
}

/** Con el error ya repartido, el optimizador mueve todos los pesos a la vez. */
function correct(order: readonly Layer[], state: WalkState): WalkState {
  const trained = backwardOrder(order).filter((layer) => layer.params > 0);
  const total = trained.reduce((sum, layer) => sum + layer.params, 0);
  const loss = order.find((layer) => layer.node.artifactType === N.loss)!;
  const text = total > 0
    ? `${optimizerName(loss.node)} mueve un poco los ${formatCount(total)} parámetros, cada uno en la dirección que reduce el error.`
    : 'La red no tiene parámetros: no hay nada que corregir.';
  return { ...state, stage: 'update', tokens: [{ id: state.nextTokenId, nodeId: loss.node.id, viaEdgeId: null }], nextTokenId: state.nextTokenId + 1, log: [...state.log, entry(text, 'step', trained.map((layer) => layer.node.id))] };
}

const askAgain = ({ order }: Network, state: WalkState): WalkState =>
  ask(state, order.find((layer) => layer.node.artifactType === N.loss)!, [REPEAT, STOP], 'Con un solo lote casi no se aprende: se repite muchas veces. ¿Sigue el entrenamiento?');

function readings(diagram: Diagram, state: WalkState): WalkReading[] {
  if (isByNeurons(diagram)) return neuronReadings(diagram, state);
  const { order, layers, totalParams } = readNetwork(diagram);
  const stage = stageOf(state);
  const current = layers.get(state.tokens[0]?.nodeId ?? '');
  const calculated = order.slice(0, position(order, state) + 1);
  const seen = stage === 'use' || stage === 'train' ? calculated.reduce((total, layer) => total + layer.params, 0) : totalParams;
  const isMoving = stage === 'use' || stage === 'train' || stage === 'back';
  return [
    { name: 'Etapa', value: STAGE_NAMES[stage] },
    ...(isMoving && current?.output ? [{ name: stage === 'back' ? 'Error que llega' : 'Dato que sale', value: formatShape(current.output) }] : []),
    ...(stage !== 'ask' && state.tokens.length > 0 ? [{ name: 'Parámetros', value: seen === totalParams ? formatCount(totalParams) : `${formatCount(seen)} de ${formatCount(totalParams)}` }] : []),
  ];
}

export const neuralWalkthrough: WalkthroughEngine = {
  start,
  step,
  readings,
  intro: 'Sigue el dato capa por capa: qué le hace cada una, con qué forma sale y cuánto aprende. Si la red tiene pérdida, recorre también el entrenamiento: el error, el camino de vuelta y la corrección de los pesos. Con neuronas sueltas, hace la cuenta de cada una y, si uniste el error, también la vuelta.',
  note: 'De las capas muestra formas y parámetros, no valores: sus pesos solo existen al entrenarla con datos. Las formas no incluyen el lote.',
  pathsNote: 'Usar la red, o entrenarla con uno o con más lotes. En todos, el dato pasa por las mismas capas. Con neuronas sueltas, un camino por cada ejemplo de entrada.',
};
