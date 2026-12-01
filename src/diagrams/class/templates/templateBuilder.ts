import { DEFAULT_EDGE_SHAPE, type Position, type Size } from '@/core/model';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { ClassArtifact as C } from '../artifactTypes';
import { initialClassEdge, resolveClassConnection } from '../connections';
import { classNodeKinds } from '../nodeKinds';

/** Ayuda a escribir plantillas de clases; cada relación pasa por la misma regla que usa el editor. */
export function createClassTemplateBuilder() {
  const draft = createTemplateDraft('class', classNodeKinds, 'c');
  const node = (artifactType: string, label: string, position: Position, size?: Size, parentId: string | null = null) => draft.node(artifactType, label, position, { size, parentId });
  return {
    classifier: (artifactType: string, label: string, position: Position, parentId: string | null = null) => node(artifactType, label, position, undefined, parentId),
    package: (label: string, position: Position, size: Size) => node(C.package, label, position, size),
    note: (label: string, position: Position) => node(C.note, label, position),
    relation(sourceId: string, targetId: string, artifactType: string = C.association, label?: string) {
      draft.resolve(resolveClassConnection, sourceId, targetId);
      const text = label ?? initialClassEdge(artifactType).label;
      draft.edge({ id: draft.nextId(), artifactType, sourceId, targetId, guard: null, label: text, ...DEFAULT_EDGE_SHAPE, routing: 'straight', props: {} });
    },
    build: draft.build,
  };
}
