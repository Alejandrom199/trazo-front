import type { HowTo } from '@/core/registry';

/** Cómo se dibuja el mapa que une varias interacciones. */
export const interactionOverviewHowTo: HowTo = {
  spot: 'below',
  places: {
    interactionOverviewFrame: { where: 'Por fuera de todo', before: [], after: ['interactionStart'], why: 'Le pone nombre al recorrido y contiene lo demás.', home: null },
    interactionStart: { where: 'Dentro del marco', before: ['interactionOverviewFrame'], after: ['interactionUse', 'interactionDecision'], why: 'El único punto de entrada: a él no llega nada.' },
    interactionUse: { before: ['interactionDecision', 'interactionStart', 'interactionUse'], after: ['interactionUse', 'interactionDecision', 'interactionEnd'], why: 'Apunta a una secuencia que ya está dibujada aparte. Va donde ocurre esa conversación.' },
    interactionDecision: { before: ['interactionStart', 'interactionUse'], after: ['interactionUse', 'interactionEnd'], why: 'Va después de la interacción que da la respuesta, y abre un camino por cada caso.' },
    interactionEnd: { before: ['interactionDecision', 'interactionUse'], after: [], why: 'Todo camino llega aquí: nada sale de él.' },
  },
  paths: [
    {
      id: 'map',
      name: 'El mapa de las interacciones',
      steps: [
        { title: 'El marco', why: 'El nombre del proceso completo: «Prestar un libro».', artifactTypes: ['interactionOverviewFrame'], optional: true },
        { title: 'Dónde empieza', why: 'Un solo inicio, para que se sepa por dónde leer.', artifactTypes: ['interactionStart'] },
        { title: 'Las conversaciones', why: 'Una caja por cada secuencia que ya tengas o vayas a dibujar aparte. Aquí va su nombre, no sus mensajes.', artifactTypes: ['interactionUse'] },
        { title: 'Lo que puede cambiar el camino', why: 'Una decisión donde el resultado de una conversación lleva a otra distinta.', artifactTypes: ['interactionDecision'], optional: true },
        { title: 'Dónde termina', why: 'Un final para cada camino que se acaba.', artifactTypes: ['interactionEnd'] },
        { title: 'Las flechas', why: 'El orden entre conversaciones, con la condición escrita en cada salida de una decisión.', artifactTypes: ['interactionFlow'] },
      ],
    },
  ],
};
