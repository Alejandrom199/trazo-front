import type { HowTo } from '@/core/registry';

/** Cómo se dibuja una pieza abierta: por dónde se entra y qué tiene dentro. */
export const compositeHowTo: HowTo = {
  places: {
    structuredClassifier: { where: 'Por fuera de todo', before: [], after: ['port', 'part'], why: 'Es la pieza que vas a abrir: lo demás está dentro o en su borde.', home: null },
    port: { where: 'Sobre el borde del clasificador', before: ['structuredClassifier'], after: ['part'], why: 'Lo que llega de fuera entra por aquí, así que va antes que las partes.', home: { type: 'structuredClassifier' }, spot: 'border' },
    part: { where: 'Dentro del clasificador', before: ['structuredClassifier', 'port', 'part'], after: ['part'], why: 'Cada una hace un trabajo. La primera recibe lo que entra por el puerto y se apoya en las demás.', home: { type: 'structuredClassifier' } },
  },
  paths: [
    {
      id: 'inside',
      name: 'Una pieza por dentro',
      steps: [
        { title: 'La pieza que abres', why: 'Una sola clase o componente. Hazla grande: todo lo que sigue va dentro.', artifactTypes: ['structuredClassifier'] },
        { title: 'Por dónde se entra', why: 'Un puerto en el borde por cada forma de hablar con ella: Cobros, Consultas.', artifactTypes: ['port'], optional: true },
        { title: 'Quién trabaja dentro', why: 'Las partes, con su nombre y su tipo. Solo las que hacen falta para entender cómo cumple su trabajo.', artifactTypes: ['part'] },
        { title: 'Cómo colaboran', why: 'Une cada puerto con la parte que atiende y, después, las partes entre sí.', artifactTypes: ['delegationConnector', 'connector'] },
      ],
    },
  ],
};
