import { originOf, type AddStep } from './lesson';
import { activate, formatNumber, isInput, plainName, type Neuron, type NeuronNet, type Parameters, type Results } from './neurons';
import { answerSymbol, biasSymbol, deltaSymbol, lines, listed, roleName, sideBySide, sumSymbol, table, tex, texFactor, valueSymbol, weightSymbol } from './notation';
import { backpropagate, backwardLayers, correct, learningRate, totalLoss, writtenAnswers, type Answers, type Gradients } from './training';

/** Fases 2 a 4 de la lección: el error, la vuelta que reparte la culpa, y el ajuste de los parámetros. */

export interface Training {
  answers: Answers;
  rate: number;
  loss: number;
  gradients: Gradients;
  /** Los parámetros corregidos, y lo que responde la red con ellos. */
  next: Parameters;
  nextResults: Results;
  nextLoss: number;
}

export function trainingSteps(add: AddStep, net: NeuronNet, given: (input: Neuron) => number | null, parameters: Parameters, results: Results, activationCodes: ReadonlyMap<string, string>): Training {
  const answers = writtenAnswers(net);
  const rate = learningRate(net)!;
  const gradients = backpropagate(net, answers, parameters, results);
  const next = correct(parameters, gradients, rate);
  const nextResults = activate(net, given, next);
  const training: Training = { answers, rate, loss: totalLoss(answers, results), gradients, next, nextResults, nextLoss: totalLoss(answers, nextResults) };

  addLoss(add, net, training, results, activationCodes);
  const deltaCodes = new Map<string, string>();
  const gradientCodes: string[] = [];
  for (const layer of backwardLayers(net)) {
    for (const neuron of layer) deltaCodes.set(neuron.node.id, addDelta(add, net, neuron, training, parameters, results, activationCodes, deltaCodes));
    for (const neuron of layer) gradientCodes.push(addGradients(add, net, neuron, training, results, activationCodes, deltaCodes));
  }
  addUpdate(add, net, training, parameters, gradientCodes);
  addCheck(add, net, training, results);
  addRepeat(add, net);
  return training;
}

const targetsOf = (net: NeuronNet) => [...net.targets].map(([id, edge]) => ({ neuron: net.neurons.get(id)!, edge }));

function addLoss(add: AddStep, net: NeuronNet, { answers, loss }: Training, results: Results, activationCodes: ReadonlyMap<string, string>): void {
  const measured = targetsOf(net).map(({ neuron }) => ({ neuron, answer: answers.get(neuron.node.id)!, prediction: results.get(neuron.node.id)!.a! }));
  const [y, guess] = measured.length === 1 ? [answerSymbol(net, measured[0]!.neuron), valueSymbol(net, measured[0]!.neuron)] : ['y', '\\hat{y}'];
  const terms = measured.map(({ answer, prediction }) => logTerm(answer, tex(prediction)));
  add(2, {
    kind: 'loss',
    title: 'Pérdida',
    what: 'Un solo número que dice qué tan mal predijo la red: 0 si acertó con toda seguridad, y crece cuanto más segura estaba de lo contrario.',
    formula: `L = -${measured.length > 1 ? '\\sum ' : ''}\\left[\\, ${y} \\ln(${guess}) + (1 - ${y}) \\ln(1 - ${guess}) \\,\\right]`,
    numbers: lines([
      measured.map(({ neuron, answer }) => `${answerSymbol(net, neuron)} = ${tex(answer)}`).join(' \\qquad '),
      `L = ${terms.join(' ')} = ${tex(loss)}`,
    ]),
    uses: `Usa ${listed(measured.map(({ neuron }) => `la predicción de ${plainName(neuron)} (${activationCodes.get(neuron.node.id)})`))} y la respuesta correcta.`,
    text: `La respuesta correcta es ${listed(measured.map(({ answer }) => formatNumber(answer)))} y la red dio ${listed(measured.map(({ prediction }) => formatNumber(prediction)))}: la pérdida es ${formatNumber(loss)}.`,
    results: [{ name: 'Pérdida (L)', value: formatNumber(loss) }],
    nodeIds: [net.error!.id],
    edgeIds: targetsOf(net).map(({ edge }) => edge.id),
  });
}

/** Con y = 1 o y = 0, uno de los dos términos de la pérdida se anula. */
function logTerm(answer: number, prediction: string): string {
  if (answer === 1) return `- \\ln(${prediction})`;
  if (answer === 0) return `- \\ln(1 - ${prediction})`;
  return `- [\\, ${tex(answer)} \\ln(${prediction}) + (1 - ${tex(answer)}) \\ln(1 - ${prediction}) \\,]`;
}

/** Culpa de una neurona: la de la salida sale de comparar; la de una oculta, de las neuronas a las que entrega. */
function addDelta(add: AddStep, net: NeuronNet, neuron: Neuron, { answers, gradients }: Training, { weights }: Parameters, results: Results, activationCodes: ReadonlyMap<string, string>, deltaCodes: ReadonlyMap<string, string>): string {
  const { id } = neuron.node;
  const name = plainName(neuron);
  const a = results.get(id)!.a!;
  const [delta, guess, sum] = [deltaSymbol(neuron), valueSymbol(net, neuron), sumSymbol(neuron)];
  const value = gradients.deltas.get(id)!;
  const answer = answers.get(id);
  const nextOnes = neuron.outgoing.filter((edge) => deltaCodes.has(edge.targetId)).map((edge) => ({ edge, neuron: net.neurons.get(edge.targetId)!, delta: gradients.deltas.get(edge.targetId)!, weight: weights.get(edge.id)! }));

  const grouped = (terms: readonly string[]) => (terms.length > 1 ? `\\left(${terms.join(' + ')}\\right)` : terms[0]!);
  const own = answer === undefined ? [] : [{ symbols: `${guess} - ${answerSymbol(net, neuron)}`, numbers: `${tex(a)} - ${tex(answer)}` }];
  const fromNext = nextOnes.length === 0 ? [] : [{
    symbols: `${grouped(nextOnes.map((next) => `${deltaSymbol(next.neuron)} \\cdot ${weightSymbol(net, next.edge)}`))} \\cdot ${guess}\\,(1 - ${guess})`,
    numbers: `${grouped(nextOnes.map((next) => `${texFactor(next.delta)} \\cdot ${texFactor(next.weight)}`))} \\cdot ${tex(a)} \\cdot (1 - ${tex(a)})`,
  }];
  const parts = [...own, ...fromNext];
  const isOutput = own.length > 0;
  const role = roleName(net, neuron);
  const advice = Math.abs(value) < 5e-5 ? 'casi no influye en el error' : value < 0 ? 'conviene que su suma suba' : 'conviene que su suma baje';
  return add(3, {
    kind: 'delta',
    title: isOutput ? `Error de ${role}` : `Culpa de ${name}`,
    what: isOutput
      ? 'Cuánto cambiaría la pérdida si la suma de la salida subiera un poco. Es donde empieza la vuelta.'
      : `«${name}» no tiene una respuesta correcta propia: su culpa se deduce de las neuronas a las que entrega, por el mismo peso que llevó la señal.`,
    formula: `${delta} = \\frac{dL}{d${sum}} = ${parts.map((part) => part.symbols).join(' + ')}`,
    origin: isOutput
      ? `${chainLink('L', guess)} \\cdot ${chainLink(guess, sum)} = \\left(-\\frac{y}{${guess}} + \\frac{1 - y}{1 - ${guess}}\\right) \\cdot ${guess}\\,(1 - ${guess}) = ${guess} - y`
      : nextOnes.length === 1
        ? `\\underbrace{${chainLink('L', sumSymbol(nextOnes[0]!.neuron))}}_{${deltaSymbol(nextOnes[0]!.neuron)}} \\cdot \\underbrace{${chainLink(sumSymbol(nextOnes[0]!.neuron), guess)}}_{${weightSymbol(net, nextOnes[0]!.edge)}} \\cdot \\underbrace{${chainLink(guess, sum)}}_{${guess}(1 - ${guess})}`
        : `\\sum_{k} \\underbrace{\\frac{dL}{dz_k}}_{\\delta_k} \\cdot \\underbrace{\\frac{dz_k}{d${guess}}}_{\\text{su peso}} \\cdot \\underbrace{${chainLink(guess, sum)}}_{${guess}(1 - ${guess})}`,
    numbers: `${delta} = ${parts.map((part) => part.numbers).join(' + ')} = ${tex(value)}`,
    uses: `Usa ${listed([
      ...(isOutput ? [`la predicción (${activationCodes.get(id)})`, 'la respuesta correcta'] : []),
      ...nextOnes.map((next) => `la culpa de ${plainName(next.neuron)} (${deltaCodes.get(next.neuron.node.id)})`),
      ...(nextOnes.length === 0 ? [] : [nextOnes.length === 1 ? 'el peso que las une' : 'los pesos que las unen']),
      ...(isOutput ? [] : [`su activación (${activationCodes.get(id)})`]),
    ])}.`,
    text: `La culpa de «${name}» es ${formatNumber(value)}: ${advice}.`,
    results: [{ name: `Culpa de ${name} (δ)`, value: formatNumber(value) }],
    nodeIds: [id],
    edgeIds: [...(net.targets.has(id) ? [net.targets.get(id)!.id] : []), ...nextOnes.map((next) => next.edge.id)],
    direction: 'backward',
  });
}

/** Un tramo de la regla de la cadena: cuánto cambia uno cuando se mueve el otro. */
const chainLink = (changes: string, moves: string): string => `\\frac{d${changes}}{d${moves}}`;

function addGradients(add: AddStep, net: NeuronNet, neuron: Neuron, { gradients }: Training, results: Results, activationCodes: ReadonlyMap<string, string>, deltaCodes: ReadonlyMap<string, string>): string {
  const { id } = neuron.node;
  const name = plainName(neuron);
  const delta = gradients.deltas.get(id)!;
  const entries = neuron.incoming.map((edge) => ({ edge, source: net.neurons.get(edge.sourceId)!, value: results.get(edge.sourceId)!.a!, slope: gradients.weights.get(edge.id)! }));
  const slopeOf = (symbol: string) => `\\frac{dL}{d${symbol}}`;
  return add(3, {
    kind: 'gradient',
    title: `Pendientes de ${roleName(net, neuron)}`,
    what: `Cuánto cambia la pérdida si se mueve cada peso que llega a «${name}», o su sesgo: su culpa por lo que entró por esa flecha.`,
    formula: sideBySide([...entries.map(({ edge, source }) => `${slopeOf(weightSymbol(net, edge))} = ${deltaSymbol(neuron)} \\cdot ${valueSymbol(net, source)}`), `${slopeOf(biasSymbol(neuron))} = ${deltaSymbol(neuron)}`], 3),
    origin: `\\frac{dL}{dw} = ${chainLink('L', sumSymbol(neuron))} \\cdot ${chainLink(sumSymbol(neuron), 'w')} = ${deltaSymbol(neuron)} \\cdot (\\text{lo que entra por } w)`,
    numbers: sideBySide([...entries.map(({ edge, value, slope }) => `${slopeOf(weightSymbol(net, edge))} = ${tex(delta)} \\cdot ${texFactor(value)} = ${tex(slope)}`), `${slopeOf(biasSymbol(neuron))} = ${tex(delta)}`], 2),
    uses: `Usa la culpa de ${name} (${deltaCodes.get(id)}) y ${listed(entries.map(({ source }) => originOf(source, activationCodes)))}.`,
    text: `Pendientes de lo que llega a «${name}»: ${listed([...entries.map(({ source, slope }) => `${formatNumber(slope)} el peso de ${plainName(source)}`), `${formatNumber(delta)} su sesgo`])}.`,
    results: [...entries.map(({ source, slope }) => ({ name: `Pendiente de ${plainName(source)} a ${name}`, value: formatNumber(slope) })), { name: `Pendiente del sesgo de ${name}`, value: formatNumber(delta) }],
    nodeIds: [id],
    edgeIds: neuron.incoming.map((edge) => edge.id),
    direction: 'backward',
  });
}

/** Cada peso y cada sesgo, con su símbolo, su valor y su pendiente. */
function parameterRows(net: NeuronNet, { gradients, next }: Training, { weights, biases }: Parameters) {
  return net.order.filter((neuron) => !isInput(neuron)).flatMap((neuron) => {
    const { id } = neuron.node;
    return [
      ...neuron.incoming.map((edge) => ({ symbol: weightSymbol(net, edge), before: weights.get(edge.id)!, slope: gradients.weights.get(edge.id) ?? 0, after: next.weights.get(edge.id)! })),
      { symbol: biasSymbol(neuron), before: biases.get(id)!, slope: gradients.biases.get(id) ?? 0, after: next.biases.get(id)! },
    ];
  });
}

function addUpdate(add: AddStep, net: NeuronNet, training: Training, parameters: Parameters, gradientCodes: readonly string[]): void {
  const rows = parameterRows(net, training, parameters);
  const moved = rows.filter((row) => row.before !== row.after).length;
  const [first] = rows;
  add(4, {
    kind: 'update',
    title: 'Actualización',
    what: `Cada peso y cada sesgo se mueve en contra de su pendiente, todos a la vez. La tasa de aprendizaje, η = ${formatNumber(training.rate)}, dice cuánto. Si una entrada vale 0, su peso no cambia.`,
    formula: `w^{\\text{nuevo}} = w - \\eta \\cdot \\frac{dL}{dw} \\qquad \\text{p. ej. } ${first!.symbol}: \\; ${tex(first!.before)} - ${tex(training.rate)} \\cdot ${texFactor(first!.slope)} = ${tex(first!.after)}`,
    numbers: table(['', 'antes', 'pendiente', 'nuevo'], rows.map((row) => [row.symbol, tex(row.before), tex(row.slope), tex(row.after)])),
    uses: `Usa los valores iniciales (0) y las pendientes (${listed(gradientCodes)}).`,
    text: `Se corrigen los parámetros con tasa ${formatNumber(training.rate)}: ${moved === rows.length ? `cambian los ${rows.length}` : `cambian ${moved} de ${rows.length}`}.`,
    results: [{ name: 'Parámetros que cambian', value: `${moved} de ${rows.length}` }],
    nodeIds: [net.error!.id, ...backwardLayers(net).flat().map((neuron) => neuron.node.id)],
    edgeIds: [],
  });
}

function addCheck(add: AddStep, net: NeuronNet, { loss, nextLoss, nextResults }: Training, results: Results): void {
  const columns = net.order.filter((neuron) => !isInput(neuron)).flatMap((neuron) => {
    const [before, after] = [results.get(neuron.node.id)!, nextResults.get(neuron.node.id)!];
    return [[sumSymbol(neuron), tex(before.z!), tex(after.z!)], [valueSymbol(net, neuron), tex(before.a!), tex(after.a!)]];
  });
  const improved = nextLoss < loss;
  add(4, {
    kind: 'check',
    title: 'Comprobación',
    what: `La misma ida con los parámetros nuevos: ${improved ? 'la pérdida bajó, así que la corrección sirvió.' : 'la pérdida no bajó. La tasa de aprendizaje es demasiado grande: prueba con una menor.'}`,
    numbers: table(['', 'antes', 'después'], [...columns, ['L', tex(loss), tex(nextLoss)]]),
    uses: 'Usa los parámetros nuevos (4.1) y repite los pasos de la ida y la pérdida.',
    text: `Con los parámetros nuevos, la pérdida pasa de ${formatNumber(loss)} a ${formatNumber(nextLoss)}.`,
    results: [{ name: 'Pérdida antes', value: formatNumber(loss) }, { name: 'Pérdida después', value: formatNumber(nextLoss) }],
    nodeIds: [net.error!.id, ...net.outputs.map((output) => output.node.id)],
    edgeIds: [...net.order.flatMap((neuron) => neuron.incoming.map((edge) => edge.id)), ...targetsOf(net).map(({ edge }) => edge.id)],
  });
}

function addRepeat(add: AddStep, net: NeuronNet): void {
  add(4, {
    kind: 'repeat',
    title: 'Regreso a las entradas',
    what: 'Los parámetros nuevos pasan a ser los de partida y todo vuelve a 1.1 con otro ejemplo: con uno solo, la red solo aprende ese caso. Una pasada por todos los ejemplos es una época.',
    formula: 'L = \\frac{1}{m} \\sum_{i=1}^{m} L_i \\qquad \\frac{dL}{dw} = \\frac{1}{m} \\sum_{i=1}^{m} \\frac{dL_i}{dw}',
    uses: 'Con varios ejemplos (m) a la vez, se minimiza la pérdida promedio y cada pendiente es el promedio de las suyas.',
    text: 'Con los parámetros nuevos, todo vuelve a empezar con otro ejemplo.',
    results: [],
    nodeIds: net.inputs.map((input) => input.node.id),
    edgeIds: net.inputs.flatMap((input) => input.outgoing.map((edge) => edge.id)),
  });
}
