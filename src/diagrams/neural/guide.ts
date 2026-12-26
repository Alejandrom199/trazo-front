import type { DiagramGuide } from '@/core/registry';
import { NeuralArtifact as N } from './artifactTypes';
import { neuralWorkshop } from './workshop';

/** Guía del diagrama de red neuronal para la página Aprender. */
export const neuralGuide: DiagramGuide = {
  summary:
    'Este diagrama muestra una red neuronal profunda capa por capa: qué dato recibe, qué le hace cada capa, con qué forma sale y cuántos parámetros aprende. No es parte de UML.',
  purposes: [
    'Entender o explicar cómo funciona un modelo de deep learning.',
    'Diseñar una red y comprobar que sus capas encajan antes de programarla.',
    'Ver dónde están los parámetros y, por lo tanto, el costo de la red.',
  ],
  whenToUse: [
    'Antes de escribir el modelo en PyTorch, Keras u otra herramienta.',
    'Para documentar el modelo de un proyecto o de una tesis.',
    'Para estudiar arquitecturas conocidas: CNN, LSTM, ResNet, U-Net o Transformer.',
  ],
  whenNotToUse: [
    'Para el proceso completo de un proyecto de IA (reunir datos, limpiar, publicar): usa actividades.',
    'Para la aplicación que usa el modelo: usa componentes o secuencia.',
    'Para dibujar cada neurona con sus conexiones: usa el diagrama libre, que trae un ejemplo.',
  ],
  keyIdea: {
    title: 'Sigue la forma del dato',
    text: 'Cada capa recibe un dato con una forma y entrega otro. Si la forma que sale de una es la que espera la siguiente, la red funciona; si no, da error. Trazo la calcula en cada capa y avisa cuando no encaja.',
  },
  difficultyCriteria: [
    { name: 'básico', description: 'Capas densas, una tras otra.' },
    { name: 'intermedio', description: 'Imágenes con convoluciones, textos con memoria y redes que reconstruyen su entrada.' },
    { name: 'avanzado', description: 'Ramas que se separan y se vuelven a unir: ResNet, U-Net y Transformer.' },
  ],
  howToRead: [
    { title: 'Mira qué entra y qué sale', text: 'La entrada dice la forma del dato; la salida, qué responde la red.', artifactTypes: [N.input, N.output] },
    { title: 'Sigue el dato por las capas', text: 'Debajo del nombre está su configuración y, en negrita, la forma de lo que sale. Los colores separan las familias: morado lo denso, azul las imágenes y turquesa las secuencias.', artifactTypes: [N.dense, N.conv, N.pooling, N.embedding, N.recurrent, N.attention] },
    { title: 'Reconoce los ajustes', text: 'Las tarjetas naranjas no reconocen nada nuevo: ayudan a que la red aprenda mejor.', artifactTypes: [N.activation, N.normalization, N.dropout] },
    { title: 'Busca las ramas', text: 'Donde salen dos flechas de una capa empieza un atajo o una rama; las tarjetas verdes las vuelven a unir.', artifactTypes: [N.add, N.concat, N.dataFlow] },
    { title: 'Mira cómo aprende', text: 'La pérdida mide el error. Desde ahí vuelve por las mismas flechas, y el optimizador corrige los pesos: se ve en «Probar», «Recorrido».', artifactTypes: [N.loss] },
  ],
  workshop: neuralWorkshop,
};
