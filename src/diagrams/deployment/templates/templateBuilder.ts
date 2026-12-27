import { DEFAULT_EDGE_SHAPE, removeElements, type Position, type Size } from '@/core/model';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { DeploymentArtifact as D } from '../artifactTypes';
import { initialDeploymentEdge, resolveDeploymentConnection } from '../connections';
import { deploymentNodeKinds } from '../nodeKinds';
import { subnetAccess } from '../properties';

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

    region: (label: string, position: Position, size: Size) => add(D.awsRegion, label, position, size),
    vpc: (label: string, position: Position, size: Size, inside: string) => add(D.awsVpc, label, position, size, inside),
    subnet: (label: string, access: 'public' | 'private', position: Position, size: Size, inside: string) =>
      draft.node(D.awsSubnet, label, position, { size, parentId: inside, props: { [subnetAccess.key]: access } }),
    /** Un servicio de AWS; `type` es su artefacto (p. ej. `D.awsS3`). */
    service: (type: string, label: string, position: Position, inside: string | null = null) => add(type, label, position, undefined, inside),

    /** Pasa una figura a otro contenedor: para contar en un cuadro que algo se muda. */
    moveInto(nodeId: string, parentId: string, position: Position): void {
      draft.update((diagram) => ({ ...diagram, nodes: diagram.nodes.map((node) => (node.id === nodeId ? { ...node, parentId, position } : node)) }));
    },
    /** Quita figuras y sus conexiones: lo que ya no está en el cuadro siguiente. */
    retire(...nodeIds: string[]): void {
      draft.update((diagram) => removeElements(diagram, { nodeIds, edgeIds: [] }));
    },
    frame: draft.frame,

    /** Une dos elementos con el conector que corresponde; `label` es el protocolo de un camino. */
    connect(sourceId: string, targetId: string, label?: string, waypoints: Position[] = []): void {
      const result = { edgeType: draft.resolve(resolveDeploymentConnection, sourceId, targetId) };
      const initial = initialDeploymentEdge(result.edgeType);
      draft.edge({
        id: nextId(),
        artifactType: result.edgeType,
        sourceId,
        targetId,
        guard: null,
        ...DEFAULT_EDGE_SHAPE,
        waypoints,
        ...initial,
        label: label ?? initial.label,
      });
    },

    build: draft.build,
  };
}
