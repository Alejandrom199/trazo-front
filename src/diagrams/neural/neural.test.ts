import { describe, expect, it } from 'vitest';
import { enumerateScenarios, validateDiagram, type Diagram, type WalkState } from '@/core/model';
import { neuralModule } from '.';
import { NeuralArtifact as N } from './artifactTypes';
import { resolveNeuralConnection } from './connections';
import { narrateNeural } from './narrator';
import { describeLayers, readNetwork } from './network';
import { neuralRules } from './rules';
import { formatCount, formatShape, parseShape } from './shape';
import { neuralTemplates } from './templates';
import { createNeuralTemplateBuilder } from './templates/templateBuilder';
import { neuralWalkthrough as engine } from './walkthrough';

const info = { id: 't', name: 't', description: '', difficulty: 'básico' as const, learningGoals: [] };
type Step = [type: string, props?: Record<string, unknown>];

/** Una red en fila: entrada con esa forma y luego las capas dadas. */
function chain(shape: string, ...steps: Step[]): { diagram: Diagram; ids: string[] } {
  const b = createNeuralTemplateBuilder();
  const ids = [b.layer(N.input, 'Entrada', [0, 0], { shape }), ...steps.map(([type, props], index) => b.layer(type, `Capa ${index + 1}`, [index + 1, 0], props))];
  b.chain(...ids);
  return { diagram: b.build(info).diagram, ids };
}

/** Lo que sale y aprende la última capa. */
function lastOf(shape: string, ...steps: Step[]) {
  const { diagram, ids } = chain(shape, ...steps);
  const { output, params, problem } = readNetwork(diagram).layers.get(ids.at(-1)!)!;
  return { output: output && formatShape(output), params, problem: problem?.message ?? null };
}

/** Los ejemplos por capas; el XOR, neurona por neurona, se prueba en neurons.test.ts. */
const layered = neuralTemplates.filter(({ diagram }) => readNetwork(diagram).layers.size > 0);
const example = (id: string) => neuralTemplates.find((template) => template.id === `neural.${id}`)!.diagram;
const ruleIds = (diagram: Diagram) => validateDiagram(diagram, neuralRules).map((issue) => issue.ruleId);
const run = (diagram: Diagram, ...chosen: string[]): WalkState => {
  let state = engine.start(diagram);
  const pending = [...chosen];
  for (let count = 0; count < 200 && (state.status === 'running' || (state.status === 'choice' && pending.length > 0)); count += 1) {
    state = engine.step(diagram, state, state.status === 'choice' ? pending.shift() : undefined);
  }
  return state;
};
const texts = (state: WalkState) => state.log.map((item) => item.text);

describe('forma del dato', () => {
  it('se escribe con ×, x, * o comas, y solo admite enteros positivos', () => {
    for (const text of ['28 × 28 × 1', '28x28x1', '28*28*1', ' 28, 28, 1 ']) expect(parseShape(text)).toEqual([28, 28, 1]);
    for (const text of ['', '28 ×', '0', '-3', '2.5', 'foto', '1×2×3×4×5']) expect(parseShape(text)).toBeNull();
  });

  it('separa los miles con un espacio fijo desde cinco cifras', () => {
    expect([1600, 34_826, 1_234_567].map(formatCount)).toEqual(['1600', '34\u00a0826', '1\u00a0234\u00a0567']);
  });
});

describe('formas y parámetros de cada capa', () => {
  it.each<[string, string, Step, string, number]>([
    ['densa', '784', [N.dense, { units: 128 }], '128', 100_480],
    ['convolución sin relleno', '28 × 28 × 1', [N.conv, { filters: 32, kernel: 3 }], '26 × 26 × 32', 320],
    ['convolución con relleno y paso 2', '7 × 7 × 3', [N.conv, { filters: 8, kernel: 3, stride: 2, padding: 'same' }], '4 × 4 × 8', 224],
    ['convolución sin relleno y paso 2', '7 × 7 × 3', [N.conv, { filters: 8, kernel: 3, stride: 2 }], '3 × 3 × 8', 224],
    ['agrupamiento, que descarta lo que sobra', '13 × 13 × 32', [N.pooling, { size: 2 }], '6 × 6 × 32', 0],
    ['promedio global de una imagen', '8 × 8 × 16', [N.pooling, { mode: 'global' }], '16', 0],
    ['aplanar', '5 × 5 × 64', [N.flatten], '1600', 0],
    ['ampliar', '64 × 64 × 32', [N.upsample, { factor: 2 }], '128 × 128 × 32', 0],
    ['incrustación', '200', [N.embedding, { vocabulary: 10_000, dimensions: 64 }], '200 × 64', 640_000],
    ['incrustación con posiciones aprendidas', '200', [N.embedding, { vocabulary: 10_000, dimensions: 64, positions: 'learned' }], '200 × 64', 652_800],
    ['LSTM', '200 × 64', [N.recurrent, { units: 64 }], '64', 33_024],
    ['GRU que entrega todos los pasos', '200 × 64', [N.recurrent, { cell: 'gru', units: 64, returns: 'all' }], '200 × 64', 24_768],
    ['recurrente simple', '10 × 4', [N.recurrent, { cell: 'simple', units: 8 }], '8', 104],
    ['atención', '128 × 64', [N.attention, { heads: 4 }], '128 × 64', 16_640],
    ['normalización', '26 × 26 × 32', [N.normalization], '26 × 26 × 32', 64],
    ['dropout', '128', [N.dropout], '128', 0],
  ])('%s', (_name, shape, step, output, params) => {
    expect(lastOf(shape, step)).toEqual({ output: output.replace(/(\d+)/g, (size) => formatCount(Number(size))), params, problem: null });
  });

  it('explica por qué una capa no puede procesar lo que le llega', () => {
    expect(lastOf('784', [N.conv]).problem).toContain('trabaja sobre una imagen');
    expect(lastOf('2 × 2 × 1', [N.conv]).problem).toContain('no cabe');
    expect(lastOf('200', [N.recurrent]).problem).toContain('trabaja sobre una secuencia');
    expect(lastOf('10 × 65', [N.attention]).problem).toContain('no se reparten en partes iguales');
    expect(lastOf('28 × 28 × 1', [N.embedding]).problem).toContain('lista de palabras');
    expect(lastOf('foto').problem).toContain('no se entiende');
  });

  it('una capa que recibe algo que no se pudo calcular queda sin calcular, sin repetir el error', () => {
    const { diagram, ids } = chain('784', [N.conv], [N.flatten]);
    expect(readNetwork(diagram).layers.get(ids[2]!)).toMatchObject({ output: null, problem: null });
    expect(ruleIds(diagram).filter((id) => id === 'neural.shape')).toHaveLength(1);
  });

  it('la suma exige formas iguales; la concatenación, que solo cambie la última dimensión', () => {
    const merge = (type: string, filters: number, stride = 1) => {
      const b = createNeuralTemplateBuilder();
      const input = b.layer(N.input, 'Imagen', [0, 0], { shape: '8 × 8 × 4' });
      const conv = b.layer(N.conv, 'Conv', [1, 0], { filters, stride, padding: 'same' });
      const union = b.layer(type, 'Unión', [2, 0]);
      b.chain(input, conv, union);
      b.connect(input, union);
      const layer = readNetwork(b.build(info).diagram).layers.get(union)!;
      return layer.output ? formatShape(layer.output) : layer.problem!.message;
    };
    expect(merge(N.add, 4)).toBe('8 × 8 × 4');
    expect(merge(N.add, 6)).toContain('misma forma');
    expect(merge(N.concat, 6)).toBe('8 × 8 × 10');
    expect(merge(N.concat, 6, 2)).toContain('última dimensión');
  });
});

describe('ejemplos', () => {
  it.each([
    ['digits', 109_386], // 100 480 + 8256 + 650
    ['house-price', 833], // 288 + 528 + 17
    ['image-classifier', 34_826], // el ejemplo de MNIST de la documentación de Keras
    ['review-sentiment', 673_089], // 640 000 + 33 024 + 65
    ['autoencoder', 209_968], // 100 480 + 4128 + 4224 + 101 136
  ])('%s aprende los parámetros esperados', (id, total) => {
    expect(readNetwork(example(id)).totalParams).toBe(total);
  });

  it('todos se calculan enteros, no dan ningún aviso y su salida tiene la forma que promete', () => {
    const outputs: Record<string, string> = { digits: '10', 'house-price': '1', 'image-classifier': '10', 'review-sentiment': '1', autoencoder: '784', residual: '10', segmentation: '128 × 128 × 1', transformer: '4' };
    for (const { id, diagram } of layered) {
      const { layers, order } = readNetwork(diagram);
      expect(order, id).toHaveLength(layers.size);
      expect(order.every((layer) => layer.output !== null), id).toBe(true);
      expect(validateDiagram(diagram, neuralRules), id).toEqual([]);
      const output = order.find((layer) => layer.node.artifactType === N.output)!;
      expect(formatShape(output.output!), id).toBe(outputs[id.replace('neural.', '')]);
    }
  });
});

describe('conexiones', () => {
  const b = createNeuralTemplateBuilder();
  const input = b.layer(N.input, 'Entrada', [0, 0], { shape: '8' });
  const first = b.layer(N.dense, 'Densa 1', [1, 0]);
  const second = b.layer(N.dense, 'Densa 2', [2, 0]);
  const add = b.layer(N.add, 'Suma', [3, 0]);
  const output = b.layer(N.output, 'Salida', [4, 0]);
  const loss = b.layer(N.loss, 'Pérdida', [5, 0]);
  b.chain(input, first, second, add);
  const { diagram } = b.build(info);
  const connect = (from: string, to: string) => resolveNeuralConnection(diagram, from, to);

  it('el dato sale de la entrada, avanza y termina en la salida o en la pérdida', () => {
    expect(connect(add, output)).toEqual({ allowed: true, edgeType: N.dataFlow });
    expect(connect(output, loss)).toMatchObject({ allowed: true });
    for (const [from, to] of [[first, input], [loss, second], [output, first], [first, first]] as const) expect(connect(from, to)).toMatchObject({ allowed: false });
  });

  it('una capa recibe un solo dato y una unión, varios, pero no dos veces el mismo', () => {
    expect(connect(input, second)).toMatchObject({ allowed: false, reason: expect.stringContaining('suma o una concatenación') });
    expect(connect(first, add)).toMatchObject({ allowed: true });
    expect(connect(second, add)).toMatchObject({ allowed: false });
  });

  it('no deja formar ciclos', () => {
    const c = createNeuralTemplateBuilder();
    const start = c.layer(N.add, 'Suma', [0, 0]);
    const end = c.layer(N.dense, 'Densa', [1, 0]);
    c.chain(start, end);
    expect(resolveNeuralConnection(c.build(info).diagram, end, start)).toMatchObject({ allowed: false, reason: expect.stringContaining('ciclo') });
  });
});

describe('reglas', () => {
  it('avisa si falta la entrada o la salida, y de lo que queda suelto', () => {
    const b = createNeuralTemplateBuilder();
    b.layer(N.dense, 'Densa', [0, 0]);
    expect(ruleIds(b.build(info).diagram)).toEqual(expect.arrayContaining(['neural.no-input', 'neural.no-output', 'neural.unreached']));
    expect(ruleIds(chain('8', [N.dense]).diagram)).toContain('neural.dead-end');
  });

  it('detecta un ciclo que llegó en un archivo', () => {
    const { diagram, ids } = chain('8', [N.add], [N.dense], [N.output]);
    const [flow] = diagram.edges;
    const cyclic = { ...diagram, edges: [...diagram.edges, { ...flow!, id: 'vuelta', sourceId: ids[2]!, targetId: ids[1]! }] };
    expect(readNetwork(cyclic).cyclic.map((layer) => layer.node.id)).toEqual(ids.slice(1));
    expect(ruleIds(cyclic)).toContain('neural.cycle');
    const state = run(cyclic);
    expect(state.status).toBe('stuck');
    expect(texts(state).at(-1)).toContain('forman un ciclo');
  });

  it('dos densas seguidas necesitan una activación entre ellas', () => {
    expect(ruleIds(chain('8', [N.dense, { activation: 'none' }], [N.dense]).diagram)).toContain('neural.linear-stack');
    expect(ruleIds(chain('8', [N.dense, { activation: 'none' }], [N.activation], [N.dense]).diagram)).not.toContain('neural.linear-stack');
  });

  it('una densa sobre una imagen pide aplanar antes', () => {
    expect(ruleIds(chain('28 × 28 × 1', [N.dense]).diagram)).toContain('neural.dense-on-image');
    expect(ruleIds(chain('28 × 28 × 1', [N.flatten], [N.dense]).diagram)).not.toContain('neural.dense-on-image');
  });

  it.each([
    ['softmax', 'crossEntropy', 10, false],
    ['softmax', 'crossEntropy', 1, true],
    ['none', 'crossEntropy', 10, true],
    ['sigmoid', 'binaryCrossEntropy', 1, false],
    ['softmax', 'binaryCrossEntropy', 2, true],
    ['none', 'squaredError', 1, false],
    ['softmax', 'squaredError', 3, true],
  ])('activación %s con pérdida %s y %i valores → avisa: %s', (activation, lossFunction, units, warns) => {
    const { diagram } = chain('8', [N.dense, { activation, units }], [N.output], [N.loss, { function: lossFunction }]);
    expect(ruleIds(diagram).includes('neural.loss-activation')).toBe(warns);
  });
});

describe('recorrido', () => {
  const digits = example('digits');

  it('usar la red: pasa por cada capa hasta la salida, sin medir el error', () => {
    const state = run(digits, 'neural:use');
    expect(state.status).toBe('finished');
    expect(texts(state).at(-1)).toBe('La red termina en «Dígito del 0 al 9»: 10.');
    expect(texts(state).some((text) => text.startsWith('«Pérdida»') || text.startsWith('Vuelta'))).toBe(false);
  });

  it('entrenar: ida, vuelta en orden inverso, corrección, y se puede repetir con otro lote', () => {
    const once = run(digits, 'neural:train');
    expect(once.status).toBe('choice');
    const back = texts(once).filter((text) => text.startsWith('Vuelta por ')).map((text) => /«(.+?)»/.exec(text)![1]);
    expect(back).toEqual(['Pérdida', 'Dígito del 0 al 9', 'Una por dígito', 'Densa 2', 'Densa 1', 'Dígito escrito a mano']);
    expect(texts(once)).toContainEqual(expect.stringContaining('Adam mueve un poco los 109\u00a0386 parámetros'));
    const twice = run(digits, 'neural:train', 'neural:repeat', 'neural:stop');
    expect(twice.status).toBe('finished');
    expect(texts(twice).filter((text) => text.startsWith('Vuelta por «Pérdida»'))).toHaveLength(2);
  });

  it('las lecturas siguen la etapa, la forma del dato y los parámetros', () => {
    let state = engine.start(digits);
    expect(engine.readings!(digits, state)).toEqual([{ name: 'Etapa', value: 'Antes de empezar' }]);
    state = engine.step(digits, engine.step(digits, state, 'neural:train'));
    expect(engine.readings!(digits, state)).toEqual([
      { name: 'Etapa', value: 'Ida' },
      { name: 'Dato que sale', value: '128' },
      { name: 'Parámetros', value: '100\u00a0480 de 109\u00a0386' },
    ]);
  });

  it('dropout solo actúa al entrenar', () => {
    const cnn = example('image-classifier');
    const dropoutText = (choice: string) => texts(run(cnn, choice)).find((text) => text.startsWith('«Dropout»'));
    expect(dropoutText('neural:train')).toContain('apaga al azar el 50 %');
    expect(dropoutText('neural:use')).toContain('solo actúa al entrenar');
  });

  it('una unión espera a todas sus ramas', () => {
    const order = readNetwork(example('segmentation')).order.map((layer) => layer.node.label);
    expect(order.indexOf('Juntar')).toBeGreaterThan(order.indexOf('Agrandar'));
    expect(order.indexOf('Juntar')).toBeGreaterThan(order.indexOf('Detalle'));
  });

  it('se traba y explica por qué cuando una capa no encaja, le falta una rama o no hay entrada', () => {
    const wrong = run(chain('784', [N.conv], [N.output]).diagram);
    expect(wrong).toMatchObject({ status: 'stuck' });
    expect(texts(wrong).at(-1)).toContain('trabaja sobre una imagen');

    const b = createNeuralTemplateBuilder();
    const input = b.layer(N.input, 'Entrada', [0, 0], { shape: '8' });
    const lonely = b.layer(N.dense, 'Suelta', [0, 1]);
    const add = b.layer(N.add, 'Suma', [1, 0]);
    b.chain(input, add);
    b.connect(lonely, add);
    const waiting = run(b.build(info).diagram);
    expect(waiting.status).toBe('stuck');
    expect(texts(waiting).at(-1)).toContain('espera una rama a la que nunca llega el dato');

    const empty = createNeuralTemplateBuilder();
    empty.layer(N.dense, 'Densa', [0, 0]);
    expect(run(empty.build(info).diagram).status).toBe('stuck');
  });

  it('sus caminos: usarla, entrenarla con un lote o con más', () => {
    for (const { id, diagram } of layered) {
      const { scenarios, truncated } = enumerateScenarios(engine, diagram, () => null);
      expect(truncated).toBe(false);
      expect(scenarios.map((scenario) => scenario.final.status), id).toEqual(['finished', 'finished', 'finished']);
    }
  });
});

describe('lo que se lee fuera del recorrido', () => {
  it('el taller compara cifras que da el propio cálculo', () => {
    expect(lastOf('128 × 128 × 3', [N.flatten], [N.dense, { units: 128 }]).params).toBe(6_291_584);
    expect(lastOf('128 × 128 × 3', [N.conv, { filters: 32, kernel: 3 }]).params).toBe(896);
    expect(ruleIds(neuralModule.guide.workshop!.correctionChallenges[0]!.diagram.diagram).sort()).toEqual(['neural.linear-stack', 'neural.loss-activation', 'neural.shape']);
  });

  it('cada figura muestra la forma de su salida y, si no encaja, el motivo', () => {
    const { diagram, ids } = chain('28 × 28 × 1', [N.conv], [N.recurrent]);
    const details = describeLayers(diagram);
    expect(details.get(ids[1]!)).toMatchObject({ short: '26 × 26 × 32', facts: [{ name: 'Entra', value: '28 × 28 × 1' }, { name: 'Sale', value: '26 × 26 × 32' }, { name: 'Parámetros', value: '320' }] });
    expect(details.get(ids[2]!)!.problem).toContain('trabaja sobre una secuencia');
  });

  it('la narración va de la entrada a la salida y cierra con el total', () => {
    const lines = narrateNeural(example('image-classifier')).map((line) => line.text);
    expect(lines[0]).toBe('La red recibe «Imagen»: 28 × 28 × 1.');
    expect(lines.at(-1)).toBe('En total la red aprende 34\u00a0826 parámetros. La que más tiene es «Conv 2», con 18\u00a0496.');
    expect(narrateNeural(chain('8').diagram)).not.toEqual([]);
  });

  it('cada propiedad con opciones tiene un valor por defecto válido', () => {
    for (const kind of Object.values(neuralModule.nodeKinds)) {
      for (const property of kind.properties) if (property.kind === 'select') expect(property.options.map((option) => option.value)).toContain(property.defaultValue);
    }
  });
});
