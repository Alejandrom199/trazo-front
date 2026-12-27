import type { Template } from '@/core/model';
import { NeuralArtifact as N } from '../artifactTypes';
import { createNeuralTemplateBuilder } from './templateBuilder';
import { xorTemplate } from './xorTemplate';

/**
 * Ejemplos de redes, de menos a más: capas densas; imágenes, textos y reconstrucción; y
 * arquitecturas con ramas. Todas llevan pérdida, para poder recorrer su entrenamiento. Antes de
 * ellas va una red neurona por neurona: el XOR, animado con cuadros.
 */

const digits = (() => {
  const b = createNeuralTemplateBuilder();
  const input = b.layer(N.input, 'Dígito escrito a mano', [0, 0], { shape: '784' });
  const first = b.layer(N.dense, 'Densa 1', [1, 0], { units: 128 });
  const second = b.layer(N.dense, 'Densa 2', [2, 0], { units: 64 });
  const last = b.layer(N.dense, 'Una por dígito', [0, 1], { units: 10, activation: 'softmax' });
  const output = b.layer(N.output, 'Dígito del 0 al 9', [1, 1]);
  const loss = b.layer(N.loss, 'Pérdida', [2, 1]);
  b.chain(input, first, second);
  b.connect(second, last, ['bottom', 'top']);
  b.chain(last, output, loss);
  return b.build({
    id: 'neural.digits',
    name: 'Reconocer dígitos',
    description: 'La primera red que se suele hacer: 784 píxeles entran y salen 10 probabilidades, una por dígito.',
    difficulty: 'básico',
    learningGoals: [N.input, N.dense, N.output, N.loss],
  });
})();

const housePrice = (() => {
  const b = createNeuralTemplateBuilder();
  const input = b.layer(N.input, 'Datos de la casa', [0, 0], { shape: '8' });
  const first = b.layer(N.dense, 'Densa 1', [1, 0], { units: 32 });
  const second = b.layer(N.dense, 'Densa 2', [2, 0], { units: 16 });
  const last = b.layer(N.dense, 'Un solo número', [0, 1], { units: 1, activation: 'none' });
  const output = b.layer(N.output, 'Precio', [1, 1]);
  const loss = b.layer(N.loss, 'Pérdida', [2, 1], { function: 'squaredError' });
  b.note('Metros, habitaciones, barrio… una columna de la tabla por valor.', [0, -1.05], input, 210);
  b.chain(input, first, second);
  b.connect(second, last, ['bottom', 'top']);
  b.chain(last, output, loss);
  return b.build({
    id: 'neural.house-price',
    name: 'Precio de una casa',
    description: 'Responde un número, no una clase: la última capa no lleva activación y el error se mide al cuadrado.',
    difficulty: 'básico',
    learningGoals: [N.input, N.dense, N.output, N.loss],
  });
})();

const imageClassifier = (() => {
  const b = createNeuralTemplateBuilder();
  const input = b.layer(N.input, 'Imagen', [0, 0]);
  const conv1 = b.layer(N.conv, 'Conv 1', [1, 0]);
  const pool1 = b.layer(N.pooling, 'Agrupar 1', [2, 0]);
  const conv2 = b.layer(N.conv, 'Conv 2', [3, 0], { filters: 64 });
  const pool2 = b.layer(N.pooling, 'Agrupar 2', [4, 0]);
  const flatten = b.layer(N.flatten, 'Aplanar', [0, 1]);
  const dropout = b.layer(N.dropout, 'Dropout', [1, 1]);
  const dense = b.layer(N.dense, 'Una por clase', [2, 1], { units: 10, activation: 'softmax' });
  const output = b.layer(N.output, 'Clase', [3, 1]);
  const loss = b.layer(N.loss, 'Pérdida', [4, 1]);
  b.chain(input, conv1, pool1, conv2, pool2);
  b.connect(pool2, flatten, ['bottom', 'top']);
  b.chain(flatten, dropout, dense, output, loss);
  return b.build({
    id: 'neural.image-classifier',
    name: 'Clasificar imágenes (CNN)',
    description: 'Dos convoluciones buscan patrones, el agrupamiento achica la imagen y una capa densa decide la clase.',
    difficulty: 'intermedio',
    learningGoals: [N.conv, N.pooling, N.flatten, N.dropout, N.dense],
  });
})();

const reviewSentiment = (() => {
  const b = createNeuralTemplateBuilder();
  const input = b.layer(N.input, 'Reseña', [0, 0], { shape: '200' });
  const embedding = b.layer(N.embedding, 'Palabras', [1, 0]);
  const memory = b.layer(N.recurrent, 'Memoria', [2, 0]);
  const dropout = b.layer(N.dropout, 'Dropout', [3, 0], { rate: 30 });
  const dense = b.layer(N.dense, 'Sí o no', [1, 1], { units: 1, activation: 'sigmoid' });
  const output = b.layer(N.output, '¿Le gustó?', [2, 1]);
  const loss = b.layer(N.loss, 'Pérdida', [3, 1], { function: 'binaryCrossEntropy' });
  b.chain(input, embedding, memory, dropout);
  b.connect(dropout, dense, ['bottom', 'top']);
  b.chain(dense, output, loss);
  return b.build({
    id: 'neural.review-sentiment',
    name: 'Opinión de una reseña (LSTM)',
    description: 'Lee una reseña de 200 palabras en orden, recuerda lo importante y dice si es buena o mala.',
    difficulty: 'intermedio',
    learningGoals: [N.embedding, N.recurrent, N.dropout, N.loss],
  });
})();

const autoencoder = (() => {
  const b = createNeuralTemplateBuilder();
  const input = b.layer(N.input, 'Imagen', [0, 0], { shape: '784' });
  const encoder = b.layer(N.dense, 'Comprimir', [1, 0], { units: 128 });
  const code = b.layer(N.dense, 'Resumen', [2, 0], { units: 32 });
  const decoder = b.layer(N.dense, 'Reconstruir', [3, 0], { units: 128 });
  const pixels = b.layer(N.dense, 'Píxeles', [1, 1], { units: 784, activation: 'sigmoid' });
  const output = b.layer(N.output, 'Imagen reconstruida', [2, 1]);
  const loss = b.layer(N.loss, 'Diferencia', [3, 1], { function: 'squaredError' });
  b.note('Aquí toda la imagen cabe en 32 números.', [2, -0.95], code);
  b.chain(input, encoder, code, decoder);
  b.connect(decoder, pixels, ['bottom', 'top']);
  b.chain(pixels, output, loss);
  return b.build({
    id: 'neural.autoencoder',
    name: 'Comprimir y reconstruir (autoencoder)',
    description: 'La respuesta correcta es la misma imagen que entró: la red aprende a resumirla sin que nadie la etiquete.',
    difficulty: 'intermedio',
    learningGoals: [N.dense, N.output, N.loss],
  });
})();

const residual = (() => {
  const b = createNeuralTemplateBuilder();
  const same = { filters: 16, padding: 'same' };
  const input = b.layer(N.input, 'Foto en color', [0, 0], { shape: '32 × 32 × 3' });
  const first = b.layer(N.conv, 'Conv inicial', [1, 0], same);
  const conv1 = b.layer(N.conv, 'Conv 1', [2, 0], same);
  const conv2 = b.layer(N.conv, 'Conv 2', [3, 0], { ...same, activation: 'none' });
  const add = b.layer(N.add, 'Sumar el atajo', [4, 0]);
  const relu = b.layer(N.activation, 'ReLU', [0, 1.35]);
  const pool = b.layer(N.pooling, 'Promedio', [1, 1.35], { mode: 'global' });
  const dense = b.layer(N.dense, 'Una por clase', [2, 1.35], { units: 10, activation: 'softmax' });
  const output = b.layer(N.output, 'Clase', [3, 1.35]);
  const loss = b.layer(N.loss, 'Pérdida', [4, 1.35]);
  b.chain(input, first, conv1, conv2, add);
  b.connect(first, add, ['top', 'top']);
  b.connect(add, relu, ['bottom', 'top']);
  b.chain(relu, pool, dense, output, loss);
  return b.build({
    id: 'neural.residual',
    name: 'Bloque residual (ResNet)',
    description: 'Un atajo se salta dos convoluciones y se suma al final: así el error llega entero a las primeras capas.',
    difficulty: 'avanzado',
    learningGoals: [N.conv, N.add, N.activation, N.pooling],
  });
})();

const segmentation = (() => {
  const b = createNeuralTemplateBuilder();
  const same = { padding: 'same' };
  const input = b.layer(N.input, 'Radiografía', [0, 0], { shape: '128 × 128 × 1' });
  const detail = b.layer(N.conv, 'Detalle', [1, 0], { ...same, filters: 16 });
  const pool = b.layer(N.pooling, 'Achicar', [1, 1]);
  const context = b.layer(N.conv, 'Contexto', [2, 1], same);
  const upsample = b.layer(N.upsample, 'Agrandar', [3, 1]);
  const concat = b.layer(N.concat, 'Juntar', [3, 0]);
  const refine = b.layer(N.conv, 'Afinar', [4, 0], { ...same, filters: 16 });
  const mask = b.layer(N.conv, 'Píxel por píxel', [4, 1], { ...same, filters: 1, kernel: 1, activation: 'sigmoid' });
  const output = b.layer(N.output, 'Zona marcada', [4, 2]);
  const loss = b.layer(N.loss, 'Pérdida', [3, 2], { function: 'binaryCrossEntropy' });
  b.chain(input, detail);
  b.connect(detail, pool, ['bottom', 'top']);
  b.chain(pool, context, upsample);
  b.connect(detail, concat, ['right', 'left']);
  b.connect(upsample, concat, ['top', 'bottom']);
  b.chain(concat, refine);
  b.connect(refine, mask, ['bottom', 'top']);
  b.connect(mask, output, ['bottom', 'top']);
  b.connect(output, loss, ['left', 'right']);
  return b.build({
    id: 'neural.segmentation',
    name: 'Marcar una zona de la imagen (U-Net)',
    description: 'La red se achica para entender y vuelve a crecer para señalar cada píxel; el atajo recupera el detalle.',
    difficulty: 'avanzado',
    learningGoals: [N.pooling, N.upsample, N.concat, N.conv],
  });
})();

const transformer = (() => {
  const b = createNeuralTemplateBuilder();
  const input = b.layer(N.input, 'Texto', [0, 0], { shape: '128' });
  const embedding = b.layer(N.embedding, 'Palabras y posición', [1, 0], { positions: 'learned' });
  const attention = b.layer(N.attention, 'Atención', [2, 0]);
  const add1 = b.layer(N.add, 'Sumar 1', [3, 0]);
  const norm1 = b.layer(N.normalization, 'Normalizar 1', [4, 0], { kind: 'layer' });
  const wide = b.layer(N.dense, 'Densa ancha', [1, 1.6], { units: 128, activation: 'gelu' });
  const narrow = b.layer(N.dense, 'Densa angosta', [2, 1.6], { units: 64, activation: 'none' });
  const add2 = b.layer(N.add, 'Sumar 2', [3, 1.6]);
  const norm2 = b.layer(N.normalization, 'Normalizar 2', [4, 1.6], { kind: 'layer' });
  const pool = b.layer(N.pooling, 'Promedio', [1, 2.7], { mode: 'global' });
  const dense = b.layer(N.dense, 'Una por tema', [2, 2.7], { units: 4, activation: 'softmax' });
  const output = b.layer(N.output, 'Tema del texto', [3, 2.7]);
  const loss = b.layer(N.loss, 'Pérdida', [4, 2.7]);
  b.chain(input, embedding, attention, add1, norm1);
  b.connect(embedding, add1, ['top', 'top']);
  b.connect(norm1, wide, ['bottom', 'top']);
  b.chain(wide, narrow, add2, norm2);
  b.connect(norm1, add2, ['right', 'bottom']);
  b.connect(norm2, pool, ['bottom', 'top']);
  b.chain(pool, dense, output, loss);
  return b.build({
    id: 'neural.transformer',
    name: 'Tema de un texto (Transformer)',
    description: 'Un bloque como los de los modelos de lenguaje: atención y capas densas, cada una con su atajo y su normalización.',
    difficulty: 'avanzado',
    learningGoals: [N.embedding, N.attention, N.add, N.normalization],
  });
})();

export const neuralTemplates: Template[] = [xorTemplate, digits, housePrice, imageClassifier, reviewSentiment, autoencoder, residual, segmentation, transformer];
