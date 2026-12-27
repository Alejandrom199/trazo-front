import { describe, expect, it } from 'vitest';
import { atFrame, enumerateScenarios, validateDiagram, withScenes, type Diagram, type WalkState } from '@/core/model';
import { diagramToText } from '@/diagrams/shared/textExport';
import { NeuralArtifact as N } from './artifactTypes';
import { initialNeuralEdge, resolveNeuralConnection } from './connections';
import { describeNeuralEdges, describeNeurons, FACT, factOf } from './describe';
import { readLesson, type Lesson } from './lesson';
import { lessonStep } from './lessonCard';
import { narrateNeural } from './narrator';
import { activate, asGiven, formatNumber, parseNumber, readNeurons, writtenParameters, type Parameters } from './neurons';
import { neuralRules } from './rules';
import { neuralStoryboard } from './storyboard';
import { createNeuralTemplateBuilder } from './templates/templateBuilder';
import { xorTemplate } from './templates/xorTemplate';
import { backpropagate, correct, totalLoss, writtenAnswers } from './training';
import { neuralWalkthrough as engine } from './walkthrough';

const info = { id: 't', name: 't', description: '', difficulty: 'básico' as const, learningGoals: [] };
const at = { x: 0, y: 0 };

/** Una neurona con esas entradas y pesos: devuelve lo que muestra y las reglas que incumple. */
function single(entries: [value: string, weight: string][], bias: string, activation = 'step') {
  const b = createNeuralTemplateBuilder();
  const inputs = entries.map(([value], index) => b.neuron(`x${index + 1}`, { x: 0, y: index * 100 }, { value }));
  const target = b.neuron('y', { x: 300, y: 0 }, { bias, activation });
  entries.forEach(([, weight], index) => b.weigh(inputs[index]!, target, weight));
  const { diagram } = b.build(info);
  return { diagram, detail: describeNeurons(diagram).get(target)!, rules: validateDiagram(diagram, neuralRules).map((issue) => issue.ruleId) };
}

const run = (diagram: Diagram, chosen?: string): WalkState => {
  let state = engine.start(diagram);
  for (let count = 0; count < 50 && (state.status === 'running' || (state.status === 'choice' && chosen)); count += 1) state = engine.step(diagram, state, chosen);
  return state;
};
const texts = (state: WalkState) => state.log.map((line) => line.text);
const xor = xorTemplate.diagram;
const xorAt = (name: string) => atFrame(xor, xor.frames.find((frame) => frame.name.startsWith(name))!.id);
const lessonOf = (diagram: Diagram): Lesson => {
  const lesson = readLesson(diagram);
  if (typeof lesson === 'string') throw new Error(lesson);
  return lesson;
};
/** Las entradas del XOR sin valor escrito. */
const withoutValues = (diagram: Diagram): Diagram => ({ ...diagram, nodes: diagram.nodes.map((node) => (node.label.startsWith('x') ? { ...node, props: { ...node.props, value: '' } } : node)) });

describe('la cuenta de una neurona', () => {
  it('lee números con punto, coma o signo menos tipográfico, y nada más', () => {
    expect(['1', ' 0,5 ', '-2', '−1.25'].map(parseNumber)).toEqual([1, 0.5, -2, -1.25]);
    for (const text of ['', 'uno', '1.', '1e3', '--1']) expect(parseNumber(text)).toBeNull();
    expect([0.1 + 0.2, -1].map(formatNumber)).toEqual(['0.3', '−1']);
  });

  it.each<[string, [string, string][], string, string, string, string]>([
    ['escalón: una suma justa llega', [['1', '0.5'], ['1', '0.5']], '−1', 'step', '0', '1'],
    ['escalón: los decimales no la dejan corta', [['1', '0.1'], ['1', '0.2']], '-0,3', 'step', '0', '1'],
    ['escalón: un peso negativo resta', [['1', '1'], ['1', '−1']], '-0.5', 'step', '−0.5', '0'],
    ['sigmoide: una suma de 0 es la mitad', [['0', '1']], '0', 'sigmoid', '0', '0.5'],
    ['sigmoide: un sesgo basta para encenderla', [['0', '1']], '4', 'sigmoid', '4', '0.982'],
  ])('%s', (_name, entries, bias, activation, sum, value) => {
    const { detail, rules } = single(entries, bias, activation);
    expect(factOf(detail, FACT.sum)).toBe(sum);
    expect(detail.short).toBe(value);
    expect(rules).toEqual([]);
  });

  it('avisa si falta un número, y no inventa un valor', () => {
    for (const [entries, bias] of [[[['1', '']], '0.5'], [[['1', 'mucho']], '0.5'], [[['1', '1']], 'alto'], [[['sí', '1']], '0.5']] as [[string, string][], string][]) {
      const { detail, rules } = single(entries, bias);
      expect(detail.short).toBe('');
      expect(rules).toEqual(['neural.neuron-number']);
    }
  });

  it('sin valores de entrada no hay cuenta, pero tampoco es un error', () => {
    const { detail, rules, diagram } = single([['', '1']], '0.5');
    expect(detail).toMatchObject({ short: '', facts: [{ name: FACT.bias, value: '0.5' }] });
    expect(rules).toEqual([]);
    expect(narrateNeural(diagram).at(-1)!.text).toBe('«y» suma lo que le llega de «x1» (peso 1), más su sesgo (0.5), y vale 1 si llega a 0.');
  });

  it('una neurona sin unir se señala', () => {
    const b = createNeuralTemplateBuilder();
    b.neuron('a', at);
    b.neuron('b', { x: 200, y: 0 });
    expect(validateDiagram(b.build(info).diagram, neuralRules).map((issue) => issue.ruleId)).toEqual(['neural.neuron-loose', 'neural.neuron-loose']);
  });
});

describe('conexiones entre neuronas', () => {
  const b = createNeuralTemplateBuilder();
  const [x1, x2, y] = [b.neuron('x1', at), b.neuron('x2', at), b.neuron('y', at)];
  const [layer, table, card, error, spare] = [b.layer(N.dense, 'Densa', [3, 0]), b.table('Tabla', at), b.lesson('Pasos', at), b.error('Error', at), b.error('Otro', at)];
  b.weigh(x1, y, '1');
  const { diagram } = b.build(info);
  const result = (from: string, to: string) => resolveNeuralConnection(diagram, from, to);
  const allowed = (from: string, to: string) => result(from, to).allowed;

  it('a una neurona le llegan varias; un peso y una respuesta nuevos valen 1', () => {
    expect(result(x2, y)).toEqual({ allowed: true, edgeType: N.weight });
    expect([N.weight, N.target, N.dataFlow].map((type) => initialNeuralEdge(type).label)).toEqual(['1', '1', '']);
  });

  it('no se repite, no forma ciclos, no se mezcla con capas, y la tabla y la tarjeta no se unen', () => {
    expect([allowed(x1, y), allowed(y, x1), allowed(x1, layer), allowed(layer, y), allowed(x1, table), allowed(card, x1)]).toEqual([false, false, false, false, false, false]);
  });

  it('al error llega la salida, no una neurona que entrega a otra ni una capa; de él no sale nada', () => {
    expect(result(y, error)).toEqual({ allowed: true, edgeType: N.target });
    expect([allowed(x1, error), allowed(layer, error), allowed(error, y), allowed(y, spare)]).toEqual([false, false, false, false]);
  });
});

describe('backpropagation', () => {
  /** La misma derivada, medida moviendo un poco cada parámetro: no depende de la fórmula. */
  it('cada pendiente es lo que de verdad cambia la pérdida, también con dos capas ocultas y dos salidas', () => {
    const b = createNeuralTemplateBuilder();
    const layers = [['x1', 'x2'], ['a', 'b'], ['c', 'd'], ['s', 't']].map((names, column) => names.map((name, row) => b.neuron(name, { x: column * 200, y: row * 150 }, { value: ['0.6', '−1.2'][row], bias: ['0.3', '-0.7'][row] })));
    const error = b.error('L', { x: 900, y: 70 });
    let seed = 0;
    for (const [index, layer] of layers.slice(1).entries()) for (const target of layer) for (const source of layers[index]!) b.weigh(source, target, String([0.8, -0.5, 1.1, -0.9, 0.4][seed++ % 5]));
    layers[3]!.forEach((output, index) => b.weigh(output, error, String(index)));
    const net = readNeurons(b.build(info).diagram);
    const [parameters, answers] = [writtenParameters(net), writtenAnswers(net)];
    const given = asGiven(net, [0.6, -1.2]);
    const loss = (changed: Parameters) => totalLoss(answers, activate(net, given, changed));
    const gradients = backpropagate(net, answers, parameters, activate(net, given, parameters));
    const STEP = 1e-5;
    for (const kind of ['weights', 'biases'] as const) {
      expect(gradients[kind].size).toBe(kind === 'weights' ? 12 : 6);
      for (const [id, slope] of gradients[kind]) {
        const moved = (by: number) => loss({ ...parameters, [kind]: new Map(parameters[kind]).set(id, parameters[kind].get(id)! + by) });
        expect(slope).toBeCloseTo((moved(STEP) - moved(-STEP)) / (2 * STEP), 6);
      }
    }
  });

  it('dice por qué no puede entrenar: el escalón, una respuesta fuera de rango o una tasa de 0', () => {
    const problemOf = (activation: string, answer: string, rate: string) => {
      const b = createNeuralTemplateBuilder();
      const [input, output, error] = [b.neuron('x', at, { value: '1' }), b.neuron('y', { x: 200, y: 0 }, { activation }), b.error('L', { x: 400, y: 0 }, { rate })];
      b.weigh(input, output);
      b.weigh(output, error, answer);
      return validateDiagram(b.build(info).diagram, neuralRules).map((issue) => `${issue.ruleId}: ${issue.message}`).join();
    };
    expect(problemOf('sigmoid', '1', '0.5')).toBe('');
    expect(problemOf('step', '1', '1')).toContain('neural.neuron-training: «y» usa el escalón');
    expect(problemOf('sigmoid', '2', '1')).toContain('neural.neuron-training');
    expect(problemOf('sigmoid', '1', '0')).toContain('La tasa de aprendizaje debe ser un número mayor que 0.');
  });
});

describe('XOR: ida, error y backpropagation', () => {
  const start = xorAt('0 ');
  const idOf = (label: string) => xor.nodes.find((node) => node.label === label)!.id;
  /** Pesos y sesgos en el orden de la guía: los de A, los de B y los de la salida. */
  const inOrder = ({ weights, biases }: Pick<Parameters, 'weights' | 'biases'>, net = readNeurons(start)) =>
    ['A', 'B', 'sal'].flatMap((label) => {
      const neuron = net.neurons.get(idOf(label))!;
      return [...neuron.incoming].sort((a, b) => net.neurons.get(a.sourceId)!.node.position.y - net.neurons.get(b.sourceId)!.node.position.y).map((edge) => weights.get(edge.id)!).concat(biases.get(neuron.node.id)!);
    }).map((value) => Number(value.toFixed(4)) + 0);

  it('da los números de la cuenta hecha a mano: ida, pérdida, culpas, pendientes y parámetros nuevos', () => {
    const { results, training } = lessonOf(start);
    const { loss, gradients, next, nextLoss, nextResults } = training!;
    const values = (of: typeof results) => ['A', 'B', 'sal'].flatMap((label) => [of.get(idOf(label))!.z!, of.get(idOf(label))!.a!]).map((value) => Number(value.toFixed(4)));
    expect(values(results)).toEqual([0.6, 0.6457, -0.4, 0.4013, 0.4914, 0.6204]);
    expect(Number(loss.toFixed(4))).toBe(0.4773);
    expect(['A', 'B', 'sal'].map((label) => Number(gradients.deltas.get(idOf(label))!.toFixed(4)))).toEqual([-0.0608, 0.0365, -0.3796]);
    expect(inOrder(gradients)).toEqual([-0.0608, 0, -0.0608, 0.0365, 0, 0.0365, -0.2451, -0.1523, -0.3796]);
    expect(inOrder(next)).toEqual([0.5608, 0.2, 0.1608, -0.3365, 0.8, -0.1365, 0.9451, -0.2477, 0.5796]);
    expect(values(nextResults).at(-1)).toBe(0.7541);
    expect(Number(nextLoss.toFixed(4))).toBe(0.2823);
  });

  it('un cuadro por cada paso, con su número, y dos con el resultado de entrenar', () => {
    expect(xor.frames.map((frame) => frame.name)).toEqual([
      '0 Valores iniciales',
      '1.1 Suma de A', '1.2 Activación de A', '1.3 Suma de B', '1.4 Activación de B', '1.5 Suma de la salida', '1.6 Predicción',
      '2.1 Pérdida',
      '3.1 Error de la salida', '3.2 Pendientes de la salida', '3.3 Culpa de A', '3.4 Culpa de B', '3.5 Pendientes de A', '3.6 Pendientes de B',
      '4.1 Actualización', '4.2 Comprobación', '4.3 Regreso a las entradas',
      'Atascada', 'Entrenada',
    ]);
  });

  it('cada cuadro muestra solo lo calculado hasta ahí, y la tarjeta cuenta ese paso', () => {
    const shown = (name: string) => {
      const known = describeNeurons(xorAt(name));
      const fact = (label: string, what: string) => factOf(known.get(idOf(label)), what) ?? '·';
      return [fact('A', FACT.sum), fact('A', FACT.value), fact('sal', FACT.value), fact('Error (L)', FACT.loss), fact('A', FACT.delta)].join(' ');
    };
    expect(['0 ', '1.1', '1.2', '1.6', '2.1', '3.1', '3.3', '4.2'].map(shown)).toEqual([
      '· · · · ·', '0.6 · · · ·', '0.6 0.6457 · · ·', '0.6 0.6457 0.6204 · ·', '0.6 0.6457 0.6204 0.4773 ·', '0.6 0.6457 0.6204 0.4773 ·', '0.6 0.6457 0.6204 0.4773 −0.0608', '0.7216 0.673 0.7541 0.2823 −0.0608',
    ]);
    const card = describeNeurons(xorAt('3.3')).get(idOf('Paso a paso'))!;
    expect(card.short).toBe('3.3 Culpa de A');
    expect(card.facts.map((fact) => fact.name)).toEqual(['Qué se calcula', 'Ecuación', 'De dónde sale', 'Con números', 'Trazabilidad']);
    expect(factOf(card, 'Con números')).toContain('0.0608');
  });

  it('los pesos llevan su símbolo y, cuando toca, su pendiente o su valor nuevo', () => {
    const between = (name: string) => {
      const diagram = xorAt(name);
      return describeNeuralEdges(diagram).get(diagram.edges.find((edge) => edge.sourceId === idOf('A') && edge.targetId === idOf('sal'))!.id)!;
    };
    expect(between('1.1').symbol).toMatch(/^w_/);
    expect(['1.1', '3.2', '4.1'].map((name) => between(name).note?.text)).toEqual([undefined, 'pendiente −0.2451', 'nuevo 0.9451']);
  });

  /** Lo que dicen los dos últimos cuadros sale de entrenar de verdad con los cuatro ejemplos. */
  it.each([
    ['Atascada', [0.5, 0.2, 0.1, -0.3, 0.8, -0.1, 0.7, -0.4, 0.2], [0.001, 0.5, 0.999, 0.5]],
    ['Entrenada', [0.7, 0.5, -0.2, -0.5, 0, -0.2, 0.6, -0.4, 0], [0.001, 0.999, 0.999, 0.001]],
  ])('«%s» es adonde llega la red tras 10 000 épocas', (name, initial, expected) => {
    const net = readNeurons(start);
    const ids = ['A', 'B', 'sal'].map(idOf);
    const slots = ids.map((id) => [...net.neurons.get(id)!.incoming].sort((a, b) => net.neurons.get(a.sourceId)!.node.position.y - net.neurons.get(b.sourceId)!.node.position.y).map((edge) => edge.id));
    let parameters: Parameters = {
      weights: new Map(slots.flatMap((edges, row) => edges.map((id, column) => [id, initial[row * 3 + column]!] as const))),
      biases: new Map(ids.map((id, row) => [id, initial[row * 3 + 2]!])),
    };
    const examples = [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]].map(([x1, x2, y]) => ({ given: asGiven(net, [x1!, x2!]), answers: new Map([[idOf('sal'), y!]]) }));
    const respond = (with_: Parameters) => examples.map(({ given }) => activate(net, given, with_).get(idOf('sal'))!.a!);
    for (let epoch = 0; epoch < 10_000; epoch += 1) {
      const all = examples.map(({ given, answers }) => backpropagate(net, answers, parameters, activate(net, given, parameters)));
      const mean = (kind: 'weights' | 'biases') => new Map([...all[0]![kind].keys()].map((id) => [id, all.reduce((total, gradients) => total + gradients[kind].get(id)! / all.length, 0)]));
      parameters = correct(parameters, { weights: mean('weights'), biases: mean('biases') }, 1);
    }
    const drawn = inOrder(writtenParameters(readNeurons(xorAt(name))));
    inOrder(parameters).forEach((value, index) => expect(drawn[index]).toBeCloseTo(value, 1));
    respond(parameters).forEach((value, index) => expect(value).toBeCloseTo(expected[index]!, 2));
    respond(writtenParameters(readNeurons(xorAt(name)))).forEach((value, index) => expect(value).toBeCloseTo(expected[index]!, 2));
  }, 20_000);

  it('la tabla responde a los cuatro ejemplos y resalta el que está puesto', () => {
    const table = describeNeurons(xorAt('Entrenada')).get(idOf('Lo que responde'))!;
    expect(table.facts.map((fact) => fact.name)).toEqual(['x1, x2', '0, 0', '0, 1', '1, 0', '1, 1']);
    expect(table.facts.slice(1).map((fact) => Math.round(parseNumber(fact.value)!))).toEqual([0, 1, 1, 0]);
    expect(table.short).toBe('1, 0');
  });
});

describe('la cuenta en el recorrido, la narración y el texto', () => {
  it('con valores escritos, el recorrido sigue los mismos pasos y termina con la pérdida nueva', () => {
    const state = run(xorAt('0 '));
    expect(state.status).toBe('finished');
    expect(texts(state)).toContain('Entran x1 = 1 y x2 = 0.');
    expect(texts(state).filter((text) => /^\d\.\d · /.test(text))).toHaveLength(16);
    expect(texts(state).at(-1)).toBe('Terminó una vuelta: la pérdida pasó de 0.4773 a 0.2823. Entrenar es repetirla miles de veces.');
  });

  it('sin valores, pregunta qué ejemplo probar y hace solo la ida', () => {
    const diagram = withoutValues(xorAt('Entrenada'));
    const state = run(diagram, 'neural:case:1,1');
    expect(state.status).toBe('finished');
    expect(texts(state).at(-1)).toBe('La red responde sal = 0.0009.');
    expect(texts(state).join()).not.toContain('2.1 ·');
    const { scenarios } = enumerateScenarios(engine, diagram, () => null);
    expect(scenarios.map((scenario) => Math.round(Number(scenario.final.log.at(-1)!.text.match(/= ([\d.]+)\.$/)![1])))).toEqual([0, 1, 1, 0]);
  });

  it('un peso que no es un número detiene el recorrido y dice cuál', () => {
    const state = run(single([['1', 'mucho']], '0.5').diagram);
    expect(state.status).toBe('stuck');
    expect(texts(state).at(-1)).toContain('un peso que no es un número: «mucho»');
  });

  it('la narración cuenta las neuronas y todos los pasos', () => {
    const lines = narrateNeural(xorAt('0 ')).map((line) => line.text);
    expect(lines[0]).toBe('La red tiene 5 neuronas: 2 de entrada, 2 en capas ocultas, 1 de salida.');
    expect(lines).toHaveLength(18);
  });

  it('como texto salen los sesgos, los pesos y la tabla', () => {
    const text = diagramToText(xorAt('Entrenada'), 'mermaid');
    for (const part of ['−9.4', '−15.65', 'x1, x2: sal']) expect(text).toContain(part);
  });
});

describe('cuadros que arma la red', () => {
  /** Una red dibujada a mano, sin tarjeta ni error. */
  const drawn = (value: string) => {
    const b = createNeuralTemplateBuilder();
    b.weigh(b.neuron('x', at, { value }), b.neuron('y', { x: 300, y: 0 }));
    return b.build(info).diagram;
  };

  it('agrega la tarjeta y hace un cuadro por paso, sin tocar lo dibujado', () => {
    const diagram = drawn('1');
    const scenes = neuralStoryboard.scenes(diagram);
    if (!Array.isArray(scenes)) throw new Error('Debía armar los cuadros.');
    expect(scenes.map((scene) => scene.name)).toEqual(['0 Valores iniciales', '1.1 Suma de la salida', '1.2 Predicción']);
    const told = withScenes(diagram, scenes);
    expect(told.nodes).toHaveLength(3);
    expect(told.nodes.slice(0, 2)).toEqual(diagram.nodes);
    expect(told.frames.map((frame) => atFrame(told, frame.id).nodes.at(-1)!.props[lessonStep.key])).toEqual(['0', '1.1', '1.2']);
  });

  it('si falta algo dice qué, y sin neuronas no se ofrece', () => {
    expect(neuralStoryboard.scenes(drawn(''))).toContain('Faltan valores');
    expect(neuralStoryboard.scenes({ ...drawn(''), nodes: [], edges: [] })).toBeNull();
  });
});
