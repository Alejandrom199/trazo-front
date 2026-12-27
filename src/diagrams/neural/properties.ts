import type { NumberPropertyDefinition, SelectPropertyDefinition, TextPropertyDefinition } from '@/core/registry';

/** Lo que se configura en cada capa. Única fuente: el panel las muestra y el cálculo de formas las lee. */

const count = (key: string, label: string, defaultValue: number, max: number, min = 1): NumberPropertyDefinition => ({ kind: 'number', key, label, min, max, defaultValue });

const choice = (key: string, label: string, defaultValue: string, options: Record<string, string>, hint?: string): SelectPropertyDefinition => ({
  kind: 'select', key, label, defaultValue, hint, options: Object.entries(options).map(([value, text]) => ({ value, label: text })),
});

/** Funciones de activación; `none` deja la salida tal cual. */
const ACTIVATIONS = { none: 'Ninguna', relu: 'ReLU', gelu: 'GELU', sigmoid: 'Sigmoide', tanh: 'Tangente hiperbólica', softmax: 'Softmax' };

export const inputShape: TextPropertyDefinition = {
  kind: 'text', key: 'shape', label: 'Forma del dato', defaultValue: '28 × 28 × 1', placeholder: 'p. ej. 28 × 28 × 1',
  hint: 'Imagen: alto × ancho × canales. Texto: cuántas palabras. Tabla: cuántas columnas.',
};

export const units = count('units', 'Neuronas', 64, 100_000);
export const activation = choice('activation', 'Activación', 'relu', ACTIVATIONS);
export const recurrentUnits = count('units', 'Unidades de memoria', 64, 10_000);

export const filters = count('filters', 'Filtros', 32, 4096);
export const kernel = count('kernel', 'Lado del filtro', 3, 31);
export const stride = count('stride', 'Paso', 1, 16);
export const padding = choice('padding', 'Relleno del borde', 'valid', { valid: 'Sin relleno (se achica)', same: 'Con relleno (conserva el tamaño)' });

export const poolingMode = choice('mode', 'Qué conserva', 'max', { max: 'El máximo de cada zona', average: 'El promedio de cada zona', global: 'El promedio de todo (global)' });
export const poolSize = count('size', 'Lado de la zona', 2, 64);
export const upsampleFactor = count('factor', 'Cuánto amplía', 2, 16);

export const vocabulary = count('vocabulary', 'Palabras del vocabulario', 10_000, 10_000_000);
export const dimensions = count('dimensions', 'Valores por palabra', 64, 100_000);
export const positions = choice('positions', 'Posición de cada palabra', 'no', { no: 'No se agrega', learned: 'Se suma, aprendida' }, 'La atención no sabe el orden de las palabras: necesita que se le sume la posición.');

export const cell = choice('cell', 'Tipo de celda', 'lstm', { lstm: 'LSTM', gru: 'GRU', simple: 'Simple (RNN)' });
export const returns = choice('returns', 'Qué entrega', 'last', { last: 'Solo el último paso', all: 'Todos los pasos' });
export const heads = count('heads', 'Cabezas', 4, 256);

export const activationFunction = choice('function', 'Función', 'relu', Object.fromEntries(Object.entries(ACTIVATIONS).filter(([value]) => value !== 'none')));
export const normalizationKind = choice('kind', 'Normaliza', 'batch', { batch: 'Por lote (BatchNorm)', layer: 'Por capa (LayerNorm)' });
export const dropRate = count('rate', 'Neuronas que apaga (%)', 50, 95);

export const neuronValue: TextPropertyDefinition = {
  kind: 'text', key: 'value', label: 'Valor de entrada', defaultValue: '', placeholder: 'p. ej. 1',
  hint: 'Solo cuenta si no le llega ninguna flecha: el de las demás sale de su cuenta.',
};
export const neuronActivation = choice('activation', 'Activación', 'sigmoid', { sigmoid: 'Sigmoide (entre 0 y 1)', step: 'Escalón (0 o 1)' }, 'Para entrenar la red hace falta la sigmoide.');
export const bias: TextPropertyDefinition = {
  kind: 'text', key: 'bias', label: 'Sesgo (b)', defaultValue: '0', placeholder: 'p. ej. −0.5',
  hint: 'Se suma a lo que le llega. En una entrada no cuenta.',
};
export const learningRate: TextPropertyDefinition = {
  kind: 'text', key: 'rate', label: 'Tasa de aprendizaje (η)', defaultValue: '1', placeholder: 'p. ej. 0.1',
  hint: 'Tamaño de cada corrección: muy grande, se pasa; muy pequeña, tarda.',
};
export const lossFunction = choice('function', 'Cómo mide el error', 'crossEntropy', {
  crossEntropy: 'Entropía cruzada (varias clases)',
  binaryCrossEntropy: 'Entropía cruzada binaria (sí o no)',
  squaredError: 'Error cuadrático medio (un número)',
});
export const optimizer = choice('optimizer', 'Cómo corrige los pesos', 'adam', { adam: 'Adam', sgd: 'Descenso de gradiente (SGD)', rmsprop: 'RMSprop' });
