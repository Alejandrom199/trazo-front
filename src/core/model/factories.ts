import { createId } from '@/core/utils/id';
import { CURRENT_SCHEMA_VERSION, type Diagram, type DiagramType } from './diagram';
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
 * creados desde la misma plantilla nunca compartan identificadores.
 */
export function createDiagramFromTemplate(template: Template, now: Date = new Date()): Diagram {
  const newIdByOldId = new Map(template.diagram.nodes.map((node) => [node.id, createId()]));
  const newEdgeIdByOldId = new Map(template.diagram.edges.map((edge) => [edge.id, createId()]));
  const translator = (newIds: Map<string, string>, what: string) => (oldId: string): string => {
    const newId = newIds.get(oldId);
    if (!newId) throw new Error(`La plantilla "${template.id}" referencia ${what} inexistente: "${oldId}".`);
    return newId;
  };
  const translate = translator(newIdByOldId, 'un nodo');
  const translateEdge = translator(newEdgeIdByOldId, 'una conexión');

  return {
    ...createEmptyDiagram(
      { diagramType: template.diagramType, name: template.name, description: template.description },
      now,
    ),
    templateId: template.id,
    variables: template.diagram.variables.map((variable) => ({ ...variable, changes: remapChanges(variable.changes, translate, translateEdge) })),
    nodes: template.diagram.nodes.map((node) => ({
      ...node,
      id: translate(node.id),
      parentId: node.parentId ? translate(node.parentId) : null,
      position: { ...node.position },
      size: { ...node.size },
      props: { ...node.props },
    })),
    edges: template.diagram.edges.map((edge) => ({
      ...edge,
      id: translateEdge(edge.id),
      props: { ...edge.props },
      sourceId: translate(edge.sourceId),
      targetId: translate(edge.targetId),
    })),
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
    templateId: null,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}
