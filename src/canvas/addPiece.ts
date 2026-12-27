import { addEdge, addNode, packLanes, type Diagram, type DiagramNode } from '@/core/model';
import { createNode, growToFit, homeFor, isMagnetic, placeFor, stepOfNode, type ArtifactPlace, type DiagramModule, type NodeKind } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useCanvasInteractionStore } from './canvasInteractionStore';
import { newEdge } from './looseEndActions';

/** Agregar una pieza en su lugar según «Cómo se hace»: dentro de lo que la contiene y unida a la que va antes. */

/**
 * Junto a qué figura se agrega la pieza. Primero, de la que sale: la elegida o donde quedó abierto el
 * camino (algo que todavía no lleva a nada) y, entre varias, la más cercana en el orden y la última que
 * se agregó. Si no está ninguna de las que van antes: su contenedor, la que iría después de ella o, al
 * menos, lo último que se dibujó, para no quedar encima. Vacío, undefined.
 */
export function pieceSource(module: DiagramModule, diagram: Diagram, artifactType: string, selectedId?: string): DiagramNode | undefined {
  const { before: typesBefore = [], after: typesAfter = [], home } = module.howTo?.places[artifactType] ?? {};
  const before = diagram.nodes.filter((node) => typesBefore.includes(node.artifactType)).reverse();
  const isOpen = (node: DiagramNode) => !module.nodeKinds[node.artifactType]?.isContainer && !diagram.edges.some((edge) => edge.sourceId === node.id);
  const rank = (node: DiagramNode) => (isOpen(node) ? typesBefore.length : 0) + typesBefore.indexOf(node.artifactType);
  const best = [...before].sort((a, b) => rank(b) - rank(a))[0];
  if (best) return before.find((node) => node.id === selectedId) ?? best;

  const after = diagram.nodes.filter((node) => typesAfter.includes(node.artifactType));
  return (
    diagram.nodes.find((node) => node.artifactType === home?.type) ??
    after.find((node) => node.id === selectedId) ??
    after.find((node) => !diagram.edges.some((edge) => edge.targetId === node.id)) ??
    diagram.nodes.filter((node) => isInSteps(module, node)).at(-1)
  );
}

const isInSteps = (module: DiagramModule, node: DiagramNode) => module.howTo?.paths.some((path) => stepOfNode(path, node) !== null) ?? false;

/** El diagrama con la pieza nueva junto a `source`, y el id de esa pieza. */
export function withPiece(module: DiagramModule, diagram: Diagram, artifactType: string, source: DiagramNode): { diagram: Diagram; id: string } {
  const kind = module.nodeKinds[artifactType]!;
  const places = module.howTo?.places ?? {};
  const place = places[artifactType];
  const parent = homeFor(diagram, source, place, module.nodeKinds[source.artifactType]?.isContainer ?? false);
  const spot = spotOf(module, kind, place);
  const isNext = place?.before.includes(source.artifactType) || places[source.artifactType]?.after.includes(artifactType) || false;
  const isAhead = !isNext && (place?.after.includes(source.artifactType) ?? false);
  const { position, size } = placeFor(diagram, {
    source,
    parent,
    size: kind.defaultSize,
    spot,
    isAhead,
    isPeer: (node) => places[node.artifactType]?.spot === spot,
    isTight: isMagnetic(kind),
  });
  const node: DiagramNode = {
    ...createNode({ artifactType, kind, position, parentId: parent?.id ?? null }),
    size,
    ...place?.initial?.(diagram.nodes.filter((other) => other.artifactType === artifactType)),
  };
  const placed = packAround(module, growToFit(addNode(diagram, node), node.id), node.id);
  const isInLimit = module.nodeKinds[source.artifactType]?.isContainer && places[source.artifactType]?.unlinked;
  const isLinked = (isNext || isAhead) && parent?.id !== source.id && !place?.unlinked && !isInLimit;
  return { diagram: isLinked ? linked(module, placed, source, node, isAhead) : placed, id: node.id };
}

const spotOf = (module: DiagramModule, kind: NodeKind, place: ArtifactPlace | undefined) => place?.spot ?? (kind.centerInContainer ? 'centered' : (module.howTo?.spot ?? 'beside'));

/** Si queda dentro de un marco de carriles, estos vuelven a tener el mismo alto. */
function packAround(module: DiagramModule, diagram: Diagram, nodeId: string): Diagram {
  const parent = diagram.nodes.find((node) => node.id === diagram.nodes.find((child) => child.id === nodeId)?.parentId);
  if (!parent) return diagram;
  const laneFrame = module.nodeKinds[parent.artifactType]?.laneFrame;
  const packed = laneFrame ? packLanes(diagram, parent.id, laneFrame.headerHeight, (node) => module.nodeKinds[node.artifactType]?.isContainer ?? false) : diagram;
  return packAround(module, packed, parent.id);
}

/** Une las dos en el sentido que admita el diagrama (p. ej. un «deploy» va del archivo al servicio). */
function linked(module: DiagramModule, diagram: Diagram, source: DiagramNode, added: DiagramNode, isAhead: boolean): Diagram {
  const places = module.howTo?.places ?? {};
  // Quien recibe una flecha propia (una herencia) la recibe aunque sea lo que ya estaba.
  const pointed = [added, source].find((node) => places[node.artifactType]?.linkAs);
  const ways = pointed === source || (isAhead && pointed !== added) ? [[added, source]] : [[source, added], [added, source]];
  for (const [from, to] of ways as [DiagramNode, DiagramNode][]) {
    const result = module.resolveConnection(diagram, from.id, to.id);
    if (result.allowed) return addEdge(diagram, newEdge(module, diagram, (pointed && places[pointed.artifactType]?.linkAs) ?? result.edgeType, from.id, to.id));
    // Ese es su sentido y solo falta sitio (p. ej. ya tiene su única salida): al revés diría otra cosa.
    if (module.resolveConnection({ ...diagram, edges: [] }, from.id, to.id).allowed) return diagram;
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
  useCanvasInteractionStore.setState({ addedId: added.id });
}
