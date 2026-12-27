import type { HowTo } from '@/core/registry';

const PARTICIPANTS = ['communicationActor', 'communicationParticipant'];

/** Cómo se dibuja quién habla con quién cuando importa más la red de contactos que el orden. */
export const communicationHowTo: HowTo = {
  places: {
    communicationActor: { where: 'A un lado', before: ['communicationParticipant'], after: ['communicationParticipant'], why: 'Quien empieza. De esta figura sale el mensaje número 1.' },
    communicationParticipant: { where: 'El que más habla, en el centro', before: PARTICIPANTS, after: PARTICIPANTS, why: 'Va junto a aquellos con los que habla. Con el más ocupado en el centro, las líneas no se cruzan.' },
  },
  paths: [
    {
      id: 'contacts',
      name: 'Quién habla con quién',
      steps: [
        { title: 'Quién participa', why: 'Quien empieza, a un lado; en el centro, quien reparte el trabajo; alrededor, los demás.', artifactTypes: PARTICIPANTS },
        { title: 'Quién conoce a quién', why: 'Una línea entre los que pueden hablarse, todavía sin decir qué. Si ya vas a poner un mensaje ahí, no hace falta.', artifactTypes: ['communicationLink'], optional: true },
        { title: 'Los mensajes con su número', why: 'El número da el orden, porque aquí la posición no lo dice: 1, 2, y 2.1 para lo que ocurre dentro del 2.', artifactTypes: ['numberedMessage'] },
      ],
    },
  ],
};
