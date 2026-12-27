import type { HowTo } from '@/core/registry';

/** Cómo se dibuja en qué estado está cada parte a cada momento. El tiempo va hacia la derecha. */
export const timingHowTo: HowTo = {
  places: {
    timingLifeline: { where: 'Uno debajo de otro', before: ['timingLifeline'], after: ['stateInvariant', 'timingLifeline'], why: 'Una franja por cada parte que cambia con el tiempo. Va antes que los estados porque se dibujan dentro.', home: null, spot: 'column' },
    stateInvariant: { where: 'Dentro de su línea, de izquierda a derecha', before: ['timingLifeline', 'stateInvariant'], after: ['stateInvariant'], why: 'Lo que dura un estado: más ancho si dura más. Va a la derecha del que ocurre antes.', home: { type: 'timingLifeline' }, spot: 'row' },
  },
  paths: [
    {
      id: 'timeline',
      name: 'Lo que pasa en el tiempo',
      steps: [
        { title: 'Quién cambia', why: 'Una línea por cada parte, una debajo de otra: sensor, controlador, motor. Todas comparten el mismo reloj.', artifactTypes: ['timingLifeline'] },
        { title: 'En qué estado está', why: 'De izquierda a derecha, los estados por los que pasa cada una, con el ancho según lo que duran.', artifactTypes: ['stateInvariant'] },
        { title: 'Qué provoca cada cambio', why: 'Una flecha entre estados con lo que la dispara: «temperatura alta». Puede ir de una línea a otra.', artifactTypes: ['timeEvent'] },
        { title: 'Cuánto puede tardar', why: 'El límite, con número y unidad: ≤ 200 ms. Es la razón de usar este diagrama y no uno de estados.', artifactTypes: ['durationConstraint'], optional: true },
      ],
    },
  ],
};
