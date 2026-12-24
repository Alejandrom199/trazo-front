import { keepingAlignment } from '@/canvas/attachmentActions';
import { updateNode, type DiagramNode, type Position, type Size } from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { renderLatex } from '@/core/utils/latex';
import { spacingOf } from '@/diagrams/shared/letterSpacing';

/** Aire alrededor de la ecuación dentro de su caja, y lo mínimo para poder agarrarla. */
const BOX_PADDING = { x: 8, y: 6 };
const MIN_BOX: Size = { width: 30, height: 30 };
const DEFAULT_FONT_SIZE = 22;

/** La caja que necesita la ecuación tal como está, sin mover su centro. Bloqueada o vacía, la que ya tiene. */
export function fittedBox(node: DiagramNode): { size: Size; position: Position } {
  const size = (node.label.trim() && !node.locked && measureEquation(node)) || node.size;
  return {
    size,
    position: {
      x: node.position.x + (node.size.width - size.width) / 2,
      y: node.position.y + (node.size.height - size.height) / 2,
    },
  };
}

/** Tras cambiar el tamaño o el espaciado de unas ecuaciones, ajusta sus cajas. Forma parte de ese cambio: no crea paso de deshacer. */
export function refitEquations(module: DiagramModule, nodeIds: readonly string[]): void {
  const refit = (node: DiagramNode) => nodeIds.includes(node.id) && module.nodeKinds[node.artifactType]?.labelEditor === 'equation';
  keepingAlignment(module, () =>
    useDiagramStore.getState().adjustLayout((diagram) =>
      diagram.nodes.filter(refit).reduce((current, node) => updateNode(current, node.id, fittedBox(node)), diagram),
    ),
  );
}

/** Lo que ocupa la ecuación dibujada; null si el navegador no la pudo medir. */
function measureEquation(node: DiagramNode): Size | null {
  const fontSize = typeof node.props.fontSize === 'number' ? node.props.fontSize : DEFAULT_FONT_SIZE;
  const spacing = spacingOf(node) * fontSize;
  const probe = document.createElement('span');
  probe.style.cssText = `position:absolute;visibility:hidden;display:inline-block;white-space:nowrap;font-size:${fontSize}px;letter-spacing:${spacing}px`;
  probe.innerHTML = renderLatex(node.label);
  document.body.append(probe);
  const { width, height } = probe.getBoundingClientRect();
  probe.remove();
  if (width === 0 || height === 0) return null;
  // Medidas pares: al centrar la caja no quedan medios píxeles.
  const even = (value: number) => Math.ceil(value / 2) * 2;
  return { width: Math.max(MIN_BOX.width, even(width - spacing + BOX_PADDING.x * 2)), height: Math.max(MIN_BOX.height, even(height + BOX_PADDING.y * 2)) };
}
