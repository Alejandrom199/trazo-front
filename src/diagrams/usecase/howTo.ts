import type { ArtifactPlace, HowTo } from '@/core/registry';
import { UseCaseArtifact as U } from './artifactTypes';

/** Cómo se dibuja qué ofrece un sistema y a quién. */

const places: Record<string, ArtifactPlace> = {
  [U.actor]: { where: 'Fuera del sistema', before: [U.actor], after: [U.systemBoundary, U.useCase, U.actor], why: 'Es quien lo usa, no una parte de él: por eso va primero y por fuera.', home: null, spot: 'column', unlinked: true },
  [U.systemBoundary]: { where: 'Junto a los actores, con ellos por fuera', before: [U.actor], after: [U.useCase], why: 'Separa lo que construyes de lo que ya existe. Se dibuja antes que los casos de uso porque van dentro.', home: null },
  [U.useCase]: { where: 'Dentro del límite del sistema', before: [U.useCase, U.systemBoundary, U.actor], after: [U.useCase], why: 'Algo que un actor consigue: «Prestar libro». Parte de un actor que lo necesita.', home: { type: U.systemBoundary } },
};

export const useCaseHowTo: HowTo = {
  places,
  paths: [
    {
      id: 'goals',
      name: 'Qué ofrece el sistema',
      steps: [
        { title: 'Quién lo usa', why: 'Haz la lista de personas y sistemas externos que lo necesitan. Usa el papel que cumplen («Bibliotecario»), no el nombre de alguien.', artifactTypes: [U.actor] },
        { title: 'Hasta dónde llega', why: 'El límite del sistema. Lo que queda dentro lo construyes tú; lo de fuera ya existe.', artifactTypes: [U.systemBoundary] },
        { title: 'Lo que consigue cada uno', why: 'Pregunta a cada actor para qué abre el sistema. Escribe metas («Renovar préstamo»), no botones ni pantallas.', artifactTypes: [U.useCase] },
        { title: 'Quién hace qué', why: 'Una línea de cada actor a lo que usa. Si un caso no tiene ningún actor cerca, quizá no hace falta.', artifactTypes: [U.association] },
        { title: 'Lo que se comparte', why: 'Al final, y solo si aclara: «include» para lo que siempre ocurre, «extend» para lo que ocurre a veces, y la herencia entre actores parecidos.', artifactTypes: [U.include, U.extend, U.generalization], optional: true },
      ],
    },
  ],
};
