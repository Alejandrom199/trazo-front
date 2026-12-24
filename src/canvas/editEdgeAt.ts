import type { DiagramModule } from '@/core/registry';
import type { Position } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useContextMenuStore } from './contextMenuStore';
import { addWaypointAt } from './edgeActions';
import { canSplitEdge } from './splitEdge';

interface Pointer {
  clientX: number;
  clientY: number;
}

/**
 * Doble clic en la línea de una flecha. Donde se puede dividir (diagrama libre), abre un
 * menú pequeño: escribir su texto, una ecuación o dividirla ahí. En los demás diagramas
 * escribe su texto o, si su tipo no lo lleva, agrega un vértice.
 */
export function editEdgeAt(module: DiagramModule, edgeId: string, pointer: Pointer, exactPointer: (pointer: Pointer) => Position): void {
  const { diagram, startEditingEdge } = useDiagramStore.getState();
  const edge = diagram?.edges.find((candidate) => candidate.id === edgeId);
  if (!edge) return;
  const flow = exactPointer(pointer);
  if (canSplitEdge(module, edge)) {
    useContextMenuStore.getState().open({ target: { kind: 'edge', id: edgeId }, screen: { x: pointer.clientX, y: pointer.clientY }, flow, brief: true });
  } else if (module.edgeKinds[edge.artifactType]?.text) startEditingEdge(edgeId);
  else addWaypointAt(module, edgeId, flow);
}
