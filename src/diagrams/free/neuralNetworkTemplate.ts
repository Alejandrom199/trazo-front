import type { Position, Template } from '@/core/model';
import { FreeArtifact as F } from './artifactTypes';
import { AREA_TINT, createFreeBuilder, type FreeBuilder, type FreeTools } from './templateBuilder';

const tex = String.raw;

/** La neurona del ejemplo: sus entradas con sus pesos y el sesgo. Lo demás se calcula de aquí. */
const NEURON = { inputs: [0.8, 0.9, 0.7], weights: [0.6, 0.3, 0.5], bias: -0.4 };
const sigmoid = (z: number): number => 1 / (1 + Math.exp(-z));
const NEURON_PRODUCTS = NEURON.inputs.map((input, index) => input * NEURON.weights[index]!);
const NEURON_SUM = NEURON_PRODUCTS.reduce((sum, product) => sum + product, NEURON.bias);
const NEURON_OUTPUT = sigmoid(NEURON_SUM);

/** Un número con coma decimal. En una ecuación va entre llaves: suelta, la coma deja un espacio. */
const texDecimal = (value: number, digits = 1): string => value.toFixed(digits).replace('.', '{,}');

/** Red neuronal: las capas, el cálculo de una neurona con números y el ciclo con el que aprende. */
export function neuralNetwork(tools: FreeTools): Template {
  const builder = createFreeBuilder(tools);

  builder.node(F.heading, 'Red neuronal: ¿aprobará el curso?', { x: 0, y: 0 }, { size: { width: 760, height: 50 } });
  drawLayers(builder);
  drawNeuron(builder);
  drawSigmoid(builder);
  drawTraining(builder);

  return builder.build({
    id: 'free.neural-network',
    name: 'Red neuronal',
    description: 'Inteligencia artificial en una sola vista: una red con dos capas ocultas, una neurona calculada con números y el ciclo con el que la red aprende.',
    difficulty: 'avanzado',
    learningGoals: [F.highlight, F.circle, F.roundedRectangle, F.equation, F.stickyNote, F.arrow, F.plainLine, F.dashedLine],
  });
}

/** Arriba: tres datos del estudiante entran por la izquierda y salen dos probabilidades. */
function drawLayers({ node, rich, connect }: FreeBuilder): void {
  const NEURON_SIZE = 64;
  const middle = 335;
  const spacing = 105;
  const card = { width: 170, height: 56 };

  node(F.highlight, '1. La red, capa por capa', { x: 0, y: 90 }, { size: { width: 1610, height: 550 }, props: { fill: AREA_TINT.gray, stroke: 'gray' } });

  const centerY = (index: number, count: number) => middle + (index - (count - 1) / 2) * spacing;
  const layer = (centerX: number, fill: string, equations: readonly string[]) =>
    equations.map((equation, index) =>
      rich(F.circle, [{ equation }], { x: centerX - NEURON_SIZE / 2, y: centerY(index, equations.length) - NEURON_SIZE / 2 }, { width: NEURON_SIZE, height: NEURON_SIZE }, { fill, fontSize: 15 }),
    );
  const cards = (x: number, labels: readonly string[]) =>
    labels.map((label, index) => node(F.roundedRectangle, label, { x, y: centerY(index, labels.length) - card.height / 2 }, { size: card }));
  const caption = (centerX: number, title: string, equation: string) =>
    rich(F.text, [{ text: `${title}\n`, bold: true }, { equation }], { x: centerX - 130, y: 560 }, { width: 260, height: 60 }, { align: 'center', fontSize: 13 });

  const data = cards(30, ['Horas de estudio', 'Asistencia', 'Notas anteriores']);
  const input = layer(330, 'teal', ['x_1', 'x_2', 'x_3']);
  const firstHidden = layer(620, 'blue', [1, 2, 3, 4].map((index) => `a_${index}^{(1)}`));
  const secondHidden = layer(910, 'purple', [1, 2, 3, 4].map((index) => `a_${index}^{(2)}`));
  const output = layer(1200, 'orange', [1, 2].map((index) => tex`\hat{y}_${index}`));
  const answers = cards(1410, ['Aprueba', 'Reprueba']);

  caption(330, 'Capa de entrada', tex`\mathbf{x}`);
  caption(620, 'Capa oculta 1', tex`\mathbf{a}^{(1)}=\sigma(W^{(1)}\mathbf{x}+\mathbf{b}^{(1)})`);
  caption(910, 'Capa oculta 2', tex`\mathbf{a}^{(2)}=\sigma(W^{(2)}\mathbf{a}^{(1)}+\mathbf{b}^{(2)})`);
  caption(1200, 'Capa de salida', tex`\hat{\mathbf{y}}=\mathrm{softmax}(W^{(3)}\mathbf{a}^{(2)}+\mathbf{b}^{(3)})`);

  const oneToOne = (sources: string[], targets: string[]) => sources.forEach((source, index) => connect(source, targets[index]!));
  const allToAll = (sources: string[], targets: string[], color: string) =>
    sources.forEach((source) => targets.forEach((target) => connect(source, target, undefined, { artifactType: F.plainLine, routing: 'straight', props: { color } })));
  oneToOne(data, input);
  allToAll(input, firstHidden, 'teal');
  allToAll(firstHidden, secondHidden, 'blue');
  allToAll(secondHidden, output, 'purple');
  oneToOne(output, answers);
}

/** Abajo a la izquierda: la suma con pesos, la función de activación y el resultado con números. */
function drawNeuron({ node, rich, connect }: FreeBuilder): void {
  const small = { width: 48, height: 48 };
  const big = { width: 60, height: 60 };
  const subscripts = ['₁', '₂', '₃'];

  node(F.highlight, '2. Una neurona por dentro', { x: 0, y: 690 }, { size: { width: 780, height: 560 }, props: { fill: AREA_TINT.orange, stroke: 'orange' } });
  const inputs = NEURON.inputs.map((_, index) => rich(F.circle, [{ equation: `x_${index + 1}` }], { x: 30, y: 756 + index * 90 }, small, { fill: 'teal', fontSize: 15 }));
  const bias = rich(F.circle, [{ equation: 'b' }], { x: 236, y: 730 }, small, { fill: 'gray', fontSize: 15 });
  const sum = rich(F.circle, [{ equation: tex`\Sigma` }], { x: 230, y: 840 }, big, { fontSize: 20 });
  const activation = rich(F.circle, [{ equation: tex`\sigma` }], { x: 345, y: 840 }, big, { fill: 'yellow', fontSize: 20 });
  const result = rich(F.circle, [{ equation: 'a' }], { x: 455, y: 846 }, small, { fill: 'blue', fontSize: 15 });
  inputs.forEach((input, index) => connect(input, sum, `w${subscripts[index]}`, { routing: 'straight' }));
  connect(bias, sum);
  connect(sum, activation, 'z');
  connect(activation, result);

  node(F.equation, tex`z=\sum_{i=1}^{3} w_i\,x_i+b`, { x: 535, y: 745 }, { size: { width: 225, height: 85 }, props: { fontSize: 18 } });
  node(F.equation, tex`a=\sigma(z)=\frac{1}{1+e^{-z}}`, { x: 535, y: 880 }, { size: { width: 225, height: 80 }, props: { fontSize: 18 } });

  const vector = (values: readonly number[]) => `(${values.map((value) => texDecimal(value)).join(tex`;\,`)})`;
  const products = NEURON_PRODUCTS.map((product) => texDecimal(product, 2)).join('+');
  rich(
    F.stickyNote,
    [
      { text: 'Con números\n', bold: true },
      { equation: `x=${vector(NEURON.inputs)}` }, { text: '\n' },
      { equation: `w=${vector(NEURON.weights)}` }, { text: '\n' },
      { equation: `b=${texDecimal(NEURON.bias)}` }, { text: '\n' },
      { equation: `z=${products}${texDecimal(NEURON.bias)}=${texDecimal(NEURON_SUM)}` }, { text: '\n' },
      { equation: tex`a=\sigma(${texDecimal(NEURON_SUM)})=${texDecimal(NEURON_OUTPUT, 2)}` },
    ],
    { x: 30, y: 1045 }, { width: 320, height: 145 }, { fontSize: 14 },
  );
}

/** Junto a los números: la curva de activación, con el punto donde cae la neurona del ejemplo. */
function drawSigmoid({ node, connect }: FreeBuilder): void {
  const PLOT = { x: 570, y: 1215, perInput: 24, perOutput: 140 };
  const DOT = 10;
  const LABEL_X = 738;
  /** La curva va de su extremo derecho al izquierdo, pasando por estos valores de z. */
  const [firstZ, lastZ] = [-6, 4.5];
  const CURVE_POINTS = [3, 2, 1, 0, -1, -2, -3, -4.5];

  const plot = (z: number, a: number): Position => ({ x: Math.round(PLOT.x + z * PLOT.perInput), y: Math.round(PLOT.y - a * PLOT.perOutput) });
  const dot = ({ x, y }: Position, fill = 'plain') => node(F.circle, '', { x: x - DOT / 2, y: y - DOT / 2 }, { size: { width: DOT, height: DOT }, props: { fill } });
  const axisLabel = (equation: string, position: Position) => node(F.equation, equation, position, { size: { width: 30, height: 30 }, props: { fontSize: 16 } });

  const start = dot(plot(firstZ, 0), 'blue');
  const origin = dot(plot(0, 0));
  connect(start, origin, undefined, { artifactType: F.plainLine, sides: { source: 'right', target: 'left' } });
  connect(origin, axisLabel('z', { x: LABEL_X, y: PLOT.y - 15 }), undefined, { sides: { source: 'right', target: 'left' } });
  connect(origin, axisLabel('a', { x: PLOT.x - 15, y: 1000 }), undefined, { sides: { source: 'top', target: 'bottom' } });

  const maximum = plot(0, 1);
  connect(dot(maximum), axisLabel('1', { x: LABEL_X, y: maximum.y - 15 }), undefined, { artifactType: F.dashedLine, props: { color: 'gray' } });

  const end = dot(plot(lastZ, sigmoid(lastZ)), 'blue');
  connect(end, start, undefined, {
    artifactType: F.plainLine, routing: 'curved', props: { color: 'blue' },
    waypoints: CURVE_POINTS.map((z) => plot(z, sigmoid(z))),
  });

  const example = plot(NEURON_SUM, NEURON_OUTPUT);
  dot(example, 'red');
  node(F.equation, `a=${texDecimal(NEURON_OUTPUT, 2)}`, { x: example.x + 40, y: example.y + 10 }, { size: { width: 90, height: 30 }, props: { fontSize: 14 } });
}

/** Abajo a la derecha: predecir, medir el error, repartirlo hacia atrás y ajustar, una y otra vez. */
function drawTraining({ node, rich, connect }: FreeBuilder): void {
  const [left, right, upper, lower] = [860, 1290, 735, 925];
  const step = (title: string, equation: string, position: Position, fill: string) =>
    rich(F.roundedRectangle, [{ text: `${title}\n`, bold: true }, { equation }], position, { width: 290, height: 100 }, { fill, fontSize: 15 });

  node(F.highlight, '3. Cómo aprende', { x: 830, y: 690 }, { size: { width: 780, height: 560 }, props: { fill: AREA_TINT.blue, stroke: 'blue' } });
  const predict = step('Predecir', tex`\hat{\mathbf{y}}=f(\mathbf{x})`, { x: left, y: upper }, 'green');
  const measure = step('Medir el error', tex`L=-\sum_k y_k\ln\hat{y}_k`, { x: right, y: upper }, 'red');
  const propagate = step('Repartirlo hacia atrás', tex`\frac{\partial L}{\partial w}`, { x: right, y: lower }, 'purple');
  const adjust = step('Ajustar los pesos', tex`w\leftarrow w-\eta\,\frac{\partial L}{\partial w}`, { x: left, y: lower }, 'yellow');
  connect(predict, measure, 'predicción');
  connect(measure, propagate, 'error');
  connect(propagate, adjust, 'gradiente');
  connect(adjust, predict, 'otra vuelta');

  node(F.equation, tex`\frac{\partial L}{\partial w_{ji}^{(\ell)}}=\delta_j^{(\ell)}\,a_i^{(\ell-1)}`, { x: 850, y: 1060 }, { size: { width: 200, height: 75 }, props: { fontSize: 17 } });
  node(F.equation, tex`\boldsymbol{\delta}^{(3)}=\hat{\mathbf{y}}-\mathbf{y}`, { x: 1085, y: 1060 }, { size: { width: 170, height: 75 }, props: { fontSize: 17 } });
  node(F.equation, tex`\delta_j^{(\ell)}=\sigma'\!\left(z_j^{(\ell)}\right)\sum_k w_{kj}^{(\ell+1)}\,\delta_k^{(\ell+1)}`, { x: 850, y: 1165 }, { size: { width: 405, height: 70 }, props: { fontSize: 17 } });
  rich(
    F.stickyNote,
    [
      { text: 'Qué es cada letra\n', bold: true },
      { equation: tex`\mathbf{y}` }, { text: ': la respuesta correcta\n' },
      { equation: tex`\hat{\mathbf{y}}` }, { text: ': lo que predijo la red\n' },
      { equation: tex`\delta` }, { text: ': la parte del error de cada neurona\n' },
      { equation: tex`\eta` }, { text: ': qué tan grande es cada ajuste' },
    ],
    { x: 1290, y: 1060 }, { width: 290, height: 145 }, { fontSize: 14 },
  );
}
