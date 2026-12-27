import type { ArtifactPlace, HowTo } from '@/core/registry';
import { SequenceArtifact as S } from './artifactTypes';

/** Cómo se dibuja una conversación: quién habla, qué se dice y en qué orden. El tiempo baja. */

const PARTICIPANTS = [S.actor, S.lifeline];
const FRAGMENTS = [S.altFragment, S.optFragment, S.loopFragment, S.parFragment];

/** Un fragmento rodea mensajes: se dibuja encima de las líneas de vida que participan. */
const fragment = (why: string): ArtifactPlace => ({ where: 'Alrededor de los mensajes a los que afecta', before: PARTICIPANTS, after: [], why, home: null, spot: 'over', unlinked: true });

const places: Record<string, ArtifactPlace> = {
  [S.actor]: { where: 'A la izquierda, en la misma fila', before: [...PARTICIPANTS], after: [...PARTICIPANTS, S.activation, S.destruction, ...FRAGMENTS], why: 'Quien empieza la conversación. Va primero para que los mensajes se lean de izquierda a derecha.', home: null, spot: 'row', unlinked: true },
  [S.lifeline]: { where: 'En la misma fila, en el orden en que intervienen', before: [...PARTICIPANTS], after: [...PARTICIPANTS, S.activation, S.destruction, ...FRAGMENTS], why: 'Cada parte del sistema que responde. Si va junto a quien le habla, las flechas no se cruzan.', home: null, spot: 'row', unlinked: true },
  [S.activation]: { where: 'Sobre la línea de quien trabaja', before: PARTICIPANTS, after: [], why: 'Empieza donde llega el mensaje y acaba donde sale la respuesta.' },
  [S.destruction]: { where: 'Al final de su línea', before: PARTICIPANTS, after: [], why: 'Después de ella esa parte ya no existe: no puede recibir más mensajes.' },
  [S.altFragment]: fragment('Dos caminos posibles: rodea los mensajes de los dos y los separa con una línea.'),
  [S.optFragment]: fragment('Rodea lo que solo ocurre si se cumple su condición.'),
  [S.loopFragment]: fragment('Rodea lo que se repite y dice hasta cuándo.'),
  [S.parFragment]: fragment('Rodea lo que ocurre a la vez, con una parte para cada camino.'),
};

export const sequenceHowTo: HowTo = {
  places,
  paths: [
    {
      id: 'conversation',
      name: 'Una conversación',
      steps: [
        { title: 'Quién participa', why: 'Una columna por cada participante, en el orden en que intervienen: primero quien empieza y al final la base de datos o el servicio externo.', artifactTypes: PARTICIPANTS },
        {
          title: 'Los mensajes',
          why: 'De arriba abajo, en el orden en que ocurren. Escribe primero el caso en el que todo sale bien, con lo que se pide en cada flecha y su respuesta.',
          artifactTypes: [S.syncMessage, S.replyMessage, S.asyncMessage, S.createMessage],
        },
        { title: 'Quién está trabajando', why: 'Una barra sobre la línea de quien atiende, desde que recibe hasta que responde. Así se ve quién espera a quién.', artifactTypes: [S.activation, S.destruction], optional: true },
        { title: 'Lo que depende o se repite', why: 'Con los mensajes ya en su sitio, rodea los que solo ocurren a veces, se repiten o van a la vez.', artifactTypes: FRAGMENTS, optional: true },
      ],
    },
  ],
};
