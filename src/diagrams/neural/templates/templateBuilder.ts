import { DEFAULT_EDGE_SHAPE, LABEL_OFFSET_KEY, withEdgeSides, type EdgeSide, type Position, type Size } from '@/core/model';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { NeuralArtifact as N } from '../artifactTypes';
import { resolveNeuralConnection } from '../connections';
import { LAYER_SIZE, neuralEdgeKinds, neuralNodeKinds } from '../nodeKinds';
import { neuralStoryboard } from '../storyboard';

/** Distancia entre columnas y entre filas, de esquina a esquina. */
const COLUMN = LAYER_SIZE.width + 50;
const ROW = LAYER_SIZE.height + 64;

/** Casilla de la cuadrícula donde va una capa; admite medias casillas. */
type Cell = [column: number, row: number];

const at = ([column, row]: Cell): Position => ({ x: column * COLUMN, y: row * ROW });

/**
 * Ayuda a escribir plantillas de redes. Las capas van en una cuadrícula, de izquierda a
 * derecha, y cada conexión pasa por la misma regla que usa el editor.
 */
export function createNeuralTemplateBuilder() {
  const draft = createTemplateDraft('neural', neuralNodeKinds, 'nn');

  function connect(sourceId: string, targetId: string, sides?: [EdgeSide, EdgeSide]): void {
    const artifactType = draft.resolve(resolveNeuralConnection, sourceId, targetId);
    draft.edge({
      id: draft.nextId(), artifactType, sourceId, targetId, guard: null, label: '', ...DEFAULT_EDGE_SHAPE,
      routing: neuralEdgeKinds[artifactType]?.defaultRouting ?? DEFAULT_EDGE_SHAPE.routing,
      props: sides ? withEdgeSides({}, { source: sides[0], target: sides[1] }) : {},
    });
  }

  return {
    /** Agrega una capa con lo que cambia de su configuración por defecto. */
    layer: (type: string, label: string, cell: Cell, props: Record<string, unknown> = {}) => draft.node(type, label, at(cell), { props }),
    /** Une cada capa con la siguiente. */
    chain: (...ids: string[]) => ids.slice(1).forEach((id, index) => connect(ids[index]!, id)),
    /** Une dos capas eligiendo por qué lado sale y llega la flecha: el fin de una fila con la siguiente, o un atajo. */
    connect,
    note(text: string, cell: Cell, targetId: string, width = LAYER_SIZE.width) {
      connect(draft.node(N.note, text, at(cell), { size: { width, height: 60 } }), targetId);
    },

    neuron: (label: string, position: Position, props: Record<string, unknown> = {}, size?: Size) => draft.node(N.neuron, label, position, { props, size }),
    error: (label: string, position: Position, props: Record<string, unknown> = {}) => draft.node(N.neuronError, label, position, { props }),
    lesson: (label: string, position: Position, size?: Size) => draft.node(N.lesson, label, position, { size }),
    table: (label: string, position: Position, size?: Size) => draft.node(N.truthTable, label, position, { size }),
    /** Une dos neuronas con un peso, o la salida con el error y su respuesta correcta. `labelOffset` aparta el número si otra flecha pasa por el mismo punto. Devuelve su id. */
    weigh(sourceId: string, targetId: string, value = '1', labelOffset?: Position): string {
      const id = draft.nextId();
      const artifactType = draft.resolve(resolveNeuralConnection, sourceId, targetId);
      draft.edge({ id, artifactType, sourceId, targetId, guard: null, label: value, ...DEFAULT_EDGE_SHAPE, routing: 'straight', props: labelOffset ? { [LABEL_OFFSET_KEY]: labelOffset } : {} });
      return id;
    },
    /** Un cuadro por cada paso de la cuenta, los mismos que ofrece el panel de cuadros. */
    tellSteps(): void {
      const scenes = neuralStoryboard.scenes(draft.diagram);
      if (!Array.isArray(scenes)) throw new Error(`La red de la plantilla no se puede contar: ${scenes}`);
      for (const { name, note, content } of scenes) {
        draft.update((diagram) => ({ ...diagram, ...content }));
        draft.frame(name, note);
      }
    },
    update: draft.update,
    frame: draft.frame,
    build: draft.build,
  };
}
