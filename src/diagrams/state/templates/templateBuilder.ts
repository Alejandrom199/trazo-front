import { DEFAULT_EDGE_SHAPE, type Position, type Size } from '@/core/model';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { StateArtifact as S } from '../artifactTypes';
import { resolveStateConnection } from '../connections';
import { stateNodeKinds } from '../nodeKinds';

export type { TemplateInfo } from '@/diagrams/shared/templateDraft';

/**
 * Ayuda a escribir plantillas de máquinas de estados. Lo de primer nivel va en
 * coordenadas del lienzo; lo que va dentro de un estado compuesto, en coordenadas
 * relativas a él. Cada transición pasa por la misma regla que usa el editor.
 */
export function createStateTemplateBuilder() {
  const draft = createTemplateDraft('state', stateNodeKinds, 's');
  const add = (artifactType: string, label: string, position: Position, size?: Size, parentId: string | null = null) => draft.node(artifactType, label, position, { size, parentId });

  return {
    state: (label: string, position: Position, inside: string | null = null, size?: Size) => add(S.state, label, position, size, inside),
    composite: (label: string, position: Position, size: Size, inside: string | null = null) => add(S.compositeState, label, position, size, inside),
    initial: (position: Position, inside: string | null = null) => add(S.initial, '', position, undefined, inside),
    final: (position: Position, inside: string | null = null) => add(S.final, '', position, undefined, inside),
    choice: (position: Position, inside: string | null = null) => add(S.choice, '', position, undefined, inside),
    history: (position: Position, inside: string) => add(S.history, '', position, undefined, inside),
    note: (label: string, position: Position) => add(S.note, label, position),

    /** Une dos elementos; `label` es «evento [guarda] / efecto» y `waypoints` rodea lo que haga falta. */
    connect(sourceId: string, targetId: string, label = '', waypoints: Position[] = []): void {
      const edgeType = draft.resolve(resolveStateConnection, sourceId, targetId);
      draft.edge({ id: draft.nextId(), artifactType: edgeType, sourceId, targetId, guard: null, ...DEFAULT_EDGE_SHAPE, waypoints, label, props: {} });
    },

    build: draft.build,
  };
}
