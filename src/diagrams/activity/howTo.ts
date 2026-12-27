import type { ArtifactPlace, HowTo } from '@/core/registry';
import { ActivityArtifact as A } from './artifactTypes';

/** Cómo se dibuja un proceso: de dónde sale, qué se hace, qué se pregunta y dónde termina. */

const EXECUTABLE = [A.action, A.callBehavior];
const SIGNALS = [A.sendSignal, A.acceptEvent];

const places: Record<string, ArtifactPlace> = {
  [A.activityFrame]: { where: 'Por fuera de todos los carriles', before: [], after: [A.partition], why: 'Le pone nombre al proceso y reúne sus carriles, así que se dibuja antes que ellos.', home: null },
  [A.partition]: { where: 'Uno junto a otro', before: [A.activityFrame, A.partition], after: [A.initialNode, ...EXECUTABLE, A.partition], why: 'Cada uno es un responsable. Va antes que las acciones porque decide dónde se dibuja cada una.', home: { type: A.activityFrame }, spot: 'row' },
  [A.initialNode]: { where: 'Arriba, en el carril de quien empieza', before: [A.partition], after: [...EXECUTABLE, A.acceptEvent, A.fork, A.decision], why: 'Marca el único punto de partida: a él no llega nada.' },

  [A.action]: {
    before: [A.partition, A.acceptEvent, A.sendSignal, A.objectNode, A.join, A.fork, A.merge, A.decision, A.initialNode, A.callBehavior, A.action],
    after: [A.action, A.callBehavior, A.decision, A.merge, A.fork, A.join, A.objectNode, ...SIGNALS, A.activityFinal, A.flowFinal],
    why: 'Una cosa que alguien hace, con un verbo: «Revisar pedido». Va después de lo que tiene que haber pasado.',
  },
  [A.callBehavior]: {
    before: [A.partition, A.acceptEvent, A.sendSignal, A.objectNode, A.join, A.fork, A.merge, A.decision, A.initialNode, A.action],
    after: [A.action, A.decision, A.merge, A.fork, A.join, A.objectNode, ...SIGNALS, A.activityFinal, A.flowFinal],
    why: 'Ocupa el lugar de una acción, pero por dentro es otro proceso completo.',
  },

  [A.decision]: { before: [A.initialNode, A.acceptEvent, A.objectNode, A.merge, A.join, A.callBehavior, A.action], after: [...EXECUTABLE, A.merge, ...SIGNALS, A.activityFinal, A.flowFinal], why: 'Va justo después de la acción que da la respuesta. De ella sale una flecha por cada caso.' },
  [A.merge]: { before: [A.decision, A.callBehavior, A.action], after: [...EXECUTABLE, A.decision, A.sendSignal, A.activityFinal], why: 'Vuelve a juntar los caminos que separó una decisión: basta con que llegue uno.' },
  [A.fork]: { before: [A.initialNode, A.callBehavior, A.action], after: [...EXECUTABLE, ...SIGNALS], why: 'A partir de ella todo ocurre a la vez. Va antes de las acciones que no se esperan entre sí.' },
  [A.join]: { before: [A.sendSignal, A.acceptEvent, A.callBehavior, A.action], after: [...EXECUTABLE, A.decision, A.sendSignal, A.activityFinal], why: 'Espera a que terminen todos los caminos que abrió la bifurcación; solo entonces se sigue.' },

  [A.objectNode]: { before: [A.callBehavior, A.action], after: [...EXECUTABLE, A.decision], why: 'Es lo que una acción entrega y la siguiente usa: va entre las dos.' },
  [A.sendSignal]: { before: [A.decision, A.merge, A.fork, A.join, A.callBehavior, A.action], after: [A.acceptEvent, ...EXECUTABLE, A.join, A.activityFinal], why: 'Avisa a alguien de fuera y sigue. Va cuando ya hay algo que contar.' },
  [A.acceptEvent]: { before: [A.initialNode, A.decision, A.fork, A.callBehavior, A.action, A.sendSignal], after: [...EXECUTABLE, A.decision, A.join, A.flowFinal], why: 'El proceso se detiene aquí hasta que llegue lo que espera; después continúa.' },

  [A.activityFinal]: { before: [A.decision, A.sendSignal, A.join, A.merge, A.callBehavior, A.action], after: [], why: 'Termina todo el proceso, aunque queden otros caminos abiertos.' },
  [A.flowFinal]: { before: [A.decision, A.acceptEvent, A.callBehavior, A.action], after: [], why: 'Termina solo ese camino; los demás siguen.' },
};

export const activityHowTo: HowTo = {
  spot: 'below',
  places,
  paths: [
    {
      id: 'process',
      name: 'Un proceso',
      steps: [
        { title: 'Quién participa', why: 'Un carril por cada responsable: cliente, tienda, banco. Van primero porque todo lo demás se dibuja dentro. Si lo hace uno solo, sáltalo.', artifactTypes: [A.activityFrame, A.partition], optional: true },
        { title: 'Dónde empieza', why: 'Un solo punto de partida, arriba. Pregúntate qué hace que el proceso arranque.', artifactTypes: [A.initialNode] },
        { title: 'Lo que se hace', why: 'Escribe primero el camino en el que todo sale bien, de arriba abajo y con verbos. Los problemas vienen en el paso siguiente.', artifactTypes: EXECUTABLE },
        {
          title: 'Las preguntas',
          why: 'Donde el camino puede cambiar, una decisión con una condición en cada salida. Si depende de un dato, como el stock, créalo en «Variables» y úsalo en la condición.',
          artifactTypes: [A.decision, A.merge],
        },
        { title: 'Lo que ocurre a la vez', why: 'Si dos cosas no se esperan entre sí, ábrelas con una bifurcación y ciérralas con una unión.', artifactTypes: [A.fork, A.join], optional: true },
        { title: 'Lo que se entrega y se avisa', why: 'Los documentos que pasan de una acción a otra y los avisos que salen o se esperan.', artifactTypes: [A.objectNode, ...SIGNALS], optional: true },
        { title: 'Dónde termina', why: 'Todo camino debe llegar a un final. Si alguno se queda suelto, falta contar qué pasa ahí.', artifactTypes: [A.activityFinal, A.flowFinal] },
        { title: 'Las flechas', why: 'Une en el orden en que ocurre y escribe la condición en cada salida de una decisión. Con el recorrido compruebas que se lee bien.', artifactTypes: [A.controlFlow, A.objectFlow] },
      ],
    },
  ],
};
