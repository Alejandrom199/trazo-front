import { DEFAULT_EDGE_SHAPE, type Position, type Size } from '@/core/model';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { ComponentArtifact as C } from '../artifactTypes';
import { initialComponentEdge, resolveComponentConnection } from '../connections';
import { componentNodeKinds } from '../nodeKinds';

export type { TemplateInfo } from '@/diagrams/shared/templateDraft';

/** Alto de un componente: su centro queda 45 px por debajo de su borde superior. */
const COMPONENT_HEIGHT = 90;
const INTERFACE_SIZE = 28;

/**
 * Ayuda a escribir plantillas de componentes. Las interfaces se ubican en la fila
 * de un componente (`row` = borde superior de esa fila) para que las líneas salgan
 * rectas; cada conexión pasa por la misma regla que usa el editor.
 */
export function createComponentTemplateBuilder() {
  const draft = createTemplateDraft('component', componentNodeKinds, 'k');
  const nextId = draft.nextId;

  function node(artifactType: string, label: string, position: Position, size?: Size, parentId: string | null = null): string {
    return draft.node(artifactType, label, position, { size, parentId });
  }

  const interfaceAt = (type: string, label: string, x: number, row: number) => node(type, label, { x, y: row + (COMPONENT_HEIGHT - INTERFACE_SIZE) / 2 });

  return {
    component: (label: string, position: Position, parentId: string | null = null) => node(C.component, label, position, undefined, parentId),
    subsystem: (label: string, position: Position, size: Size) => node(C.subsystem, label, position, size),
    provided: (label: string, x: number, row: number) => interfaceAt(C.providedInterface, label, x, row),
    required: (label: string, x: number, row: number) => interfaceAt(C.requiredInterface, label, x, row),
    note: (label: string, position: Position) => node(C.note, label, position),

    /** Une dos elementos con el conector que corresponde (se deduce como en el editor). */
    connect(sourceId: string, targetId: string): void {
      const result = { edgeType: draft.resolve(resolveComponentConnection, sourceId, targetId) };
      const initial = initialComponentEdge(result.edgeType);
      draft.edge({ id: nextId(), artifactType: result.edgeType, sourceId, targetId, guard: null, ...DEFAULT_EDGE_SHAPE, routing: 'straight', waypoints: [], ...initial });
    },

    build: draft.build,
  };
}
