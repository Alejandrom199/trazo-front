import type { ConnectionResult, Diagram, DiagramEdge, DiagramNode } from '@/core/model';
import type { BorrowedToolGroup, DiagramModule } from '@/core/registry';
import { FreeArtifact as F } from './artifactTypes';

/** Un módulo de origen junto con las herramientas que el diagrama libre toma de él. */
export interface ToolSource {
  module: DiagramModule;
  group: BorrowedToolGroup;
}

/**
 * Todo se conecta con todo. Entre dos piezas del mismo diagrama se usa la conexión
 * que ese diagrama pondría (dos líneas de vida: un mensaje); si allí no se permite,
 * o las piezas son de distinto origen, una flecha.
 */
export function resolveFreeConnection(sources: readonly ToolSource[], diagram: Diagram, sourceId: string, targetId: string): ConnectionResult {
  const source = diagram.nodes.find((node) => node.id === sourceId);
  const target = diagram.nodes.find((node) => node.id === targetId);
  if (!source || !target) return { allowed: false, reason: 'Uno de los extremos ya no existe.' };

  const native = nativeEdgeType(sources, diagram, source, target);
  if (native) return { allowed: true, edgeType: native };
  if (sourceId === targetId) return { allowed: false, reason: 'Este elemento no se puede conectar consigo mismo.' };
  const touchesNote = source.artifactType === F.note || target.artifactType === F.note;
  return { allowed: true, edgeType: touchesNote ? F.dashedLine : F.arrow };
}

/** Texto y propiedades con los que nace una conexión: los de su diagrama de origen, si viene de otro. */
export function initialFreeEdge(
  sources: readonly ToolSource[], diagram: Diagram, edgeType: string, sourceId: string, targetId: string,
): Pick<DiagramEdge, 'label' | 'props'> {
  const origin = sourceOf(sources, edgeType);
  const originalType = origin && originalTypeIn(origin.group, edgeType);
  if (!origin || !originalType) return { label: '', props: {} };
  return origin.module.initialEdge?.(asOriginalDiagram(origin, diagram), originalType, sourceId, targetId) ?? { label: '', props: {} };
}

function nativeEdgeType(sources: readonly ToolSource[], diagram: Diagram, source: DiagramNode, target: DiagramNode): string | null {
  const origin = sourceOf(sources, source.artifactType);
  if (!origin || origin !== sourceOf(sources, target.artifactType)) return null;
  const result = origin.module.resolveConnection(asOriginalDiagram(origin, diagram), source.id, target.id);
  if (!result.allowed) return null;
  return origin.group.tools.find((tool) => tool.originalType === result.edgeType)?.type ?? null;
}

const originalTypeIn = (group: BorrowedToolGroup, type: string) => group.tools.find((tool) => tool.type === type)?.originalType;

const sourceOf = (sources: readonly ToolSource[], type: string) => sources.find(({ group }) => originalTypeIn(group, type) !== undefined);

/** El diagrama como lo vería el módulo de origen: lo suyo con sus claves; el resto, que no conoce, queda igual. */
function asOriginalDiagram({ group }: ToolSource, diagram: Diagram): Diagram {
  const originals = new Map(group.tools.map((tool) => [tool.type, tool.originalType]));
  const rename = <T extends { artifactType: string }>(element: T): T => ({ ...element, artifactType: originals.get(element.artifactType) ?? element.artifactType });
  return { ...diagram, diagramType: group.diagramType, nodes: diagram.nodes.map(rename), edges: diagram.edges.map(rename) };
}
