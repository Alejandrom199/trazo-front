import type { LearningWorkshop } from '@/core/registry';
import { NeuralArtifact as N } from './artifactTypes';
import { createNeuralTemplateBuilder } from './templates/templateBuilder';

/*
 * Reto: clasificar flores en cinco especies.
 *   - La convolución va después de aplanar: ya no recibe una imagen.
 *   - Las dos capas densas van seguidas y sin activación entre ellas.
 *   - La última no entrega probabilidades, y la entropía cruzada las necesita.
 */
const b = createNeuralTemplateBuilder();
const photo = b.layer(N.input, 'Foto de la flor', [0, 0], { shape: '32 × 32 × 3' });
const flatten = b.layer(N.flatten, 'Aplanar', [1, 0]);
const conv = b.layer(N.conv, 'Buscar patrones', [2, 0]);
const dense = b.layer(N.dense, 'Combinar', [0, 1], { units: 64, activation: 'none' });
const species = b.layer(N.dense, 'Una por especie', [1, 1], { units: 5, activation: 'none' });
const output = b.layer(N.output, 'Especie', [2, 1]);
const loss = b.layer(N.loss, 'Pérdida', [2, 2]);
b.chain(photo, flatten, conv);
b.connect(conv, dense, ['bottom', 'top']);
b.chain(dense, species, output);
b.connect(output, loss, ['bottom', 'top']);

const brokenFlowers = b.build({
  id: 'neural.challenge.flowers',
  name: 'Reto: clasificar flores',
  description: 'Red intencionalmente defectuosa para practicar formas, activaciones y pérdida.',
  difficulty: 'intermedio',
  learningGoals: [N.conv, N.flatten, N.dense, N.loss],
});

export const neuralWorkshop: LearningWorkshop = {
  levels: [
    { name: 'básico', description: 'Reconoce qué entra y qué responde la red, y cuántas neuronas necesita la última capa.' },
    { name: 'intermedio', description: 'Ordena las capas para que las formas encajen y elige la activación y la pérdida que corresponden.' },
    { name: 'avanzado', description: 'Une ramas con sumas y concatenaciones, y explica por qué el atajo ayuda a aprender.' },
  ],
  correctionChallenges: [
    {
      id: 'flowers-network',
      title: 'Una red que no arranca',
      context: 'La red recibe la foto de una flor y dice a cuál de cinco especies pertenece. Tal como está, ni siquiera se puede ejecutar.',
      diagram: brokenFlowers,
      expectedProblems: 3,
      question: {
        id: 'flowers-order',
        prompt: '¿Por qué «Buscar patrones» no puede trabajar?',
        options: [
          { id: 'order', label: 'Porque la foto ya se aplanó: va antes de «Aplanar»', explanation: 'Correcto. La convolución necesita saber qué está al lado de qué, y al aplanar eso se pierde.', correct: true },
          { id: 'filters', label: 'Porque tiene muy pocos filtros', explanation: 'La cantidad de filtros cambia cuántos patrones busca, no si puede trabajar.', correct: false },
          { id: 'channels', label: 'Porque la foto es en color', explanation: 'Los tres canales no son un problema: cada filtro los mira todos.', correct: false },
        ],
      },
    },
  ],
  briefExercises: [
    {
      id: 'spam-brief',
      title: 'Diseña un filtro de correo',
      brief: 'Una red lee los primeros 100 términos de un correo y dice si es basura o no. El vocabulario es de 5000 palabras.',
      questions: [
        {
          id: 'spam-first',
          prompt: '¿Qué capa va justo después de la entrada?',
          options: [
            { id: 'embedding', label: 'Una incrustación de 5000 palabras', explanation: 'Correcto: cambia cada palabra por números que representan su significado.', correct: true },
            { id: 'conv', label: 'Una convolución de 3 × 3', explanation: 'Una convolución así espera una imagen, y aquí llega una lista de palabras.', correct: false },
            { id: 'flatten', label: 'Aplanar', explanation: 'La lista ya es plana: no hay nada que aplanar.', correct: false },
          ],
        },
        {
          id: 'spam-last',
          prompt: '¿Cómo termina la red?',
          options: [
            { id: 'sigmoid', label: 'Una neurona con Sigmoide y entropía cruzada binaria', explanation: 'Correcto: entrega un número entre 0 y 1, la probabilidad de que sea basura.', correct: true },
            { id: 'softmax', label: 'Una neurona con Softmax', explanation: 'Softmax reparte el total entre las opciones; con una sola, siempre responde 1.', correct: false },
            { id: 'squared', label: 'Una neurona sin activación y error cuadrático', explanation: 'Así se responde una cantidad, como un precio, no un sí o no.', correct: false },
          ],
        },
      ],
    },
  ],
  comparisons: [
    {
      id: 'dense-or-conv',
      title: 'Primera capa para una foto',
      context: 'La foto mide 128 × 128 × 3. Dos formas de empezar la red:',
      options: [
        { id: 'dense', label: 'Aplanar y 128 neuronas densas: más de 6 millones de parámetros', explanation: 'Cada neurona necesita un peso por cada valor de la foto, y debe aprender el mismo borde en cada posición.', correct: false },
        { id: 'conv', label: '32 filtros de 3 × 3: 896 parámetros', explanation: 'Correcto. El mismo filtro recorre toda la foto, así que aprende cada patrón una sola vez.', correct: true },
      ],
    },
  ],
};
