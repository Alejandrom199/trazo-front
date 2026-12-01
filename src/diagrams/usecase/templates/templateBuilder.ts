import { DEFAULT_EDGE_SHAPE, type Position, type Size } from '@/core/model';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { UseCaseArtifact as U } from '../artifactTypes';
import { resolveUseCaseConnection, initialUseCaseEdge } from '../connections';
import { useCaseNodeKinds } from '../nodeKinds';

/** Ayuda a escribir plantillas de casos de uso; cada relación pasa por la misma regla que usa el editor. */
export function createUseCaseTemplateBuilder() {
  const draft = createTemplateDraft('usecase', useCaseNodeKinds, 'u');
  const node = (artifactType: string, label: string, position: Position, size?: Size, parentId: string | null = null) => draft.node(artifactType, label, position, { size, parentId });

  return {
    boundary(label: string, position: Position, size: Size = { width: 620, height: 430 }) {
      return node(U.systemBoundary, label, position, size);
    },
    actor(label: string, position: Position, boundaryId: string | null = null) { return node(U.actor, label, position, undefined, boundaryId); },
    useCase(label: string, position: Position, boundaryId: string | null) { return node(U.useCase, label, position, undefined, boundaryId); },
    note(label: string, position: Position) { return node(U.note, label, position); },
    relation(sourceId: string, targetId: string, edgeType?: string) {
      const resolved = draft.resolve(resolveUseCaseConnection, sourceId, targetId);
      const finalType = edgeType ?? resolved;
      const initial = initialUseCaseEdge(finalType);
      draft.edge({ id: draft.nextId(), artifactType: finalType, sourceId, targetId, guard: null, label: initial.label, ...DEFAULT_EDGE_SHAPE, routing: 'straight', props: initial.props });
    },
    build: draft.build,
  };
}
