import type { ArtifactPlace, HowTo } from '@/core/registry';
import { ComponentArtifact as C } from './artifactTypes';

/** Cómo se dibujan las piezas de un programa y lo que cada una ofrece a las demás. */

const places: Record<string, ArtifactPlace> = {
  [C.subsystem]: { where: 'Por fuera de los componentes que agrupa', before: [], after: [C.component], why: 'Reúne los componentes que se mantienen juntos. Va antes que ellos porque se dibujan dentro.', home: null },
  [C.component]: { before: [C.subsystem, C.component, C.providedInterface], after: [C.component, C.requiredInterface, C.providedInterface], why: 'Una pieza que se puede cambiar entera. Va detrás de la interfaz que ofrece, o junto al componente que la usa.' },
  [C.requiredInterface]: { before: [C.component], after: [C.providedInterface], why: 'Lo que un componente necesita para funcionar: sale de él y espera a quien se lo dé.' },
  [C.providedInterface]: { before: [C.component, C.requiredInterface], after: [C.component], why: 'Lo que un componente ofrece: queda entre él y quien lo necesita.' },
};

export const componentHowTo: HowTo = {
  places,
  paths: [
    {
      id: 'pieces',
      name: 'Las piezas de un programa',
      steps: [
        { title: 'Los subsistemas', why: 'Si son muchas piezas, sepáralas primero por zona: web, negocio, datos.', artifactTypes: [C.subsystem], optional: true },
        { title: 'Las piezas', why: 'Una por cada parte que podrías cambiar entera sin tocar las demás: Pagos, Catálogo. No una por cada clase.', artifactTypes: [C.component] },
        { title: 'Lo que piden y lo que ofrecen', why: 'Una interfaz por cada servicio: el enchufe en quien lo pide y la piruleta en quien lo da. Ponles el mismo nombre.', artifactTypes: [C.requiredInterface, C.providedInterface] },
        { title: 'Las uniones', why: 'Une cada interfaz con su componente y encaja el enchufe con la piruleta. Usa la dependencia cuando no hace falta detallar la interfaz.', artifactTypes: [C.requirement, C.provision, C.assembly, C.dependency] },
      ],
    },
  ],
};
