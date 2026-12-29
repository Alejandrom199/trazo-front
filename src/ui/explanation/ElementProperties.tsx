import { faLink, faRightLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { absolutePosition, EDGE_OFFSET_KEY, hasEdgeLock, isEdgeFixed, LABEL_OFFSET_KEY, readEdgeOffset, readLabelOffset, type Diagram, type DiagramEdge, type DiagramNode, type EdgePatch, type NodePatch, type Size } from '@/core/model';
import { attachmentHost, displayName, type DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { keepingAlignment } from '@/canvas/attachmentActions';
import { canReverseEdge, hasDirection, reverseEdge } from '@/canvas/edgeActions';
import { joinAt, segmentJoints, segmentsAt } from '@/canvas/splitEdge';
import { DiagramLinkField } from '@/ui/projects/DiagramLinkField';
import { PlaceDisclosure } from '@/ui/howTo/ArtifactPlaceCard';
import { GroupMembership } from '@/ui/selection/GroupField';
import { UseCaseSheetField } from '@/ui/usecase/UseCaseSheetField';
import { GuardReadingNote, NodeVariablesField } from '@/ui/variables/VariableFields';
import { usesVariables } from '@/ui/variables/variablesAccess';
import { AttachmentField } from './AttachmentField';
import { ComputedFacts } from './ComputedFacts';
import { EdgeColorField, EdgeMotionField } from './ColorSwatches';
import { EdgeLabelField } from './EdgeLabelField';
import { FrameLanes } from './FrameLanes';
import { LabelField } from './LabelField';
import { FunctionPlotPanel, VectorFieldPanel } from './MathPlotPanel';
import { PropertyFields } from './PropertyFields';
import { Field, FieldGroup, NumberInput, ROUTING_OPTIONS, Segmented, TextInput } from './formFields';

/**
 * Propiedades editables del elemento clicado en el lienzo. Cada campo confirma al
 * pulsar Enter o al salir de él, y cada confirmación es un paso de deshacer.
 */

const MIN_SIZE = 6;

export function NodeProperties({ node, diagram, module }: { node: DiagramNode; diagram: Diagram; module: DiagramModule }) {
  const kind = module.nodeKinds[node.artifactType];
  const host = attachmentHost(module, diagram, node);
  const lane = node.parentId ? diagram.nodes.find((candidate) => candidate.id === node.parentId) : undefined;
  const update = (patch: NodePatch) => useDiagramStore.getState().updateNode(node.id, patch);
  const resize = (size: Size) => keepingAlignment(module, () => update({ size }));
  const lockedHint = node.locked ? 'Desbloquéalo con el candado del encabezado para cambiarlo' : undefined;

  return (
    <div className="space-y-4">
      <GroupMembership diagram={diagram} nodeId={node.id} />

      {kind?.hasLabel && (
        <LabelField node={node} kind={kind} />
      )}

      <PlaceDisclosure key={node.id} node={node} diagram={diagram} module={module} />

      <ComputedFacts detail={module.describeNodes?.(diagram).get(node.id)} />

      {kind?.propertiesFirst && <PropertyFields nodes={[node]} properties={kind.properties} module={module} />}

      {module.variables?.stops.includes(node.artifactType) && <NodeVariablesField node={node} diagram={diagram} module={module} />}

      <AttachmentField node={node} diagram={diagram} module={module} />

      <Field label={host ? `Posición (respecto a «${displayName(module, host)}»)` : lane ? `Posición (dentro de «${lane.label || 'carril'}»)` : 'Posición'} hint={lockedHint}>
        <div className="grid grid-cols-2 gap-2">
          <NumberInput prefix="X" value={node.position.x} disabled={node.locked} onCommit={(x) => update({ position: { ...node.position, x } })} />
          <NumberInput prefix="Y" value={node.position.y} disabled={node.locked} onCommit={(y) => update({ position: { ...node.position, y } })} />
        </div>
      </Field>

      {kind?.resizable && (
        <Field label="Tamaño" hint={lockedHint}>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput prefix="An" value={node.size.width} min={MIN_SIZE} disabled={node.locked} onCommit={(width) => resize({ ...node.size, width })} />
            <NumberInput prefix="Al" value={node.size.height} min={MIN_SIZE} disabled={node.locked} onCommit={(height) => resize({ ...node.size, height })} />
          </div>
        </Field>
      )}

      {kind && !kind.propertiesFirst && <PropertyFields nodes={[node]} properties={kind.properties} module={module} />}

      {kind?.diagramLink && <DiagramLinkField node={node} link={kind.diagramLink} />}

      {kind?.laneFrame && <FrameLanes frame={node} diagram={diagram} module={module} />}

      {kind?.specSheet === 'useCase' && <UseCaseSheetField node={node} />}

      {kind?.plotEditor === 'function1d' && <FunctionPlotPanel node={node} />}
      {kind?.plotEditor === 'field2d' && <VectorFieldPanel node={node} />}

      <Field label="Notas">
        <TextInput value={node.notes} multiline placeholder="Comentario para ti o tu equipo" onCommit={(notes) => update({ notes })} />
      </Field>
    </div>
  );
}

export function EdgeProperties({
  edge,
  diagram,
  module,
}: {
  edge: DiagramEdge;
  diagram: Diagram;
  module: DiagramModule;
}) {
  const nameOf = (id: string) => {
    if (segmentsAt(diagram, id)) return 'punto de unión';
    const node = diagram.nodes.find((candidate) => candidate.id === id);
    return node ? displayName(module, node) : 'nodo sin nombre';
  };
  const kind = module.edgeKinds[edge.artifactType];
  const isHorizontal = kind?.layout === 'horizontal';
  const labelOffset = readLabelOffset(edge);
  const isFixed = isEdgeFixed(diagram, edge);
  const update = (patch: EdgePatch) => useDiagramStore.getState().updateEdge(edge.id, patch);

  return (
    <div className="space-y-4">
      {isFixed && (
        <p className="rounded-lg bg-canvas px-3 py-2 text-xs leading-relaxed text-ink-600">
          {hasEdgeLock(edge)
            ? 'Está bloqueada: no se mueven su texto ni su recorrido. Quita el candado de arriba para cambiarlos.'
            : 'Las dos figuras que une están bloqueadas: no se mueven su texto ni su recorrido. Desbloquea una para cambiarlos.'}
        </p>
      )}
      <FieldGroup label="Conecta">
        <p className="text-sm text-ink-900">
          De «{nameOf(edge.sourceId)}» a «{nameOf(edge.targetId)}»
        </p>
        {hasDirection(module, edge.artifactType) && !kind?.sourceMarker && (
          <button
            type="button"
            disabled={!canReverseEdge(module, diagram, edge)}
            onClick={() => reverseEdge(module, edge.id)}
            className="mt-2 flex h-8 w-full items-center justify-center gap-2 rounded-lg border border-line text-xs font-medium text-ink-900 transition-colors hover:border-accent/50 hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FontAwesomeIcon icon={faRightLeft} />
            Invertir sentido
          </button>
        )}
        {(isFixed ? [] : segmentJoints(diagram, edge)).map(({ jointId, label }) => (
          <button
            key={jointId}
            type="button"
            onClick={() => joinAt(module, jointId)}
            className="mt-2 flex h-8 w-full items-center justify-center gap-2 rounded-lg border border-line text-xs font-medium text-ink-900 transition-colors hover:border-accent/50 hover:text-accent"
          >
            <FontAwesomeIcon icon={faLink} />
            {label}
          </button>
        ))}
      </FieldGroup>
      {kind?.sourceMarker && edge.sourceId !== edge.targetId && (
        // El rombo marca el todo y va siempre en el origen: elegir dónde va invierte la flecha.
        <Field label="Rombo en" hint="La clase que es el todo: la que contiene a la otra.">
          <Segmented
            value={edge.sourceId}
            options={[edge.sourceId, edge.targetId].map((id) => ({
              value: id,
              label: `«${nameOf(id)}» ${placeOf(diagram, id, id === edge.sourceId ? edge.targetId : edge.sourceId)}`,
              disabled: id !== edge.sourceId && !canReverseEdge(module, diagram, edge),
            }))}
            onChange={(id) => id !== edge.sourceId && reverseEdge(module, edge.id)}
          />
        </Field>
      )}
      {kind?.text === 'guard' && (
        <div>
          <Field label={kind.textCaption ?? 'Guarda'} hint="Condición para tomar este camino, sin corchetes">
            <TextInput
              value={edge.guard ?? ''}
              placeholder="p. ej. pago aprobado"
              onCommit={(guard) => useDiagramStore.getState().setEdgeGuard(edge.id, guard === '' ? null : guard)}
            />
          </Field>
          {usesVariables(module) && <GuardReadingNote edge={edge} diagram={diagram} />}
        </div>
      )}
      {kind?.text === 'label' && <EdgeLabelField edge={edge} kind={kind} />}
      {!isFixed && (labelOffset.x !== 0 || labelOffset.y !== 0) && (
        <button
          type="button"
          onClick={() => {
            const { [LABEL_OFFSET_KEY]: _moved, ...props } = edge.props;
            update({ props });
          }}
          className="text-xs font-medium text-accent hover:underline"
        >
          Devolver el texto a su sitio
        </button>
      )}

      {isHorizontal ? (
        <Field label="Altura" hint="Desde el borde superior del origen. También se arrastra con el punto de su extremo.">
          <NumberInput
            prefix="Y"
            value={readEdgeOffset(edge)}
            min={0}
            disabled={isFixed}
            onCommit={(offset) => update({ props: { ...edge.props, [EDGE_OFFSET_KEY]: offset } })}
          />
        </Field>
      ) : (
      <FieldGroup label="Trazado" hint={isFixed ? undefined : 'Con la flecha seleccionada, arrastra un tramo para moverlo. Con clic derecho, «Agregar vértice» crea uno donde haces clic; doble clic en un vértice ● lo quita.'}>
        <Segmented
          value={edge.routing}
          options={ROUTING_OPTIONS.map((option) => ({ ...option, disabled: isFixed }))}
          onChange={(routing) => update({ routing })}
        />
        {edge.waypoints.length > 0 && !isFixed && (
          <button
            type="button"
            onClick={() => update({ waypoints: [] })}
            className="mt-2 text-xs font-medium text-accent hover:underline"
          >
            Quitar {edge.waypoints.length === 1 ? 'el vértice' : `los ${edge.waypoints.length} vértices`}
          </button>
        )}
      </FieldGroup>
      )}

      <EdgeColorField edges={[edge]} />
      <EdgeMotionField edges={[edge]} />
    </div>
  );
}

/**
 * Dónde está un nodo respecto de otro (arriba, abajo, a la izquierda, a la derecha),
 * por sus centros. Distingue dos extremos con el mismo nombre, p. ej. «Clase» y «Clase».
 */
function placeOf(diagram: Diagram, nodeId: string, otherId: string): string {
  const center = (id: string) => {
    const node = diagram.nodes.find((candidate) => candidate.id === id);
    if (!node) return { x: 0, y: 0 };
    const origin = absolutePosition(diagram, node);
    return { x: origin.x + node.size.width / 2, y: origin.y + node.size.height / 2 };
  };
  const a = center(nodeId);
  const b = center(otherId);
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? '(arriba)' : '(abajo)';
  return dx < 0 ? '(izquierda)' : '(derecha)';
}
