import type { ArtifactPlace, HowTo } from '@/core/registry';
import { ClassArtifact as C } from './artifactTypes';

/** Cómo se dibujan las clases de un sistema: primero los conceptos, después lo que los une. */

const places: Record<string, ArtifactPlace> = {
  [C.package]: { where: 'Por fuera de las clases que agrupa', before: [], after: [C.class], why: 'Junta las clases de un mismo tema. Se dibuja antes que ellas porque van dentro.', home: null },
  [C.class]: { before: [C.package, C.enumeration, C.interface, C.abstractClass, C.class], after: [C.class, C.abstractClass, C.interface, C.enumeration], why: 'Cada concepto importante del tema. Empieza por el principal; las demás se unen a él.' },
  [C.abstractClass]: { before: [C.class], after: [C.class, C.interface], why: 'Sale al ver que varias clases repiten lo mismo: ellas apuntan a esta con una herencia.', linkAs: C.generalization },
  [C.interface]: { before: [C.abstractClass, C.class], after: [C.class], why: 'Lo que varias clases prometen hacer. Quien lo cumple apunta a ella con una realización.', linkAs: C.realization },
  [C.enumeration]: { before: [C.class], after: [C.class], why: 'La lista cerrada de valores de un atributo: va junto a la clase que lo tiene.' },
};

export const classHowTo: HowTo = {
  places,
  paths: [
    {
      id: 'model',
      name: 'Las clases de un sistema',
      steps: [
        { title: 'Los paquetes', why: 'Solo si son muchas clases: agrúpalas por tema antes de empezar.', artifactTypes: [C.package], optional: true },
        { title: 'Los conceptos', why: 'Subraya los sustantivos que se repiten al explicar el tema: Pedido, Cliente, Producto. Cada uno es una clase, con los datos que de verdad se usan.', artifactTypes: [C.class] },
        { title: 'Lo que tienen en común', why: 'Si varias repiten datos o comportamiento, súbelo a una clase abstracta o a una interfaz.', artifactTypes: [C.abstractClass, C.interface], optional: true },
        { title: 'Los valores fijos', why: 'Cuando un atributo solo admite unos pocos valores, como el estado de un pedido, van en una enumeración.', artifactTypes: [C.enumeration], optional: true },
        {
          title: 'Cómo se conocen',
          why: 'Une las que se usan entre sí y escribe cuántas hay a cada lado: un cliente, muchos pedidos. Composición, si una no existe sin la otra.',
          artifactTypes: [C.association, C.aggregation, C.composition],
        },
        { title: 'Qué heredan y qué cumplen', why: 'La punta va hacia lo más general: la hija apunta a la madre, y quien cumple, a la interfaz.', artifactTypes: [C.generalization, C.realization, C.dependency], optional: true },
      ],
    },
  ],
};
