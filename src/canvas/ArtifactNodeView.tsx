import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import type { CSSProperties, MouseEvent } from 'react';
import { mergedAttachmentAt, type FigureOutline } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { NodeLabel } from '@/diagrams/shared/RichText';
import { VariableChip } from '@/ui/variables/VariableFields';
import type { ArtifactFlowNode } from './adapters';
import { EditableText } from './EditableText';
import { RichTextEditor } from './RichTextEditor';
import { connectionPoint } from './figureContour';
import { useActiveModule } from './useActiveModule';
import { useExactPointer } from './useExactPointer';

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left];

const UNIT_BOX = { x: 0, y: 0, width: 100, height: 100 };

/** Un punto de conexión va sobre el trazo de la figura, no en el borde vacío de su caja (p. ej. en un triángulo). */
function onFigure(side: Position, outline: FigureOutline | undefined): CSSProperties | undefined {
  if (!outline) return undefined;
  const { x, y } = connectionPoint(UNIT_BOX, side, outline);
  const distance = { [Position.Left]: x, [Position.Right]: 100 - x, [Position.Top]: y, [Position.Bottom]: 100 - y }[side];
  return { [side]: `${distance}%` };
}

/** Más baja que esto (un nodo final, una barra), el botón de sus variables la taparía: va encima. */
const THIN_FIGURE = 40;

/** Lado mínimo al redimensionar: permite barras finas (fork/join) sin colapsar nodos. */
const MAX_MIN_SIDE = 40;

/**
 * Envoltorio común de todos los nodos: pone los puntos de conexión, el control
 * de tamaño y la edición de la etiqueta, y delega el dibujo al componente del módulo.
 */
export function ArtifactNodeView({ id, data, selected }: NodeProps<ArtifactFlowNode>) {
  const module = useActiveModule();
  const exactPointer = useExactPointer();
  const isBeingEdited = useDiagramStore((state) => state.editingNodeId === id);
  const startEditing = useDiagramStore((state) => state.startEditing);
  const setNodeLabel = useDiagramStore((state) => state.setNodeLabel);
  const checkpoint = useDiagramStore((state) => state.checkpoint);

  const { node } = data;
  const kind = module?.nodeKinds[node.artifactType];
  if (!kind) return null;

  // Una ecuación se escribe en su propio editor: aquí se sigue viendo dibujada.
  const isEditing = isBeingEdited && kind.labelEditor === undefined;
  const Shape = kind.component;
  const minSide = Math.min(kind.defaultSize.width, kind.defaultSize.height, MAX_MIN_SIDE);

  /** Doble clic: edita el texto o ecuación enlazado que esté bajo el puntero o, si no hay, el de la figura. */
  function editText(event: MouseEvent) {
    const { diagram } = useDiagramStore.getState();
    const attachment = diagram && module ? mergedAttachmentAt(module, diagram, node, exactPointer(event)) : null;
    if (attachment) startEditing(attachment.id);
    else if (kind?.hasLabel) startEditing(id);
  }

  const label = !kind.hasLabel ? null : !isEditing ? (
    <NodeLabel node={node} kind={kind} />
  ) : kind.richText ? (
    <RichTextEditor node={node} kind={kind} />
  ) : (
    <EditableText
      initialValue={node.label}
      placeholder={kind.labelCaption}
      multiline
      className="w-full"
      onCommit={(value) => {
        setNodeLabel(id, value);
        startEditing(null);
      }}
      onCancel={() => startEditing(null)}
    />
  );

  return (
    <>
      {kind.resizable && !node.locked && (
        <NodeResizer
          isVisible={selected && !isEditing}
          keepAspectRatio={kind.keepAspectRatio}
          minWidth={minSide}
          minHeight={minSide}
          onResizeStart={checkpoint}
          lineClassName="!border-accent/40"
          handleClassName="!z-10 !size-2.5 !rounded-full !border-accent !bg-surface"
        />
      )}
      <div className="trazo-node-body size-full" onDoubleClick={editText}>
        <Shape node={node} selected={selected} editing={isEditing} label={label} joints={data.joints} detail={data.detail} />
      </div>
      {/* Sobre el borde y a un lado del centro, por donde salen y entran las flechas. */}
      {module.variables && <VariableChip elementId={id} className={`left-[calc(50%+0.75rem)] ${node.size.height < THIN_FIGURE ? 'bottom-full mb-1' : '-bottom-2.5'}`} />}
      {kind.connectable &&
        SIDES.map((side) => <Handle key={side} id={side} type="source" position={side} className="trazo-handle" style={onFigure(side, kind.outline)} />)}
    </>
  );
}
