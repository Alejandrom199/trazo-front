import { ViewportPortal } from '@xyflow/react';
import { absolutePosition, type Diagram, type NodeGroup } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useDrawnDiagram } from './canvasFrames';
import { boundingBox } from './revealViewport';

/** Aire entre las figuras del grupo y su recuadro, en píxeles del lienzo. */
const OUTLINE_GAP = 12;

/**
 * Recuadro con el nombre y el código de cada grupo del que hay algo elegido: se ve qué
 * figuras van juntas. Es de edición: no sale al exportar.
 */
export function GroupMarks() {
  const diagram = useDrawnDiagram();
  const selectedIds = useDiagramStore((state) => state.selection.nodeIds);
  const groups = diagram?.groups.filter((group) => group.nodeIds.some((id) => selectedIds.includes(id))) ?? [];
  if (!diagram || groups.length === 0) return null;

  return (
    <ViewportPortal>
      <div data-export-ignore>
        {groups.map((group) => (
          <GroupOutline key={group.id} diagram={diagram} group={group} />
        ))}
      </div>
    </ViewportPortal>
  );
}

function GroupOutline({ diagram, group }: { diagram: Diagram; group: NodeGroup }) {
  const box = boundingBox(diagram.nodes.filter((node) => group.nodeIds.includes(node.id)).map((node) => ({ ...absolutePosition(diagram, node), ...node.size })));
  if (!box) return null;
  return (
    <div
      data-group-mark={group.id}
      className="pointer-events-none absolute rounded-xl border border-dashed border-accent"
      style={{
        left: box.x - OUTLINE_GAP,
        top: box.y - OUTLINE_GAP,
        width: box.width + OUTLINE_GAP * 2,
        height: box.height + OUTLINE_GAP * 2,
        zIndex: 1000,
      }}
    >
      <span className="absolute bottom-full left-0 mb-1 flex items-baseline gap-1.5 whitespace-nowrap rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-medium text-white">
        {group.name}
        <span className="font-mono text-[10px] opacity-80">{group.id}</span>
      </span>
    </div>
  );
}
