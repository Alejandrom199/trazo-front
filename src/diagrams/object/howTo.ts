import type { HowTo } from '@/core/registry';

/** Cómo se dibuja la foto de un momento: objetos con nombre y sus datos. */
export const objectHowTo: HowTo = {
  places: {
    objectInstance: { before: ['objectInstance'], after: ['valueSpecification', 'objectInstance'], why: 'Un caso concreto: «ana: Cliente». Empieza por el protagonista y agrega a su lado los que conoce.' },
    valueSpecification: { where: 'Junto a su objeto', before: ['objectInstance'], after: [], why: 'Un dato de ese objeto en ese momento, así que primero tiene que estar el objeto.' },
  },
  paths: [
    {
      id: 'snapshot',
      name: 'La foto de un momento',
      steps: [
        { title: 'Los protagonistas', why: 'Elige un momento de verdad («Ana acaba de pagar») y dibuja solo los objetos que están en él, con nombre y clase.', artifactTypes: ['objectInstance'] },
        { title: 'Sus datos', why: 'Los valores que explican ese momento: estado = Pagado. No hace falta escribirlos todos.', artifactTypes: ['valueSpecification'], optional: true },
        { title: 'Quién conoce a quién', why: 'Une los que se relacionan. Cada enlace tiene que existir como asociación en el diagrama de clases.', artifactTypes: ['objectLink'] },
      ],
    },
  ],
};
