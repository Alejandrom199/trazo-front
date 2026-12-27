import { withEdgeColor, withMovingDot } from '@/core/model';
import { NeuralArtifact as N } from '../artifactTypes';
import { lessonStep } from '../lessonCard';
import { createNeuralTemplateBuilder } from './templateBuilder';

/**
 * Entrenar el XOR: dos entradas, dos neuronas ocultas y una salida. Un cuadro por cada paso de
 * una vuelta completa (ida, error, vuelta y ajuste) con el ejemplo 1, 0, y dos más con el
 * resultado de repetirla miles de veces. Los pasos y sus números los calcula el módulo.
 */

/** Los nueve parámetros, en el orden en que se dibujan. */
type Values = [x1ToA: string, x2ToA: string, biasA: string, x1ToB: string, x2ToB: string, biasB: string, aToOut: string, bToOut: string, biasOut: string];

const INITIAL: Values = ['0.5', '0.2', '0.1', '−0.3', '0.8', '−0.1', '0.7', '−0.4', '0.2'];
/* Resultado de 10 000 épocas con los cuatro ejemplos a la vez y tasa 1. Lo comprueba neurons.test.ts. */
/** Desde INITIAL: un mínimo local. */
const STUCK: Values = ['5.59', '10.78', '−1.67', '−4.65', '10.78', '2.86', '9.48', '−8.79', '−0.69'];
/** Desde otros valores al azar: 0.7, 0.5, −0.2, −0.5, 0, −0.2, 0.6, −0.4 y 0. */
const TRAINED: Values = ['7.91', '7.92', '−3.66', '6.16', '6.16', '−9.4', '14.87', '−15.65', '−7.04'];

const INPUT_SIZE = { width: 90, height: 90 };

export const xorTemplate = (() => {
  const b = createNeuralTemplateBuilder();
  const x1 = b.neuron('x1', { x: 0, y: 15 }, { value: '1' }, INPUT_SIZE);
  const x2 = b.neuron('x2', { x: 0, y: 305 }, { value: '0' }, INPUT_SIZE);
  const hiddenA = b.neuron('A', { x: 330, y: 0 });
  const hiddenB = b.neuron('B', { x: 330, y: 290 });
  const output = b.neuron('sal', { x: 690, y: 145 });
  const error = b.error('Error (L)', { x: 940, y: 160 });
  b.weigh(output, error, '1');
  // Las dos diagonales se cruzan justo en su punto medio: cada número se aparta hacia su origen.
  const weights = [
    b.weigh(x1, hiddenA), b.weigh(x2, hiddenA, '1', { x: -76, y: 62 }),
    b.weigh(x1, hiddenB, '1', { x: -76, y: -62 }), b.weigh(x2, hiddenB),
    b.weigh(hiddenA, output), b.weigh(hiddenB, output),
  ];
  const parameters = [weights[0]!, weights[1]!, hiddenA, weights[2]!, weights[3]!, hiddenB, weights[4]!, weights[5]!, output];
  const card = b.lesson('Paso a paso', { x: 0, y: 460 }, { width: 810, height: 340 });
  b.table('Lo que responde', { x: 845, y: 545 }, { width: 185, height: 170 });

  const setParameters = (values: Values) => b.update((diagram) => ({
    ...diagram,
    nodes: diagram.nodes.map((node) => (parameters.includes(node.id) ? { ...node, props: { ...node.props, bias: values[parameters.indexOf(node.id)]! } } : node)),
    edges: diagram.edges.map((edge) => ({ ...edge, label: values[parameters.indexOf(edge.id)] ?? edge.label })),
  }));
  /** La red quieta, vista hasta su predicción. */
  const showPrediction = () => b.update((diagram) => ({
    ...diagram,
    nodes: diagram.nodes.map((node) => (node.id === card ? { ...node, props: { ...node.props, [lessonStep.key]: '1.6' } } : node)),
    edges: diagram.edges.map((edge) => ({ ...edge, props: withMovingDot(withEdgeColor(edge, null), null) })),
  }));

  setParameters(INITIAL);
  b.tellSteps();

  setParameters(STUCK);
  showPrediction();
  b.frame('Atascada', 'Tras 10 000 épocas desde esos valores, la red da casi 0.5 a 0, 1 y a 1, 1: A y B responden lo mismo en los dos casos y ya casi no cambian. Es un mínimo local.');

  setParameters(TRAINED);
  b.frame('Entrenada', 'Con otros valores iniciales sí aprende. Nadie se lo dijo, pero A terminó haciendo OR y B, AND: la salida se enciende si A sí y B no.');

  return b.build({
    id: 'neural.xor',
    name: 'XOR: ida, error y backpropagation',
    description: 'Una red de 2 entradas, 2 neuronas ocultas y 1 salida aprende XOR. Reprodúcelo para seguir cada paso con su ecuación y sus números: la predicción, la pérdida, la culpa de cada neurona y los pesos nuevos.',
    difficulty: 'básico',
    learningGoals: [N.neuron, N.weight, N.neuronError, N.target, N.lesson],
  });
})();
