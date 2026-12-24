import type { DiagramNode, Size } from '@/core/model';
import { alignedPosition, alignmentOf, attachmentsOf, createNode, keepAlignment, type AttachmentAlignment, type DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';

const store = () => useDiagramStore.getState();

/** Aire que se deja a los lados de un texto nuevo dentro de su figura. */
const SIDE_GAP = 8;
const MIN_WIDTH = 40;

/** Dónde nace lo que se agrega a una figura: el primer sitio que no esté ya ocupado. */
const FREE_SPOTS: readonly AttachmentAlignment[] = [
  { horizontal: 'center', vertical: 'middle' },
  { horizontal: 'center', vertical: 'bottom' },
  { horizontal: 'center', vertical: 'top' },
];

/** Agrega a la figura un texto o ecuación en blanco, ya enlazado, y lo abre para escribirlo. */
export function addAttachment(module: DiagramModule, host: DiagramNode, artifactType: string): void {
  const { diagram } = store();
  const kind = module.nodeKinds[artifactType];
  if (!diagram || !kind) return;
  const size: Size = {
    width: Math.max(MIN_WIDTH, Math.min(kind.defaultSize.width, host.size.width - SIDE_GAP * 2)),
    height: kind.defaultSize.height,
  };
  const taken = attachmentsOf(module, diagram, host).map((node) => alignmentOf(host, node));
  const isFree = (spot: AttachmentAlignment) => !taken.some(({ horizontal, vertical }) => horizontal === spot.horizontal && vertical === spot.vertical);
  const spot = FREE_SPOTS.find(isFree) ?? FREE_SPOTS[0]!;

  const node = createNode({ artifactType, kind, position: alignedPosition(host.size, size, spot), parentId: host.id });
  // Dentro de una figura, un texto se lee mejor centrado.
  const props = 'align' in node.props ? { ...node.props, align: 'center' } : node.props;
  store().addNode({ ...node, size, props });
  store().startEditing(node.id);
}

/** Alinea lo enlazado dentro de su figura. Un paso de deshacer. */
export function alignAttachment(host: DiagramNode, node: DiagramNode, alignment: AttachmentAlignment): void {
  store().updateNode(node.id, { position: alignedPosition(host.size, node.size, alignment) });
}

/** Hace un cambio de tamaño y devuelve a su sitio lo que estaba alineado, en el mismo paso de deshacer. */
export function keepingAlignment(module: DiagramModule, change: () => void): void {
  const before = store().diagram;
  change();
  if (before && store().diagram !== before) store().adjustLayout((after) => keepAlignment(module, before, after));
}
