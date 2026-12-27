import type { Diagram, DotDirection, WalkReading } from '@/core/model';
import { trainingSteps, type Training } from './lessonTraining';
import { activate, formatNumber, givenValue, isInput, neuronName, neuronProblem, plainName, readNeurons, usesSigmoid, writtenParameters, type Neuron, type NeuronNet, type Parameters, type Results } from './neurons';
import { biasSymbol, factor, lines, listed, roleName, sumOf, sumSymbol, table, tex, texFactor, valueSymbol, weightSymbol } from './notation';
import { trainingProblem } from './training';

/**
 * La lección de una red dibujada neurona por neurona: su cuenta completa, partida en pasos
 * numerados por fase. Es la única fuente de esos pasos: de aquí salen lo que muestra cada
 * figura, la tarjeta «Paso a paso», los cuadros, el recorrido y la narración.
 *
 * 0. Valores iniciales · 1. Ida · 2. Error · 3. Vuelta (backpropagation) · 4. Ajuste y regreso.
 * Sin un error unido a la salida, termina en la ida.
 */
export type StepKind = 'start' | 'sum' | 'activation' | 'loss' | 'delta' | 'gradient' | 'update' | 'check' | 'repeat';

export interface LessonStep {
  kind: StepKind;
  /** Fase y puesto: «3.1». */
  code: string;
  title: string;
  /** Qué se calcula, en una o dos frases. */
  what: string;
  /** En LaTeX: la ecuación sin números, de dónde sale (si es una derivada) y con números. */
  formula?: string;
  origin?: string;
  numbers?: string;
  /** Qué valores usa y en qué paso se calcularon. */
  uses: string;
  /** El paso contado sin ecuaciones, para el recorrido y la narración. */
  text: string;
  /** Lo que deja calculado. */
  results: WalkReading[];
  /** La primera es la que hace la cuenta. */
  nodeIds: string[];
  /** Por dónde viajan los valores que usa, y hacia dónde. */
  edgeIds: string[];
  direction: DotDirection;
}

export interface Lesson {
  net: NeuronNet;
  steps: LessonStep[];
  parameters: Parameters;
  results: Results;
  /** El error, las pendientes y la corrección; null si la red no se entrena. */
  training: Training | null;
}

/** Un paso antes de numerarlo. Si no dice hacia dónde, los valores van hacia adelante. */
type StepContent = Omit<LessonStep, 'code' | 'direction'> & { direction?: DotDirection };
/** Agrega un paso a su fase y devuelve su número. */
export type AddStep = (phase: number, step: StepContent) => string;

const cache = new WeakMap<Diagram, Lesson | string>();

/** La lección con lo escrito en el diagrama, o por qué no se puede hacer. */
export function readLesson(diagram: Diagram): Lesson | string {
  const known = cache.get(diagram);
  if (known !== undefined) return known;
  const net = readNeurons(diagram);
  const lesson = buildLesson(net, givenValue, trainingProblem(net) === null);
  cache.set(diagram, lesson);
  return lesson;
}

export function buildLesson(net: NeuronNet, given: (input: Neuron) => number | null, canTrain: boolean): Lesson | string {
  const missing = lessonProblem(net, given);
  if (missing) return missing;
  const parameters = writtenParameters(net);
  const results = activate(net, given, parameters);
  const steps: LessonStep[] = [];
  const counts = new Map<number, number>();
  const add: AddStep = (phase, step) => {
    const place = (counts.get(phase) ?? 0) + 1;
    counts.set(phase, place);
    const code = phase === 0 ? '0' : `${phase}.${place}`;
    steps.push({ direction: 'forward', ...step, code });
    return code;
  };

  add(0, startStep(net, parameters, results));
  const activationCodes = new Map<string, string>();
  for (const neuron of net.order.filter((candidate) => !isInput(candidate))) activationCodes.set(neuron.node.id, addForward(add, net, neuron, parameters, results, activationCodes));
  const training = canTrain && net.targets.size > 0 ? trainingSteps(add, net, given, parameters, results, activationCodes) : null;
  return { net, steps, parameters, results, training };
}

function lessonProblem(net: NeuronNet, given: (input: Neuron) => number | null): string | null {
  if (net.neurons.size === 0) return 'Agrega neuronas y únelas: aquí verás su cuenta, paso a paso.';
  if (net.cyclic.length > 0) return `${net.cyclic.map(neuronName).join(', ')} forman un ciclo o dependen de él: cada una espera a la otra.`;
  if (net.outputs.length === 0) return 'Une las neuronas: sin flechas no hay ninguna cuenta que hacer.';
  for (const neuron of net.order) {
    const problem = neuronProblem(neuron);
    if (problem) return `${neuronName(neuron)} no puede hacer su cuenta. ${problem}`;
  }
  return net.inputs.some((input) => given(input) === null) ? 'Faltan valores: escribe en Propiedades el de cada neurona de entrada.' : null;
}

function startStep(net: NeuronNet, { weights, biases }: Parameters, results: Results): StepContent {
  const learned = net.order.filter((neuron) => !isInput(neuron)).flatMap((neuron) => [
    ...neuron.incoming.map((edge) => [weightSymbol(net, edge), tex(weights.get(edge.id)!)]),
    [biasSymbol(neuron), tex(biases.get(neuron.node.id)!)],
  ]);
  const entries = net.inputs.map((input) => [valueSymbol(net, input), tex(results.get(input.node.id)!.a!)]);
  return {
    kind: 'start',
    title: 'Valores iniciales',
    what: 'Con qué empieza la red: los valores de entrada, un peso por cada flecha y un sesgo por cada neurona.',
    numbers: table(['Dato', 'Valor'], [...entries, ...learned]),
    uses: 'Los pesos y los sesgos se escriben a mano; entrenar es corregirlos.',
    text: `${net.inputs.length === 1 ? 'Entra' : 'Entran'} ${listed(net.inputs.map((input) => `${plainName(input)} = ${formatNumber(results.get(input.node.id)!.a!)}`))}.`,
    results: net.inputs.map((input) => ({ name: plainName(input), value: formatNumber(results.get(input.node.id)!.a!) })),
    nodeIds: net.inputs.map((input) => input.node.id),
    edgeIds: [],
  };
}

/** De dónde sale el valor de una neurona: «la activación de A (1.2)» o, si es una entrada, su nombre. */
export const originOf = (neuron: Neuron, activationCodes: ReadonlyMap<string, string>): string => (isInput(neuron) ? plainName(neuron) : `la activación de ${plainName(neuron)} (${activationCodes.get(neuron.node.id)})`);

/** Los dos pasos de una neurona: suma lo que le llega y lo convierte en su activación. Devuelve en qué paso queda calculada. */
function addForward(add: AddStep, net: NeuronNet, neuron: Neuron, { weights, biases }: Parameters, results: Results, codes: ReadonlyMap<string, string>): string {
  const { node, incoming } = neuron;
  const { z, a } = results.get(node.id) as { z: number; a: number };
  const sources = incoming.map((edge) => ({ edge, neuron: net.neurons.get(edge.sourceId)!, value: results.get(edge.sourceId)!.a!, weight: weights.get(edge.id)! }));
  const bias = biases.get(node.id)!;
  const name = plainName(neuron);
  const role = roleName(net, neuron);

  const sumCode = add(1, {
    kind: 'sum',
    title: `Suma de ${role}`,
    what: `El puntaje de «${name}»: cada valor que le llega por el peso de su flecha, más su sesgo.`,
    formula: sumOf(sumSymbol(neuron), [...sources.map((source) => `${valueSymbol(net, source.neuron)} \\cdot ${weightSymbol(net, source.edge)}`), biasSymbol(neuron)]),
    numbers: sumOf(sumSymbol(neuron), [...sources.map(({ value, weight }) => `${texFactor(value)} \\cdot ${texFactor(weight)}`), texFactor(bias)], ` = ${tex(z)}`),
    uses: `Usa ${listed([...sources.map((source) => originOf(source.neuron, codes)), 'sus pesos', 'su sesgo'])}.`,
    text: `«${name}» suma ${[...sources.map(({ value, weight }) => `${formatNumber(value)} × ${factor(weight)}`), factor(bias)].join(' + ')} = ${formatNumber(z)}.`,
    results: [{ name: `Suma de ${name} (z)`, value: formatNumber(z) }],
    nodeIds: [node.id],
    edgeIds: incoming.map((edge) => edge.id),
  });

  const isOutput = net.outputs.includes(neuron);
  const symbol = valueSymbol(net, neuron);
  const sum = sumSymbol(neuron);
  const curve = usesSigmoid(neuron);
  return add(1, {
    kind: 'activation',
    title: isOutput ? (net.outputs.length === 1 ? 'Predicción' : `Predicción de ${name}`) : `Activación de ${name}`,
    what: curve
      ? `La sigmoide convierte la suma en un valor entre 0 y 1: ${isOutput ? 'qué tan segura está la red de que la respuesta es 1.' : `lo que «${name}» entrega a la capa siguiente.`}`
      : `El escalón decide: «${name}» vale 1 si su suma llega a 0, y 0 si se queda por debajo.`,
    formula: curve
      ? `${symbol} = \\sigma(${sum}) = \\frac{1}{1 + e^{-${sum}}}`
      : `${symbol} = \\begin{cases} 1 & ${sum} \\ge 0 \\\\ 0 & ${sum} < 0 \\end{cases}`,
    numbers: curve ? `${symbol} = \\frac{1}{1 + e^{${tex(-z)}}} = ${tex(a)}` : lines([`${sum} = ${tex(z)}`, `${symbol} = ${tex(a)}`]),
    uses: `Usa la suma de ${role} (${sumCode}).`,
    text: curve ? `«${name}» pasa ${formatNumber(z)} por la sigmoide: vale ${formatNumber(a)}.` : `La suma de «${name}» ${a === 1 ? 'llega' : 'no llega'} a 0: vale ${a}.`,
    results: [{ name: isOutput ? `Predicción de ${name} (ŷ)` : `Activación de ${name} (a)`, value: formatNumber(a) }],
    nodeIds: [node.id],
    edgeIds: [],
  });
}

/** El paso contado, con su número delante. */
export const stepText = ({ kind, code, text }: LessonStep): string => (kind === 'start' ? text : `${code} · ${text}`);

/** Cómo termina: qué responde la red o, si se entrenó, cuánto mejoró. */
export function lessonEnding({ net, results, training }: Lesson): string {
  if (!training) return `La red responde ${listed(net.outputs.map((output) => `${plainName(output)} = ${formatNumber(results.get(output.node.id)!.a!)}`))}.`;
  return `Terminó una vuelta: la pérdida pasó de ${formatNumber(training.loss)} a ${formatNumber(training.nextLoss)}. Entrenar es repetirla miles de veces.`;
}
