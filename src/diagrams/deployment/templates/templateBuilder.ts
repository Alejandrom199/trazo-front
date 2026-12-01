import { DEFAULT_EDGE_SHAPE, type Position, type Size } from '@/core/model';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { DeploymentArtifact as D } from '../artifactTypes';
import { initialDeploymentEdge, resolveDeploymentConnection } from '../connections';
import { deploymentNodeKinds } from '../nodeKinds';

export type { TemplateInfo } from '@/diagrams/shared/templateDraft';

/**
 * Ayuda a escribir plantillas de despliegue. Las máquinas van en coordenadas del
 * lienzo; lo que va dentro de algo (un entorno en una máquina, un artefacto en
 * un entorno) va en coordenadas relativas a su contenedor. Cada conexión pasa por
 * la misma regla que usa el editor.
 */
export function createDeploymentTemplateBuilder() {
  const draft = createTemplateDraft('deployment', deploymentNodeKinds, 'd');
  const nextId = draft.nextId;

  function add(artifactType: string, label: string, position: Position, size?: Size, parentId: string | null = null): string {
    return draft.node(artifactType, label, position, { size, parentId });
  }

  return {
    node: (label: string, position: Position, size: Size) => add(D.node, label, position, size),
    device: (label: string, position: Position, size: Size) => add(D.device, label, position, size),
    environment: (label: string, position: Position, size: Size, inside: string) => add(D.executionEnvironment, label, position, size, inside),
    artifact: (label: string, position: Position, inside: string | null = null) => add(D.artifact, label, position, undefined, inside),
    note: (label: string, position: Position) => add(D.note, label, position),

    /** Une dos elementos con el conector que corresponde; `label` es el protocolo de un camino. */
    connect(sourceId: string, targetId: string, label?: string): void {
      const result = { edgeType: draft.resolve(resolveDeploymentConnection, sourceId, targetId) };
      const initial = initialDeploymentEdge(result.edgeType);
      draft.edge({
        id: nextId(),
        artifactType: result.edgeType,
        sourceId,
        targetId,
        guard: null,
        ...DEFAULT_EDGE_SHAPE,
        waypoints: [],
        ...initial,
        label: label ?? initial.label,
      });
    },

    build: draft.build,
  };
}
