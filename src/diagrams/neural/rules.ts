import type { DiagramNode, ValidationRule } from '@/core/model';
import { readNumberProperty, readSelectProperty } from '@/core/registry';
import { createRuleFactory } from '@/diagrams/shared/defineRule';
import { MERGE_TYPES, NeuralArtifact as N } from './artifactTypes';
import { finalActivation } from './layers';
import { layerName, readNetwork, type Layer, type Network } from './network';
import { neuronName, neuronProblem, readNeurons } from './neurons';
import * as P from './properties';
import { isImage } from './shape';
import { trainingProblem } from './training';

/**
 * Reglas de la red neuronal: lo que, llevado a código, daría un error al ejecutarla o una
 * red que no aprende lo que se espera.
 */
const rule = createRuleFactory('neural', readNetwork, (network) => network.layers.size === 0);

const all = ({ layers }: Network) => [...layers.values()];
const isType = (type: string) => (layer: Layer) => layer.node.artifactType === type;
const sourceOf = ({ layers }: Network, layer: Layer) => layers.get(layer.incoming[0]?.sourceId ?? '');

export const missingInput = rule(
  { id: 'neural.no-input', severity: 'error', title: 'Red sin entrada', explanation: 'La forma de todas las capas se calcula a partir de la entrada: sin ella no se sabe qué procesa la red.' },
  (network) => (all(network).some(isType(N.input)) ? [] : [{ message: 'La red no tiene entrada.', suggestion: 'Agrega una «Entrada» y únela a la primera capa.' }]),
);

export const missingOutput = rule(
  { id: 'neural.no-output', severity: 'warning', title: 'Red sin salida', explanation: 'La salida dice qué responde la red y es lo que se compara con la respuesta correcta al entrenar.' },
  (network) => (all(network).some(isType(N.output)) ? [] : [{ message: 'La red no tiene salida.', suggestion: 'Agrega una «Salida» después de la última capa.' }]),
);

/** Lo que no encaja entre una capa y lo que le llega: el error más común al armar una red. */
export const shapeMismatch = rule(
  { id: 'neural.shape', severity: 'error', title: 'Las formas no encajan', explanation: 'Cada capa espera una forma de dato: una convolución, una imagen; una atención, una secuencia; una suma, dos datos iguales. Si no coincide, la red ni siquiera se ejecuta.' },
  (network) => all(network)
    .filter((layer) => layer.problem !== null)
    .map((layer) => ({ message: `${layerName(layer)}: ${layer.problem!.message}`, suggestion: layer.problem!.suggestion, nodeIds: [layer.node.id] })),
);

export const cycle = rule(
  { id: 'neural.cycle', severity: 'error', title: 'Ciclo en la red', explanation: 'El dato avanza de la entrada a la salida. La memoria de una capa recurrente va dentro de ella, no se dibuja con una flecha de vuelta.' },
  ({ cyclic }) => (cyclic.length === 0 ? [] : [{ message: `Hay capas que forman un ciclo o dependen de él: ${cyclic.map(layerName).join(', ')}.`, suggestion: 'Quita la flecha que vuelve hacia atrás.', nodeIds: cyclic.map((layer) => layer.node.id) }]),
);

export const unreachedLayer = rule(
  { id: 'neural.unreached', severity: 'warning', title: 'Capa sin datos', explanation: 'A una capa que no está unida a la entrada no le llega nada: no se calcula ni aprende.' },
  (network) => all(network)
    .filter((layer) => !layer.reached && !network.cyclic.includes(layer))
    .map((layer) => ({ message: `A ${layerName(layer)} no le llega el dato.`, suggestion: 'Únela con la capa anterior, o quítala.', nodeIds: [layer.node.id] })),
);

export const deadEnd = rule(
  { id: 'neural.dead-end', severity: 'warning', title: 'Capa que no lleva a ninguna parte', explanation: 'Lo que calcula una capa sin salida se pierde y, como el error tampoco vuelve a ella, no aprende.' },
  (network) => network.order
    .filter((layer) => layer.outgoing.length === 0 && ![N.output, N.loss].some((type) => type === layer.node.artifactType))
    .map((layer) => ({ message: `Nadie usa lo que calcula ${layerName(layer)}.`, suggestion: 'Únela con la capa siguiente o con la salida.', nodeIds: [layer.node.id] })),
);

export const mergeWithoutBranches = rule(
  { id: 'neural.merge-branches', severity: 'warning', title: 'Unión con una sola rama', explanation: 'Una suma o una concatenación junta dos o más ramas. Con una sola no hace nada.' },
  ({ order }) => order
    .filter((layer) => MERGE_TYPES.has(layer.node.artifactType) && layer.incoming.length < 2)
    .map((layer) => ({ message: `${layerName(layer)} une una sola rama.`, suggestion: 'Lleva hasta ella la otra rama, o quítala.', nodeIds: [layer.node.id] })),
);

export const denseOnImage = rule(
  { id: 'neural.dense-on-image', severity: 'warning', title: 'Capa densa sobre una imagen', explanation: 'Sobre una imagen sin aplanar, una capa densa trabaja punto por punto y nunca junta la imagen completa para decidir.' },
  ({ order }) => order
    .filter((layer) => isType(N.dense)(layer) && layer.inputs[0] !== undefined && isImage(layer.inputs[0]))
    .map((layer) => ({ message: `${layerName(layer)} recibe una imagen sin aplanar.`, suggestion: 'Pon antes un «Aplanar» o un promedio global.', nodeIds: [layer.node.id] })),
);

/** Dos capas densas seguidas sin activación equivalen a una sola: apilarlas no aporta nada. */
export const linearStack = rule(
  { id: 'neural.linear-stack', severity: 'warning', title: 'Capas densas sin activación entre ellas', explanation: 'Sin una función de activación, dos capas densas seguidas se reducen a una sola: la activación es lo que permite aprender relaciones que no son una línea recta.' },
  (network) => network.order.flatMap((layer) => {
    const source = sourceOf(network, layer);
    if (!isType(N.dense)(layer) || !source || !isType(N.dense)(source) || finalActivation(source.node) !== 'none') return [];
    return [{ message: `${layerName(source)} y ${layerName(layer)} equivalen a una sola capa: no hay activación entre ellas.`, suggestion: `Elige una activación para ${layerName(source)}, por ejemplo ReLU.`, nodeIds: [source.node.id, layer.node.id] }];
  }),
);

/** Qué espera cada pérdida de la última capa. */
const EXPECTED: Record<string, { fits: (activation: string) => boolean; needs: string; use: string }> = {
  crossEntropy: { fits: (activation) => activation === 'softmax', needs: 'probabilidades que sumen 1', use: 'Usa Softmax en la última capa.' },
  binaryCrossEntropy: { fits: (activation) => activation === 'sigmoid', needs: 'una probabilidad entre 0 y 1', use: 'Usa Sigmoide en la última capa.' },
  squaredError: { fits: (activation) => activation !== 'softmax', needs: 'un número libre, no probabilidades', use: 'Quita Softmax de la última capa, o cambia la pérdida a entropía cruzada.' },
};

export const lossActivation = rule(
  { id: 'neural.loss-activation', severity: 'warning', title: 'La pérdida no corresponde a la salida', explanation: 'Cada pérdida mide un tipo de respuesta: la entropía cruzada, probabilidades (Softmax); la binaria, un sí o no (Sigmoide); el error cuadrático, un número.' },
  (network) => network.order.filter(isType(N.loss)).flatMap((loss) => {
    const deciding = decidingLayer(network, loss);
    if (!deciding) return [];
    const nodeIds = [deciding.node.id, loss.node.id];
    const expected = EXPECTED[readSelectProperty(loss.node, P.lossFunction)]!;
    const activation = finalActivation(deciding.node)!;
    if (!expected.fits(activation)) return [{ message: `${layerName(loss)} necesita ${expected.needs}, y ${layerName(deciding)} no entrega eso.`, suggestion: expected.use, nodeIds }];
    if (activation === 'softmax' && deciding.output?.at(-1) === 1) return [{ message: `${layerName(deciding)} usa Softmax con un solo valor: siempre responde 1.`, suggestion: 'Pon un valor por clase, o usa Sigmoide con la entropía cruzada binaria.', nodeIds }];
    return [];
  }),
);

/** La capa que fija la escala de la respuesta: la última antes de la pérdida que tiene activación propia. */
function decidingLayer(network: Network, loss: Layer): Layer | null {
  let layer = sourceOf(network, loss);
  while (layer && isTransparent(layer.node)) layer = sourceOf(network, layer);
  return layer && finalActivation(layer.node) !== null ? layer : null;
}
const isTransparent = (node: DiagramNode) => node.artifactType === N.output || node.artifactType === N.dropout || node.artifactType === N.flatten;

/** Con mucho dropout casi no queda red que entrenar. */
export const heavyDropout = rule(
  { id: 'neural.heavy-dropout', severity: 'info', title: 'Dropout muy alto', explanation: 'Lo habitual es apagar entre el 10 % y el 50 %. Con más, a la red le cuesta aprender.' },
  ({ order }) => order
    .filter((layer) => isType(N.dropout)(layer) && readNumberProperty(layer.node, P.dropRate) > 70)
    .map((layer) => ({ message: `${layerName(layer)} apaga el ${readNumberProperty(layer.node, P.dropRate)} % de los valores.`, suggestion: 'Prueba con un 50 % o menos.', nodeIds: [layer.node.id] })),
);

const neuronRule = createRuleFactory('neural', readNeurons, (net) => net.neurons.size === 0);

export const neuronNumbers = neuronRule(
  { id: 'neural.neuron-number', severity: 'warning', title: 'Falta un número en la cuenta', explanation: 'Una neurona multiplica y suma: si un peso, un sesgo o un valor de entrada no es un número, ni ella ni las que siguen se pueden calcular.' },
  ({ neurons }) => [...neurons.values()].flatMap((neuron) => {
    const problem = neuronProblem(neuron);
    return problem ? [{ message: `${neuronName(neuron)}: ${problem}`, suggestion: 'Escribe un número, p. ej. 1 o −0.5.', nodeIds: [neuron.node.id], edgeIds: neuron.incoming.map((edge) => edge.id) }] : [];
  }),
);

export const neuronTraining = neuronRule(
  { id: 'neural.neuron-training', severity: 'warning', title: 'La red no puede aprender', explanation: 'Para corregir los pesos hay que comparar la salida con la respuesta correcta y repartir ese error hacia atrás.' },
  (net) => {
    const problem = net.error && (net.targets.size === 0 ? 'Al error no le llega ninguna predicción.' : trainingProblem(net));
    return problem ? [{ message: problem, suggestion: net.targets.size === 0 ? 'Une la neurona de salida con el error.' : 'Corrígelo en Propiedades.', nodeIds: [net.error!.id] }] : [];
  },
);

export const neuronCycle = neuronRule(
  { id: 'neural.neuron-cycle', severity: 'error', title: 'Ciclo entre neuronas', explanation: 'Cada neurona hace su cuenta con el resultado de las anteriores. En un ciclo, todas esperan a otra.' },
  ({ cyclic }) => (cyclic.length === 0 ? [] : [{ message: `Hay neuronas que forman un ciclo o dependen de él: ${cyclic.map(neuronName).join(', ')}.`, suggestion: 'Quita la flecha que vuelve hacia atrás.', nodeIds: cyclic.map(({ node }) => node.id) }]),
);

export const looseNeuron = neuronRule(
  { id: 'neural.neuron-loose', severity: 'warning', title: 'Neurona sin unir', explanation: 'Una neurona sin flechas no recibe ni entrega nada: no participa en la respuesta.' },
  ({ neurons, targets }) => (neurons.size < 2 ? [] : [...neurons.values()]
    .filter(({ node, incoming, outgoing }) => incoming.length + outgoing.length === 0 && !targets.has(node.id))
    .map((neuron) => ({ message: `${neuronName(neuron)} no está unida a ninguna otra.`, suggestion: 'Únela con la neurona anterior o la siguiente, o quítala.', nodeIds: [neuron.node.id] }))),
);

export const neuralRules: ValidationRule[] = [missingInput, missingOutput, cycle, shapeMismatch, unreachedLayer, deadEnd, mergeWithoutBranches, denseOnImage, linearStack, lossActivation, heavyDropout, neuronNumbers, neuronTraining, neuronCycle, looseNeuron];
