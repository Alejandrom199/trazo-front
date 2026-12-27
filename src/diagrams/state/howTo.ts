import type { ArtifactPlace, HowTo } from '@/core/registry';
import { StateArtifact as S } from './artifactTypes';

/** Cómo se dibuja la vida de una sola cosa: en qué situaciones puede estar y qué la hace cambiar. */

const places: Record<string, ArtifactPlace> = {
  [S.state]: {
    before: [S.compositeState, S.history, S.choice, S.initial, S.state],
    after: [S.state, S.compositeState, S.choice, S.final],
    why: 'Una situación en la que se queda un rato: «Pagado», no «Pagar». Va después de la situación de la que viene.',
  },
  [S.compositeState]: { before: [S.initial, S.choice, S.state], after: [S.state, S.history, S.choice, S.final], why: 'Una situación que por dentro tiene otras. Se dibuja antes que ellas, porque van dentro.' },
  [S.initial]: { where: 'A la izquierda, o dentro de un estado compuesto', before: [], after: [S.state, S.compositeState], why: 'Señala con cuál estado empieza todo: a él no llega nada.' },
  [S.choice]: { before: [S.compositeState, S.state], after: [S.state, S.compositeState, S.final], why: 'El mismo evento lleva a sitios distintos según una condición: va entre el estado que sale y los posibles.' },
  [S.history]: { where: 'Dentro de un estado compuesto', before: [S.compositeState], after: [S.state], why: 'Al volver, recuerda en cuál de los estados de dentro se había quedado.' },
  [S.final]: { before: [S.compositeState, S.choice, S.state], after: [], why: 'Desde aquí ya no cambia más: nada sale de él.' },
};

export const stateHowTo: HowTo = {
  places,
  paths: [
    {
      id: 'life',
      name: 'La vida de algo',
      steps: [
        { title: 'Los estados', why: 'Elige una sola cosa (un pedido, una puerta) y anota las situaciones en las que puede estar. Si es algo que se hace y no algo en lo que se está, no es un estado.', artifactTypes: [S.state, S.compositeState] },
        { title: 'Dónde empieza', why: 'Un solo inicio, unido al primer estado: cómo nace esa cosa.', artifactTypes: [S.initial] },
        { title: 'Lo que depende de algo', why: 'Una elección, si el mismo evento puede llevar a dos sitios. El historial, si al volver debe seguir donde estaba.', artifactTypes: [S.choice, S.history], optional: true },
        { title: 'Dónde termina', why: 'El estado del que ya no se sale. Hay cosas que no terminan nunca, como un semáforo.', artifactTypes: [S.final], optional: true },
        { title: 'Lo que la hace cambiar', why: 'Una transición por cada cambio posible, con el evento que lo provoca: «pago recibido [completo]». Si dos estados no tienen flecha, ese cambio está prohibido.', artifactTypes: [S.transition] },
      ],
    },
  ],
};
