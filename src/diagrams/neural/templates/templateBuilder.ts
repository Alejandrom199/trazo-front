import { DEFAULT_EDGE_SHAPE, withEdgeSides, type EdgeSide, type Position } from '@/core/model';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { NeuralArtifact as N } from '../artifactTypes';
import { resolveNeuralConnection } from '../connections';
import { LAYER_SIZE, neuralEdgeKinds, neuralNodeKinds } from '../nodeKinds';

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
    build: draft.build,
  };
}
