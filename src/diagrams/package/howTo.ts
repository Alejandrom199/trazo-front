import type { ArtifactPlace, HowTo } from '@/core/registry';
import { PackageArtifact as P } from './artifactTypes';

/** Cómo se dibuja en qué partes se divide un sistema y cuál necesita a cuál. */

const places: Record<string, ArtifactPlace> = {
  [P.package]: { before: [P.package], after: [P.element, P.package], why: 'Una parte del sistema. A la izquierda la que usa y a la derecha la usada: así las flechas van en un solo sentido.', home: null },
  [P.element]: { where: 'Dentro de su paquete', before: [P.package], after: [], why: 'Solo lo que ayuda a entender para qué está el paquete, no todo lo que tiene.' },
};

export const packageHowTo: HowTo = {
  places,
  paths: [
    {
      id: 'parts',
      name: 'Las partes de un sistema',
      steps: [
        { title: 'Las partes', why: 'Un paquete por cada carpeta o módulo de verdad. Ponlos por capas: arriba o a la izquierda lo que ve el usuario, al final los datos.', artifactTypes: [P.package] },
        { title: 'Lo que hay dentro', why: 'Dos o tres clases que expliquen cada paquete. Si ya se entiende por el nombre, déjalo vacío.', artifactTypes: [P.element], optional: true },
        { title: 'Quién necesita a quién', why: 'La flecha sale del que usa y llega al usado. Si vuelven al punto de partida hay un ciclo: esas partes no se pueden separar.', artifactTypes: [P.dependency, P.packageImport, P.packageAccess] },
      ],
    },
  ],
};
