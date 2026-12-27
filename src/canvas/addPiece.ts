import { addEdge, addNode, type Diagram, type DiagramNode } from '@/core/model';
import { createNode, freeSpot, growToFit, homeFor, type DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { newEdge } from './looseEndActions';

/** Agregar una pieza en su lugar según «Cómo se hace»: dentro de lo que la contiene y unida a la que va antes. */

/** De qué figura sale la pieza: de la elegida o de la más cercana en el orden; si no hay, del contenedor donde vive. */
export function pieceSource(module: DiagramModule, diagram: Diagram, artifactType: string, selectedId?: string): DiagramNode | undefined {
  const place = module.howTo?.places[artifactType];
  if (!place) return undefined;
  const before = diagram.nodes.filter((node) => place.before.includes(node.artifactType));
  const byCloseness = [...before].sort((a, b) => place.before.indexOf(b.artifactType) - place.before.indexOf(a.artifactType));
  return before.find((node) => node.id === selectedId) ?? byCloseness[0] ?? diagram.nodes.find((node) => node.artifactType === place.home?.type);
}

/** El diagrama con la pieza nueva junto a `source`, y el id de esa pieza. */
export function withPiece(module: DiagramModule, diagram: Diagram, artifactType: string, source: DiagramNode): { diagram: Diagram; id: string } {
  const kind = module.nodeKinds[artifactType]!;
  const places = module.howTo?.places ?? {};
  const place = places[artifactType];
  const parent = homeFor(diagram, source, place, module.nodeKinds[source.artifactType]?.isContainer ?? false);
  const node: DiagramNode = {
    ...createNode({ artifactType, kind, position: freeSpot(diagram, source, parent, kind.defaultSize), parentId: parent?.id ?? null }),
    ...place?.initial?.(diagram.nodes.filter((other) => other.artifactType === artifactType)),
  };
  const placed = growToFit(addNode(diagram, node), node.id);
  const isSeparate = parent?.id !== source.id && !place?.isBoundary && !places[source.artifactType]?.isBoundary;
  return { diagram: isSeparate ? linked(module, placed, source.id, node.id) : placed, id: node.id };
}

/** Une las dos en el sentido que admita el diagrama (p. ej. un «deploy» va del archivo al servicio). */
function linked(module: DiagramModule, diagram: Diagram, sourceId: string, targetId: string): Diagram {
  for (const [from, to] of [[sourceId, targetId], [targetId, sourceId]] as const) {
    const result = module.resolveConnection(diagram, from, to);
    if (result.allowed) return addEdge(diagram, newEdge(module, diagram, result.edgeType, from, to));
  }
  return diagram;
}

/** La agrega al diagrama abierto, en un solo paso de deshacer, y la deja seleccionada. */
export function addPieceFrom(module: DiagramModule, artifactType: string, source: DiagramNode): void {
  const { diagram, applyChange, setSelection } = useDiagramStore.getState();
  if (!diagram || !module.nodeKinds[artifactType]) return;
  const added = withPiece(module, diagram, artifactType, source);
  applyChange(() => added.diagram);
  setSelection({ nodeIds: [added.id], edgeIds: [] });
}
