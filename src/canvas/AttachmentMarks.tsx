import { ViewportPortal } from '@xyflow/react';
import { create } from 'zustand';
import { absolutePosition, type Diagram, type DiagramNode } from '@/core/model';
import { attachmentHost, attachmentsOf, mergedHost } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useDrawnDiagram } from './canvasFrames';
import { useActiveModule } from './useActiveModule';

/** Figura a la que se enlazará lo que se arrastra si se suelta ahora (null el resto del tiempo). */
export const useAttachTargetStore = create<{ targetId: string | null; setTargetId: (targetId: string | null) => void }>()((set) => ({
  targetId: null,
  setTargetId: (targetId) => set((state) => (state.targetId === targetId ? state : { targetId })),
}));

/** Aire entre un elemento y el recuadro que lo marca, en píxeles del lienzo. */
const OUTLINE_GAP = 5;

/**
 * Hace visible el enlace entre un texto o ecuación y su figura: al seleccionar uno
 * se marca el otro con un recuadro discontinuo (salvo lo que está encima de la figura
 * elegida, que ya se ve como parte de ella), y al arrastrar un texto se marca la
 * figura que lo recibiría. Es de edición: no sale al exportar.
 */
export function AttachmentMarks() {
  const module = useActiveModule();
  const diagram = useDrawnDiagram();
  const selectedIds = useDiagramStore((state) => state.selection.nodeIds);
  const targetId = useAttachTargetStore((state) => state.targetId);
  if (!module || !diagram) return null;

  const selected = diagram.nodes.filter((node) => selectedIds.includes(node.id));
  const partners = selected.flatMap((node) => [
    ...[attachmentHost(module, diagram, node) ?? []].flat(),
    ...attachmentsOf(module, diagram, node).filter((attachment) => !mergedHost(module, diagram, attachment)),
  ]);
  const marked = new Map(partners.map((node) => [node.id, node]));
  const target = diagram.nodes.find((node) => node.id === targetId);
  if (target) marked.set(target.id, target);
  if (marked.size === 0) return null;

  return (
    <ViewportPortal>
      <div data-export-ignore>
        {[...marked.values()].map((node) => (
          <Outline key={node.id} diagram={diagram} node={node} isTarget={node.id === targetId} />
        ))}
      </div>
    </ViewportPortal>
  );
}

function Outline({ diagram, node, isTarget }: { diagram: Diagram; node: DiagramNode; isTarget: boolean }) {
  const { x, y } = absolutePosition(diagram, node);
  return (
    <div
      data-attachment-mark={isTarget ? 'target' : 'linked'}
      // Aquí y no en la capa: index.css devuelve el ratón a los hijos directos del portal.
      className={`pointer-events-none absolute rounded-lg border-accent ${isTarget ? 'border-2' : 'border border-dashed'}`}
      style={{
        left: x - OUTLINE_GAP,
        top: y - OUTLINE_GAP,
        width: node.size.width + OUTLINE_GAP * 2,
        height: node.size.height + OUTLINE_GAP * 2,
        zIndex: 1000,
      }}
    />
  );
}
