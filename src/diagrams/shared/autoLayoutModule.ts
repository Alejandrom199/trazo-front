import { autoLayout, type Diagram, type LayoutDirection } from '@/core/model';
import type { DiagramModule } from '@/core/registry';

/** Si este tipo de diagrama admite el orden automático (secuencia y tiempos tienen ejes fijos). */
export function canAutoLayout(module: DiagramModule): boolean {
  return module.autoLayout !== false;
}

/** Ordena el diagrama con las reglas de su módulo: contenedores, carriles y sentido de las capas. */
export function autoLayoutWithModule(diagram: Diagram, module: DiagramModule, direction?: LayoutDirection): Diagram {
  if (module.autoLayout === false) return diagram;
  return autoLayout(diagram, {
    direction: direction ?? module.autoLayout ?? 'TB',
    isContainer: (node) => module.nodeKinds[node.artifactType]?.isContainer ?? false,
    laneFrameHeader: (node) => module.nodeKinds[node.artifactType]?.laneFrame?.headerHeight ?? null,
  });
}
