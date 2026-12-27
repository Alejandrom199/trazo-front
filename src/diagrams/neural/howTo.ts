import type { ArtifactPlace, HowTo, HowToPath } from '@/core/registry';
import { NeuralArtifact as N } from './artifactTypes';

/** Cómo se dibuja una red: por capas, o neurona por neurona si es pequeña y se quiere ver la cuenta. */

const layersPath: HowToPath = {
  id: 'layers',
  name: 'Por capas',
  steps: [
    { title: 'El dato que entra', why: 'Empieza por la entrada y su forma: una imagen de 28×28×1, una frase de 40 palabras. De ella sale el tamaño de todo lo demás.', artifactTypes: [N.input] },
    {
      title: 'Las capas que aprenden',
      why: 'Elige según el dato: convolución para imágenes, embedding con recurrente o atención para texto, densa para tablas y para decidir al final.',
      artifactTypes: [N.embedding, N.conv, N.recurrent, N.attention, N.dense],
    },
    { title: 'Lo que acompaña a cada capa', why: 'Justo después de la capa a la que ayudan: normalizan, activan o apagan neuronas al azar para que no memorice.', artifactTypes: [N.normalization, N.activation, N.dropout], optional: true },
    { title: 'Los cambios de tamaño', why: 'Entre bloques: el pooling resume la imagen, el aplanado la convierte en una lista para la capa densa y el aumento la agranda.', artifactTypes: [N.pooling, N.flatten, N.upsample], optional: true },
    { title: 'Donde se juntan ramas', why: 'Una capa recibe un solo dato. Si llegan dos caminos, primero pasan por una suma o una concatenación.', artifactTypes: [N.add, N.concat], optional: true },
    { title: 'La respuesta', why: 'Cierra el camino. Su tamaño dice qué responde: 10 números para 10 clases, 1 para sí o no.', artifactTypes: [N.output] },
    { title: 'Lo que mide el error', why: 'Solo si vas a contar el entrenamiento: compara la respuesta con la correcta. Va al final porque nada sale de ella.', artifactTypes: [N.loss], optional: true },
    { title: 'Las flechas', why: 'Une de la entrada a la salida. El dato avanza en un solo sentido y cada flecha muestra el tamaño que lleva.', artifactTypes: [N.dataFlow] },
  ],
};

const neuronsPath: HowToPath = {
  id: 'neurons',
  name: 'Neurona por neurona',
  steps: [
    { title: 'Las neuronas', why: 'En columnas, de izquierda a derecha: primero las de entrada, luego la capa oculta y al final la salida. La que no recibe flechas es una entrada y su valor se escribe.', artifactTypes: [N.neuron] },
    { title: 'Los pesos', why: 'Une cada neurona con todas las de la columna siguiente y escribe el peso en la flecha: con eso ya se calcula la respuesta.', artifactTypes: [N.weight] },
    { title: 'El error', why: 'Después de la salida. La flecha que llega a él lleva la respuesta correcta; al unirlo aparecen la culpa de cada neurona y los pesos nuevos.', artifactTypes: [N.neuronError, N.target], optional: true },
    { title: 'Lo que se llena solo', why: 'Aparte y sin flechas: la tabla prueba todas las combinaciones de la entrada y la tarjeta cuenta los cálculos en orden.', artifactTypes: [N.truthTable, N.lesson], optional: true },
  ],
};

const LEARNERS = [N.embedding, N.conv, N.recurrent, N.attention, N.dense];
const MERGES = [N.add, N.concat];

const places: Record<string, ArtifactPlace> = {
  [N.input]: { before: [], after: [...LEARNERS, N.flatten], why: 'De aquí sale el dato: a ella no le llega nada.' },
  [N.embedding]: { before: [N.input], after: [N.recurrent, N.attention, N.flatten, N.dense], why: 'Convierte cada palabra en números, así que va antes de cualquier capa que calcule con ellas.' },
  [N.conv]: {
    before: [N.input, ...MERGES, N.upsample, N.dropout, N.pooling, N.normalization, N.activation, N.conv],
    after: [N.conv, N.normalization, N.activation, N.pooling, N.upsample, N.dropout, N.flatten, ...MERGES, N.output],
    why: 'Busca formas en la imagen. Se ponen varias seguidas: las primeras ven bordes y las últimas, objetos.',
  },
  [N.recurrent]: { before: [N.input, N.embedding, N.dropout, N.recurrent], after: [N.recurrent, N.dropout, N.flatten, N.dense], why: 'Lee la secuencia en orden y resume lo leído para la capa que decide.' },
  [N.attention]: { before: [N.input, N.embedding, N.normalization, N.attention], after: [N.attention, N.normalization, N.dropout, ...MERGES, N.flatten, N.dense], why: 'Relaciona cada parte de la secuencia con las demás, cuando ya son números.' },
  [N.dense]: {
    before: [N.input, N.embedding, N.recurrent, N.attention, ...MERGES, N.activation, N.normalization, N.dropout, N.flatten, N.dense],
    after: [N.dense, N.activation, N.normalization, N.dropout, ...MERGES, N.output],
    why: 'Junta todo lo que encontraron las anteriores para decidir. Por eso suele ser la última antes de la salida.',
  },

  [N.normalization]: { before: [N.attention, ...MERGES, N.dense, N.conv], after: [N.activation, N.dropout, N.pooling, N.conv, N.attention, N.dense], why: 'Pone en la misma escala lo que entrega la capa anterior, antes de activarlo.' },
  [N.activation]: { before: [...MERGES, N.dense, N.conv, N.normalization], after: [N.conv, N.pooling, N.dropout, N.dense, N.output], why: 'Decide qué pasa de lo que calculó la capa anterior. Sin ella, dos capas seguidas valen por una.' },
  [N.dropout]: { before: [N.attention, N.recurrent, N.normalization, N.activation, N.pooling, N.conv, N.dense], after: [N.dense, N.conv, N.recurrent, N.output], why: 'Apaga neuronas al entrenar para que la red no memorice. Va después de la capa a la que se lo hace.' },

  [N.pooling]: { before: [N.normalization, N.activation, N.conv], after: [N.conv, N.dropout, N.flatten], why: 'Resume lo que encontró la convolución y achica la imagen antes de seguir.' },
  [N.flatten]: { before: [N.input, N.embedding, N.recurrent, N.attention, N.conv, N.pooling], after: [N.dense], why: 'La capa densa recibe una lista, no una imagen: el aplanado va justo antes de ella.' },
  [N.upsample]: { before: [N.conv], after: [N.conv, ...MERGES], why: 'Devuelve a la imagen el tamaño que perdió, en la segunda mitad de la red.' },

  [N.add]: { before: [N.attention, N.upsample, N.dense, N.conv], after: [N.normalization, N.activation, N.conv, N.dense], why: 'Suma el camino corto con el largo: va donde los dos se encuentran.' },
  [N.concat]: { before: [N.attention, N.upsample, N.dense, N.conv], after: [N.normalization, N.activation, N.conv, N.dense], why: 'Pone un dato junto al otro: va donde se encuentran dos ramas.' },

  [N.output]: { before: [N.conv, N.dropout, N.activation, N.dense], after: [N.loss], why: 'Recibe la última capa. Lo único que puede venir después es la pérdida.' },
  [N.loss]: { before: [N.output], after: [], why: 'Compara la salida con la respuesta correcta. El error vuelve por las mismas flechas.' },

  [N.neuron]: { before: [N.neuron], after: [N.neuron, N.neuronError, N.truthTable, N.lesson], why: 'Recibe de las de su izquierda y entrega a las de su derecha. Si no recibe de nadie, es una entrada.' },
  [N.neuronError]: { before: [N.neuron], after: [], why: 'Compara la neurona de salida con la respuesta correcta: por eso va detrás de ella.' },
  [N.truthTable]: { where: 'Aparte, sin flechas', before: [N.neuron], after: [], why: 'Lee la red entera: hasta que no estén las neuronas, no tiene qué probar.', unlinked: true },
  [N.lesson]: { where: 'Debajo de la red, sin flechas', before: [N.neuron], after: [], why: 'Cuenta los cálculos de la red terminada, así que se agrega al final.', spot: 'below', unlinked: true },
};

export const neuralHowTo: HowTo = { paths: [layersPath, neuronsPath], places };
