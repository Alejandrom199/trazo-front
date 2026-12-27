/** Claves del catálogo del diagrama de red neuronal. Constantes en vez de strings sueltos, para evitar errores de tipeo. */
export const NeuralArtifact = {
  input: 'input',
  output: 'output',
  loss: 'loss',
  dense: 'dense',
  conv: 'conv',
  pooling: 'pooling',
  flatten: 'flatten',
  upsample: 'upsample',
  embedding: 'embedding',
  recurrent: 'recurrent',
  attention: 'attention',
  activation: 'activation',
  normalization: 'normalization',
  dropout: 'dropout',
  add: 'add',
  concat: 'concat',
  note: 'note',
  neuron: 'neuron',
  truthTable: 'truthTable',
  neuronError: 'neuronError',
  lesson: 'neuronLesson',
  dataFlow: 'dataFlow',
  weight: 'weight',
  target: 'target',
  annotationLink: 'annotationLink',
} as const;

const N = NeuralArtifact;

/** Uniones: lo único que recibe datos de varias capas a la vez. */
export const MERGE_TYPES: ReadonlySet<string> = new Set([N.add, N.concat]);

/** Todo lo que procesa el dato por capas. Las neuronas sueltas hacen su propia cuenta (ver neurons.ts). */
export const LAYER_TYPES: ReadonlySet<string> = new Set([
  N.input, N.output, N.loss, N.dense, N.conv, N.pooling, N.flatten, N.upsample, N.embedding, N.recurrent, N.attention, N.activation, N.normalization, N.dropout, N.add, N.concat,
]);
