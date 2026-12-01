import { DEFAULT_EDGE_SHAPE, EDGE_OFFSET_KEY } from '@/core/model';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { SequenceArtifact as S } from '../artifactTypes';
import { resolveSequenceConnection } from '../connections';
import { fragmentDivider } from '../nodes/SequenceShapes';
import { sequenceNodeKinds } from '../nodeKinds';

export type { TemplateInfo } from '@/diagrams/shared/templateDraft';

/** Ancho de cada participante en las plantillas: su línea central queda en x + 60. */
const PARTICIPANT_WIDTH = 120;

/**
 * Ayuda a escribir plantillas de secuencia de forma legible. Las alturas (y) se
 * dan desde la fila de cabeceras (y = 0), que es donde están todos los
 * participantes; cada mensaje pasa por la misma regla de conexión que usa el
 * editor. Si una plantilla viola una regla, falla al cargar en lugar de enseñar
 * algo incorrecto.
 */
export function createSequenceTemplateBuilder() {
  const draft = createTemplateDraft('sequence', sequenceNodeKinds, 's');

  function add(artifactType: string, label: string, position: { x: number; y: number }, size: { width: number; height: number }, parentId: string | null = null, props: Record<string, unknown> = {}): string {
    return draft.node(artifactType, label, position, { size, parentId, props });
  }

  /** Centra un elemento de ancho `width` sobre la línea de vida. */
  const onLine = (width: number) => (PARTICIPANT_WIDTH - width) / 2;

  return {
    /** Participante (línea de vida o actor) con su esquina superior izquierda en (x, 0). */
    participant(artifactType: typeof S.lifeline | typeof S.actor, label: string, x: number, height: number, props: Record<string, unknown> = {}): string {
      return add(artifactType, label, { x, y: 0 }, { width: PARTICIPANT_WIDTH, height }, null, props);
    },

    /** Barra de activación sobre la línea de vida, de la altura `from` a la `to`. */
    activation(lifelineId: string, from: number, to: number): string {
      const width = sequenceNodeKinds[S.activation]!.defaultSize.width;
      return add(S.activation, '', { x: onLine(width), y: from }, { width, height: to - from }, lifelineId);
    },

    /** Destrucción (X) sobre la línea de vida, centrada en la altura `y`. */
    destruction(lifelineId: string, y: number): string {
      const size = sequenceNodeKinds[S.destruction]!.defaultSize;
      return add(S.destruction, '', { x: onLine(size.width), y: y - size.height / 2 }, { ...size }, lifelineId);
    },

    /** Mensaje del tipo dado a la altura `y`. */
    message(artifactType: string, sourceId: string, targetId: string, label: string, y: number, props: Record<string, unknown> = {}): void {
      draft.resolve(resolveSequenceConnection, sourceId, targetId);
      draft.edge({
        id: `${sourceId}-${targetId}-${y}`,
        artifactType,
        sourceId,
        targetId,
        guard: null,
        label,
        ...DEFAULT_EDGE_SHAPE,
        waypoints: [],
        props: { [EDGE_OFFSET_KEY]: y, ...props },
      });
    },

    /** Fragmento combinado; `divider` (alt, par) es la altura absoluta de la línea que separa sus regiones. */
    fragment(artifactType: string, guard: string, area: { x: number; y: number; width: number; height: number }, divider?: number, extraProps: Record<string, unknown> = {}): string {
      const props = { ...extraProps, ...(divider === undefined ? {} : { [fragmentDivider.key]: Math.round(((divider - area.y) / area.height) * 100) }) };
      return add(artifactType, guard, { x: area.x, y: area.y }, { width: area.width, height: area.height }, null, props);
    },

    /** Nota anclada a un elemento. */
    note(label: string, area: { x: number; y: number; width: number; height: number }, anchoredTo: string): void {
      const noteId = add(S.note, label, { x: area.x, y: area.y }, { width: area.width, height: area.height });
      const edgeType = draft.resolve(resolveSequenceConnection, noteId, anchoredTo);
      draft.edge({
        id: `${noteId}-${anchoredTo}`,
        artifactType: edgeType,
        sourceId: noteId,
        targetId: anchoredTo,
        guard: null,
        label: '',
        ...DEFAULT_EDGE_SHAPE,
        routing: 'straight',
        waypoints: [],
        props: {},
      });
    },

    build: draft.build,
  };
}
