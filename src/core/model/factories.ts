import { createId } from '@/core/utils/id';
import { CURRENT_SCHEMA_VERSION, type Diagram, type DiagramType, type FrameContent } from './diagram';
import { contentOf, elementIdsOf } from './frames';
import type { Template } from './template';
import { remapChanges } from './variableChanges';

export interface NewDiagramInput {
  diagramType: DiagramType;
  name: string;
  description?: string;
}

/**
 * Crea un diagrama nuevo a partir de una plantilla. Todos los ids se regeneran
 * (y las referencias padre/origen/destino se traducen) para que dos diagramas
 * creados desde la misma plantilla nunca compartan identificadores. Una figura recibe
 * el mismo id nuevo en todos los cuadros.
 */
export function createDiagramFromTemplate(template: Template, now: Date = new Date()): Diagram {
  const { nodeIds, edgeIds } = elementIdsOf(template.diagram);
  const newIdByOldId = new Map([...nodeIds].map((id) => [id, createId()]));
  const newEdgeIdByOldId = new Map([...edgeIds].map((id) => [id, createId()]));
  const translator = (newIds: Map<string, string>, what: string) => (oldId: string): string => {
    const newId = newIds.get(oldId);
    if (!newId) throw new Error(`La plantilla "${template.id}" referencia ${what} inexistente: "${oldId}".`);
    return newId;
  };
  const translate = translator(newIdByOldId, 'un nodo');
  const translateEdge = translator(newEdgeIdByOldId, 'una conexión');
  const copyOf = (content: FrameContent): FrameContent => ({
    groups: [],
    variables: content.variables.map((variable) => ({ ...variable, changes: remapChanges(variable.changes, translate, translateEdge) })),
    nodes: content.nodes.map((node) => ({
      ...node,
      id: translate(node.id),
      parentId: node.parentId ? translate(node.parentId) : null,
      position: { ...node.position },
      size: { ...node.size },
      props: { ...node.props },
    })),
    edges: content.edges.map((edge) => ({
      ...edge,
      id: translateEdge(edge.id),
      props: { ...edge.props },
      sourceId: translate(edge.sourceId),
      targetId: translate(edge.targetId),
    })),
  });

  return {
    ...createEmptyDiagram(
      { diagramType: template.diagramType, name: template.name, description: template.description },
      now,
    ),
    templateId: template.id,
    ...copyOf(contentOf(template.diagram)),
    frames: template.diagram.frames.map((frame) => ({ ...frame, id: createId(), content: frame.content && copyOf(frame.content) })),
  };
}

/** Crea un diagrama vacío y válido. `now` es inyectable para pruebas deterministas. */
export function createEmptyDiagram(input: NewDiagramInput, now: Date = new Date()): Diagram {
  const timestamp = now.toISOString();
  return {
    id: createId(),
    name: input.name,
    diagramType: input.diagramType,
    description: input.description ?? '',
    nodes: [],
    edges: [],
    groups: [],
    variables: [],
    frames: [],
    templateId: null,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}
