import type { DiagramNode } from '@/core/model';
import { readNumberProperty, readSelectProperty, readTextProperty, type SelectPropertyDefinition } from '@/core/registry';
import { NeuralArtifact as N } from './artifactTypes';
import * as P from './properties';
import { formatCount, formatShape, isImage, isSequence, parseShape, sameShape, valuesIn, type Shape } from './shape';

/**
 * Qué hace cada capa: única fuente de sus formas, sus parámetros y cómo se cuenta su
 * parte del recorrido. Los parámetros incluyen los sesgos y son solo los que se entrenan
 * (una normalización por lote guarda además promedios que no se entrenan).
 */
export interface LayerSpec {
  /** Cómo está configurada, en una línea corta: va dentro de la figura. */
  summary: (node: DiagramNode) => string;
  /** Qué sale y cuánto aprende con esas entradas, o por qué no puede procesarlas. */
  compute: (node: DiagramNode, inputs: readonly Shape[]) => LayerResult;
  /** Qué le hace al dato en la ida. */
  forward: (node: DiagramNode, inputs: readonly Shape[], training: boolean) => string;
  /** Qué hace con el error en la vuelta. */
  backward: (node: DiagramNode) => string;
}

export interface LayerProblem {
  message: string;
  suggestion: string;
}

export type LayerResult = { output: Shape; params: number } | { problem: LayerProblem };

const plural = (count: number, one: string, many: string) => `${formatCount(count)} ${count === 1 ? one : many}`;
const last = (shape: Shape) => shape.at(-1)!;
const problem = (message: string, suggestion: string): LayerResult => ({ problem: { message, suggestion } });
const option = (node: DiagramNode, definition: SelectPropertyDefinition) => definition.options.find(({ value }) => value === readSelectProperty(node, definition))!.label;

/** Nombre corto de la activación, o null si no lleva. */
function activationName(node: DiagramNode, definition: SelectPropertyDefinition = P.activation): string | null {
  const value = readSelectProperty(node, definition);
  if (value === 'none') return null;
  return value === 'tanh' ? 'Tanh' : option(node, definition);
}
const withActivation = (node: DiagramNode, text: string) => [text, activationName(node)].filter(Boolean).join(' · ');
const thenActivates = (node: DiagramNode) => (activationName(node) ? ` y luego aplica ${activationName(node)}` : '');

const LEARNS = 'Calcula cuánto influyó cada uno de sus pesos en el error y pasa el resto hacia atrás';

/** Pesos y sesgos de una compuerta de una celda recurrente: mira la entrada y su propia memoria. */
const gateParams = (inputs: number, units: number) => (inputs + units) * units + units;
const GATES: Record<string, number> = { lstm: 4, gru: 3, simple: 1 };
const LOSS_SUMMARY: Record<string, string> = { crossEntropy: 'Entropía cruzada', binaryCrossEntropy: 'Entropía binaria', squaredError: 'Error cuadrático' };
const OPTIMIZER_SUMMARY: Record<string, string> = { adam: 'Adam', sgd: 'SGD', rmsprop: 'RMSprop' };

const needsImage = (what: string, input: Shape): LayerResult =>
  problem(`${what} trabaja sobre una imagen (alto × ancho × canales), pero recibe ${formatShape(input)}.`, 'Ponla antes de aplanar, o corrige la forma del dato en la entrada.');
const needsSequence = (what: string, input: Shape): LayerResult =>
  problem(`${what} trabaja sobre una secuencia (pasos × valores), pero recibe ${formatShape(input)}.`, 'Si es un texto, pon antes una capa de incrustación (embedding).');

const unchanged = (input: Shape): LayerResult => ({ output: input, params: 0 });

export const LAYERS: Record<string, LayerSpec> = {
  [N.input]: {
    summary: () => 'Dato de entrada',
    compute: (node) => {
      const text = readTextProperty(node, P.inputShape);
      const shape = parseShape(text);
      return shape ? { output: shape, params: 0 } : problem(`La forma «${text}» no se entiende.`, 'Escribe números enteros separados por ×, por ejemplo 28 × 28 × 1.');
    },
    forward: () => 'El dato entra a la red convertido en números',
    backward: () => 'El error llegó al principio: el dato de entrada no se corrige',
  },
  [N.output]: {
    summary: () => 'Lo que la red responde',
    compute: (_node, [input]) => unchanged(input!),
    forward: () => 'La red entrega su respuesta',
    backward: () => 'El error entra por la salida y empieza el camino de vuelta',
  },
  [N.loss]: {
    summary: (node) => `${LOSS_SUMMARY[readSelectProperty(node, P.lossFunction)]} · ${optimizerName(node)}`,
    // Todo el error de la red se resume en un solo número.
    compute: () => ({ output: [1], params: 0 }),
    forward: (node) => `Compara la respuesta con la correcta y resume el error en un número, con ${option(node, P.lossFunction).toLowerCase()}`,
    backward: () => 'Mide hacia dónde habría que mover la respuesta para equivocarse menos',
  },
  [N.dense]: {
    summary: (node) => withActivation(node, plural(readNumberProperty(node, P.units), 'neurona', 'neuronas')),
    compute: (node, [input]) => {
      const units = readNumberProperty(node, P.units);
      return { output: [...input!.slice(0, -1), units], params: last(input!) * units + units };
    },
    forward: (node, [input]) => `Cada neurona combina los ${formatCount(last(input!))} valores que le llegan, con un peso para cada uno${thenActivates(node)}`,
    backward: () => LEARNS,
  },
  [N.conv]: {
    summary: (node) => {
      const side = readNumberProperty(node, P.kernel);
      return withActivation(node, `${plural(readNumberProperty(node, P.filters), 'filtro', 'filtros')} ${side} × ${side}`);
    },
    compute: (node, [input]) => {
      if (!isImage(input!)) return needsImage('La convolución', input!);
      const [height, width, channels] = input as [number, number, number];
      const side = readNumberProperty(node, P.kernel);
      const step = readNumberProperty(node, P.stride);
      const filters = readNumberProperty(node, P.filters);
      const padded = readSelectProperty(node, P.padding) === 'same';
      if (!padded && (side > height || side > width)) {
        return problem(`Un filtro de ${side} × ${side} no cabe en una imagen de ${height} × ${width}.`, 'Usa un filtro más chico o elige «Con relleno».');
      }
      const along = (size: number) => (padded ? Math.ceil(size / step) : Math.floor((size - side) / step) + 1);
      return { output: [along(height), along(width), filters], params: (side * side * channels + 1) * filters };
    },
    forward: (node) => {
      const side = readNumberProperty(node, P.kernel);
      return `Cada filtro de ${side} × ${side} recorre la imagen buscando un patrón y deja un mapa de dónde lo encontró${thenActivates(node)}`;
    },
    backward: () => 'Calcula cómo ajustar cada filtro para reconocer mejor su patrón y pasa el resto hacia atrás',
  },
  [N.pooling]: {
    summary: (node) => {
      const mode = readSelectProperty(node, P.poolingMode);
      const side = readNumberProperty(node, P.poolSize);
      return mode === 'global' ? 'Promedio global' : `${mode === 'max' ? 'Máximo' : 'Promedio'} de ${side} × ${side}`;
    },
    compute: (node, [input]) => {
      if (readSelectProperty(node, P.poolingMode) === 'global') {
        return isImage(input!) || isSequence(input!) ? { output: [last(input!)], params: 0 } : problem(`El promedio global resume una imagen o una secuencia, pero recibe ${formatShape(input!)}.`, 'Quítalo: el dato ya es una lista.');
      }
      if (!isImage(input!)) return needsImage('El agrupamiento', input!);
      const [height, width, channels] = input as [number, number, number];
      const side = readNumberProperty(node, P.poolSize);
      if (side > height || side > width) return problem(`Una zona de ${side} × ${side} no cabe en una imagen de ${height} × ${width}.`, 'Usa una zona más chica o quita un agrupamiento anterior.');
      return { output: [Math.floor(height / side), Math.floor(width / side), channels], params: 0 };
    },
    forward: (node) => {
      const mode = readSelectProperty(node, P.poolingMode);
      if (mode === 'global') return 'Resume todo en un solo promedio por canal';
      return `Resume cada zona en ${mode === 'max' ? 'su valor más alto' : 'su promedio'}; la imagen se achica y queda lo importante`;
    },
    backward: (node) => (readSelectProperty(node, P.poolingMode) === 'max' ? 'No tiene pesos: devuelve el error solo al valor que ganó en cada zona' : 'No tiene pesos: reparte el error por igual en cada zona'),
  },
  [N.flatten]: {
    summary: () => 'De mapa a lista',
    compute: (_node, [input]) => ({ output: [valuesIn(input!)], params: 0 }),
    forward: () => 'Pone todos los valores en una sola fila, sin cambiarlos',
    backward: () => 'No tiene pesos: devuelve el error a su lugar en el mapa',
  },
  [N.upsample]: {
    summary: (node) => `Amplía × ${readNumberProperty(node, P.upsampleFactor)}`,
    compute: (node, [input]) => {
      if (!isImage(input!)) return needsImage('La ampliación', input!);
      const [height, width, channels] = input as [number, number, number];
      const factor = readNumberProperty(node, P.upsampleFactor);
      return { output: [height * factor, width * factor, channels], params: 0 };
    },
    forward: () => 'Repite cada valor para agrandar la imagen',
    backward: () => 'No tiene pesos: junta el error de los valores que había repetido',
  },
  [N.embedding]: {
    summary: (node) => `${formatCount(readNumberProperty(node, P.vocabulary))} palabras · vector de ${formatCount(readNumberProperty(node, P.dimensions))}`,
    compute: (node, [input]) => {
      if (input!.length !== 1) return problem(`La incrustación espera una lista de palabras, pero recibe ${formatShape(input!)}.`, 'Escribe en la entrada un solo número: cuántas palabras tiene el texto.');
      const [words] = input as [number];
      const dimensions = readNumberProperty(node, P.dimensions);
      const positions = readSelectProperty(node, P.positions) === 'learned' ? words * dimensions : 0;
      return { output: [words, dimensions], params: readNumberProperty(node, P.vocabulary) * dimensions + positions };
    },
    forward: (node) => `Cambia cada palabra por ${plural(readNumberProperty(node, P.dimensions), 'número', 'números')} que representan su significado${readSelectProperty(node, P.positions) === 'learned' ? ' y les suma su posición en el texto' : ''}`,
    backward: () => 'Ajusta los números de las palabras que aparecieron, para que las parecidas queden cerca',
  },
  [N.recurrent]: {
    summary: (node) => `${readSelectProperty(node, P.cell) === 'simple' ? 'RNN' : option(node, P.cell)} · ${plural(readNumberProperty(node, P.recurrentUnits), 'unidad', 'unidades')}`,
    compute: (node, [input]) => {
      if (!isSequence(input!)) return needsSequence('Una capa recurrente', input!);
      const [steps, values] = input as [number, number];
      const units = readNumberProperty(node, P.recurrentUnits);
      return {
        output: readSelectProperty(node, P.returns) === 'all' ? [steps, units] : [units],
        params: GATES[readSelectProperty(node, P.cell)]! * gateParams(values, units),
      };
    },
    forward: (node, [input]) => `Lee la secuencia en orden, ${plural(input![0]!, 'paso', 'pasos')}, y en cada uno actualiza lo que recuerda${readSelectProperty(node, P.returns) === 'all' ? '; entrega su memoria en todos los pasos' : '; entrega lo que recuerda al final'}`,
    backward: () => 'El error vuelve paso a paso por la secuencia, del último al primero, y ajusta qué recordar y qué olvidar',
  },
  [N.attention]: {
    summary: (node) => plural(readNumberProperty(node, P.heads), 'cabeza', 'cabezas'),
    compute: (node, [input]) => {
      if (!isSequence(input!)) return needsSequence('La atención', input!);
      const values = last(input!);
      const heads = readNumberProperty(node, P.heads);
      if (values % heads !== 0) return problem(`${plural(values, 'valor', 'valores')} por palabra no se reparten en partes iguales entre ${plural(heads, 'cabeza', 'cabezas')}.`, `Usa un número de cabezas que divida a ${formatCount(values)}.`);
      // Consulta, clave, valor y la mezcla final de las cabezas.
      return { output: input!, params: 4 * (values * values + values) };
    },
    forward: (node, [input]) => `Cada una de las ${plural(input![0]!, 'palabra', 'palabras')} mira a todas las demás y toma más de las que le importan, de ${plural(readNumberProperty(node, P.heads), 'forma distinta', 'formas distintas')}`,
    backward: () => 'Ajusta en qué se fija cada cabeza y pasa el resto hacia atrás',
  },
  [N.activation]: {
    summary: (node) => activationName(node, P.activationFunction) ?? '',
    compute: (_node, [input]) => unchanged(input!),
    forward: (node) => ACTIVATION_TEXT[readSelectProperty(node, P.activationFunction)]!,
    backward: (node) => (readSelectProperty(node, P.activationFunction) === 'relu' ? 'No tiene pesos: deja volver el error solo por donde el valor era positivo' : 'No tiene pesos: frena el error donde la función está casi plana'),
  },
  [N.normalization]: {
    summary: (node) => (readSelectProperty(node, P.normalizationKind) === 'batch' ? 'Por lote' : 'Por capa'),
    compute: (_node, [input]) => ({ output: input!, params: 2 * last(input!) }),
    forward: (node) => `Lleva los valores a una escala parecida${readSelectProperty(node, P.normalizationKind) === 'batch' ? ', comparándolos con el resto del lote' : ', dentro de cada ejemplo'}, para que el entrenamiento sea estable`,
    backward: () => 'Ajusta su escala y su centro, y pasa el resto hacia atrás',
  },
  [N.dropout]: {
    summary: (node) => `Apaga el ${readNumberProperty(node, P.dropRate)} %`,
    compute: (_node, [input]) => unchanged(input!),
    forward: (node, _inputs, training) => (training
      ? `Apaga al azar el ${readNumberProperty(node, P.dropRate)} % de los valores, para que la red no dependa de unos pocos`
      : 'Solo actúa al entrenar; al usar la red deja pasar todo'),
    backward: () => 'No tiene pesos: el error vuelve solo por los valores que no se apagaron',
  },
  [N.add]: {
    summary: () => 'Suma valor a valor',
    compute: (_node, inputs) => {
      const [first] = inputs;
      return inputs.every((input) => sameShape(input, first!)) ? unchanged(first!) : problem(`Solo se suman datos de la misma forma, y recibe ${inputs.map(formatShape).join(' y ')}.`, 'Iguala las formas (p. ej. con «Con relleno» o los mismos filtros), o usa una concatenación.');
    },
    forward: (_node, inputs) => `Suma, valor a valor, lo que llega de sus ${formatCount(inputs.length)} ramas`,
    backward: () => 'Reparte el mismo error a todas sus ramas; por el atajo llega entero a las primeras capas',
  },
  [N.concat]: {
    summary: () => 'Una rama tras otra',
    compute: (_node, inputs) => {
      const [first] = inputs;
      const fits = inputs.every((input) => sameShape(input.slice(0, -1), first!.slice(0, -1)));
      return fits
        ? { output: [...first!.slice(0, -1), inputs.reduce((total, input) => total + last(input), 0)], params: 0 }
        : problem(`Para concatenar, solo puede cambiar la última dimensión, y recibe ${inputs.map(formatShape).join(' y ')}.`, 'Iguala el alto y el ancho de las ramas antes de unirlas.');
    },
    forward: (_node, inputs) => `Pone juntos los canales de sus ${formatCount(inputs.length)} ramas, sin mezclarlos`,
    backward: () => 'Le devuelve a cada rama la parte del error que le toca',
  },
};

const ACTIVATION_TEXT: Record<string, string> = {
  relu: 'Deja pasar lo positivo y convierte lo negativo en cero',
  gelu: 'Como ReLU, pero con una curva suave cerca del cero',
  sigmoid: 'Lleva cada valor a un número entre 0 y 1',
  tanh: 'Lleva cada valor a un número entre −1 y 1',
  softmax: 'Convierte los valores en probabilidades que suman 1',
};

export const optimizerName = (node: DiagramNode): string => OPTIMIZER_SUMMARY[readSelectProperty(node, P.optimizer)]!;

/** La activación con que termina una capa ('none' si no lleva); null si la capa no decide la escala de su salida. */
export function finalActivation(node: DiagramNode): string | null {
  if (node.artifactType === N.activation) return readSelectProperty(node, P.activationFunction);
  if (node.artifactType === N.dense || node.artifactType === N.conv) return readSelectProperty(node, P.activation);
  return null;
}
