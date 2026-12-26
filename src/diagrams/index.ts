import type { DiagramModule, DiagramRegistry } from '@/core/registry';
import { activityModule } from './activity';
import { componentModule } from './component';
import { deploymentModule } from './deployment';
import { packageModule } from './package';
import { sequenceModule } from './sequence';
import { stateModule } from './state';
import { useCaseModule } from './usecase';
import { classModule } from './class';
import { objectModule } from './object';
import { profileModule } from './profile';
import { compositeModule } from './composite';
import { communicationModule } from './communication';
import { interactionOverviewModule } from './interactionOverview';
import { timingModule } from './timing';
import { erModule } from './er';
import { neuralModule } from './neural';
import { createFreeModule } from './free';
import { withGeneralTools } from './free/generalTools';

/** Los tipos de diagrama con notación propia, en el orden en que se ofrecen. */
const NOTATIONS: readonly DiagramModule[] = [
  activityModule,
  sequenceModule,
  useCaseModule,
  classModule,
  componentModule,
  deploymentModule,
  stateModule,
  packageModule,
  objectModule,
  profileModule,
  compositeModule,
  communicationModule,
  interactionOverviewModule,
  timingModule,
  erModule,
  neuralModule,
];

/**
 * Único punto donde se enumeran los tipos de diagrama disponibles. Cada uno lleva además las
 * herramientas generales, y el libre ofrece las de todos: los dos parten de los originales.
 */
export function registerDiagramModules(registry: DiagramRegistry): void {
  for (const module of NOTATIONS) registry.register(withGeneralTools(module));
  registry.register(createFreeModule(NOTATIONS));
}
