import { faLink, faLinkSlash, faLock, faLockOpen, faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMemo } from 'react';
import { keepingAlignment } from '@/canvas/attachmentActions';
import { edgeTypeChangePatch } from '@/canvas/applyEdgeType';
import { useActiveModule } from '@/canvas/useActiveModule';
import { EDGE_OFFSET_KEY, hasEdgeLock, isEdgeFixed, LOOSE_END_TYPE, readEdgeOffset, setLocked, type DiagramEdge, type DiagramNode, type EdgePatch, type NodePatch } from '@/core/model';
import { attachNodes, attachPlan, detachNodes, displayName, type DiagramModule, type PropertyDefinition } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { ArtifactFigure } from '@/ui/artifacts/ArtifactFigure';
import { EdgeColorField, EdgeMotionField } from '@/ui/explanation/ColorSwatches';
import { EdgeTypePicker } from '@/ui/explanation/EdgeTypePicker';
import { Field, FieldGroup, NumberInput, ROUTING_OPTIONS, Segmented, TextInput } from '@/ui/explanation/formFields';
import { PropertyFields } from '@/ui/explanation/PropertyFields';
import { EdgeFigure } from '@/ui/artifacts/EdgeFigure';
import { edgeTypeOptions } from '@/canvas/edgeTypeChoice';
import { ArrangeTools } from './ArrangeTools';
import { GroupField } from './GroupField';
import { commonValue, summarizeSelection, type SelectionGroup } from './selectionSummary';

const MIXED = 'Varios';
const MIN_SIZE = 6;
const store = () => useDiagramStore.getState();

/**
 * Panel derecho de la selección múltiple: qué hay seleccionado, agrupado por
 * tipo. Con artefactos distintos se pueden enlazar, organizar y bloquear juntos, y
 * cambiar las propiedades que comparten (p. ej. el color); si todos son del mismo tipo,
 * se editan todas a la vez (cada cambio es un solo paso de deshacer). Los campos que difieren dicen "Varios".
 */
export function SelectionPanel() {
  const module = useActiveModule();
  const diagram = useDiagramStore((state) => state.diagram);
  const selection = useDiagramStore((state) => state.selection);
  const summary = useMemo(() => (diagram ? summarizeSelection(diagram, selection) : null), [diagram, selection]);
  if (!module || !diagram || !summary) return null;

  const total = summary.nodes.length + summary.edges.length;
  const nameOf = (type: string) => module.artifacts.find((artifact) => artifact.type === type)?.name ?? (type === LOOSE_END_TYPE ? 'Punta suelta' : type);

  const content = (
    <>
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-400">Selección</h2>
        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">{total}</span>
        <button
          type="button"
          onClick={() => store().removeElements(store().selection)}
          aria-label="Eliminar lo seleccionado"
          title={
            summary.nodes.some((node) => node.locked) || summary.edges.some(hasEdgeLock)
              ? 'Eliminar lo seleccionado (Supr). Lo bloqueado y los carriles que lo contienen se conservan'
              : 'Eliminar lo seleccionado (Supr)'
          }
          className="ml-auto flex size-11 items-center justify-center rounded-md text-ink-400 hover:bg-danger-soft hover:text-danger"
        >
          <FontAwesomeIcon icon={faTrashCan} className="text-xs" />
        </button>
        <button
          type="button"
          onClick={() => store().setSelection({ nodeIds: [], edgeIds: [] })}
          aria-label="Quitar la selección"
          title="Quitar la selección"
          className="flex size-11 items-center justify-center rounded-md text-ink-400 hover:bg-canvas hover:text-ink-900"
        >
          <FontAwesomeIcon icon={faXmark} className="text-sm" />
        </button>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        <GroupField diagram={diagram} selection={selection} />

        <section aria-label="Elementos seleccionados" className="space-y-3">
          {summary.groups.map((group) => (
            <GroupRow key={`${group.kind}-${group.artifactType}`} group={group} module={module} name={nameOf(group.artifactType)} />
          ))}
        </section>

        <AttachToggle nodes={summary.nodes} module={module} />

        <LockAll nodes={summary.nodes} edges={summary.edges} />

        <ArrangeTools nodes={summary.nodes} module={module} />

        {summary.sameType ? (
          <section className="space-y-4 border-t border-line pt-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
              Propiedades de {summary.sameType.elements.length} × {nameOf(summary.sameType.artifactType)}
            </h3>
            {summary.sameType.kind === 'node' ? (
              <SharedNodeProperties nodes={summary.sameType.elements} module={module} />
            ) : (
              <SharedEdgeProperties edges={summary.sameType.elements} module={module} />
            )}
          </section>
        ) : (
          <section className="space-y-4 border-t border-line pt-4">
            <PropertyFields nodes={summary.nodes} properties={sharedProperties(module, summary.nodes)} module={module} />
            {summary.edges.length > 0 && <EdgeColorField edges={summary.edges} />}
            {summary.edges.length > 0 && <EdgeMotionField edges={summary.edges} />}
            <p className="text-xs leading-relaxed text-ink-400">
              Son artefactos distintos: puedes organizarlos, bloquearlos y cambiar lo que tienen en común. Selecciona
              elementos del mismo tipo para cambiar todas sus propiedades a la vez.
            </p>
          </section>
        )}
      </div>
    </>
  );
  return <div className="flex h-full w-full flex-col overflow-hidden">{content}</div>;
}

/** Un tipo de artefacto con su figura y cada elemento seleccionado; clic en uno lo deja solo a él. */
function GroupRow({ group, module, name }: { group: SelectionGroup; module: DiagramModule; name: string }) {
  const kind = group.kind === 'node' ? module.nodeKinds[group.artifactType] : undefined;
  const selectOnly = (id: string) =>
    store().setSelection(group.kind === 'node' ? { nodeIds: [id], edgeIds: [] } : { nodeIds: [], edgeIds: [id] });
  /** Quita un solo elemento de la selección; el resto sigue seleccionado. */
  const deselect = (id: string) => {
    const { selection } = store();
    store().setSelection({ nodeIds: selection.nodeIds.filter((other) => other !== id), edgeIds: selection.edgeIds.filter((other) => other !== id) });
  };

  return (
    <div>
      <div className="flex items-center gap-2.5">
        <span className="flex h-7 w-10 shrink-0 items-center justify-center rounded-md bg-canvas">
          {kind ? (
            <ArtifactFigure kind={kind} artifactType={group.artifactType} box={{ width: 30, height: 20 }} />
          ) : (
            <EdgeFigure kind={module.edgeKinds[group.artifactType]} box={{ width: 30, height: 20 }} />
          )}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink-900">{name}</span>
        <span className="text-xs tabular-nums text-ink-400">× {group.elements.length}</span>
      </div>
      <ul className="mt-1.5 space-y-0.5 pl-[3.125rem]">
        {group.elements.map((element: DiagramNode | DiagramEdge) => (
          <li key={element.id} className="group/row flex items-center rounded-md hover:bg-raised">
            <button
              type="button"
              onClick={() => selectOnly(element.id)}
              title="Seleccionar solo este"
              className="flex min-w-0 flex-1 items-center gap-1.5 px-1.5 py-1 text-left text-xs text-ink-600 hover:text-accent"
            >
              {'locked' in element && element.locked && <FontAwesomeIcon icon={faLock} className="text-[9px]" />}
              <span className="truncate">{element.label.trim() || 'sin nombre'}</span>
            </button>
            <button
              type="button"
              onClick={() => deselect(element.id)}
              aria-label={`Quitar «${element.label.trim() || 'sin nombre'}» de la selección`}
              title="Quitar de la selección"
              className="mr-0.5 flex size-11 shrink-0 items-center justify-center rounded-md text-[11px] text-ink-400 hover:bg-surface hover:text-ink-900"
            >
              <FontAwesomeIcon icon={faXmark} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Con una figura y uno o varios textos o ecuaciones seleccionados: los enlaza a ella, o los suelta si ya lo están. */
function AttachToggle({ nodes, module }: { nodes: DiagramNode[]; module: DiagramModule }) {
  const plan = attachPlan(module, nodes);
  if (!plan) return null;
  const ids = plan.attachments.map((node) => node.id);
  const change = () => {
    store().applyChange((diagram) => (plan.attached ? detachNodes(module, diagram, ids) : attachNodes(diagram, ids, plan.host.id)));
    // Al enlazar queda solo la figura: sus propiedades muestran lo que lleva.
    if (!plan.attached) store().setSelection({ nodeIds: [plan.host.id], edgeIds: [] });
  };
  return (
    <div>
      <button
        type="button"
        onClick={change}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-900 transition-colors hover:border-accent/50 hover:text-accent"
      >
        <FontAwesomeIcon icon={plan.attached ? faLinkSlash : faLink} className="text-xs" />
        <span className="truncate">{`${plan.attached ? 'Desenlazar de' : 'Enlazar a'} «${displayName(module, plan.host)}»`}</span>
      </button>
      {!plan.attached && <p className="mt-1.5 text-[11px] leading-relaxed text-ink-400">Al mover la forma, lo enlazado se moverá con ella.</p>}
    </div>
  );
}

/** Bloquea o desbloquea todo lo seleccionado, figuras y flechas, en un solo paso de deshacer. */
function LockAll({ nodes, edges }: { nodes: DiagramNode[]; edges: DiagramEdge[] }) {
  const allLocked = nodes.every((node) => node.locked) && edges.every(hasEdgeLock);
  const total = nodes.length + edges.length;
  const [one, many] = edges.length === 0 ? ['nodo', 'nodos'] : nodes.length === 0 ? ['flecha', 'flechas'] : ['elemento', 'elementos'];
  const count = `${total} ${total === 1 ? one : many}`;
  const toggle = () =>
    store().applyChange((current) => setLocked(current, { nodeIds: nodes.map((node) => node.id), edgeIds: edges.map((edge) => edge.id) }, !allLocked));
  return (
    <button
      type="button"
      role="switch"
      aria-checked={allLocked}
      onClick={toggle}
      className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
        allLocked ? 'bg-brand text-white' : 'border border-line text-ink-900 hover:border-accent/50 hover:text-accent'
      }`}
    >
      <FontAwesomeIcon icon={allLocked ? faLock : faLockOpen} className="text-xs" />
      {allLocked ? `Desbloquear ${count}` : `Bloquear ${count}`}
    </button>
  );
}

/** Propiedades que tienen, iguales, todos los tipos seleccionados (la misma definición, no solo el mismo nombre). */
function sharedProperties(module: DiagramModule, nodes: readonly DiagramNode[]): PropertyDefinition[] {
  const [first, ...rest] = [...new Set(nodes.map((node) => node.artifactType))].map((type) => module.nodeKinds[type]?.properties ?? []);
  return (first ?? []).filter((property) => rest.every((properties) => properties.includes(property)));
}

/** Propiedades comunes de varios nodos del mismo tipo. */
function SharedNodeProperties({ nodes, module }: { nodes: DiagramNode[]; module: DiagramModule }) {
  const kind = module.nodeKinds[nodes[0]!.artifactType];
  const update = (patchFor: (node: DiagramNode) => NodePatch) => store().updateNodes(nodes.map((node) => ({ id: node.id, patch: patchFor(node) })));
  const anyLocked = nodes.some((node) => node.locked);
  const width = commonValue(nodes.map((node) => node.size.width));
  const height = commonValue(nodes.map((node) => node.size.height));

  return (
    <>
      {kind?.hasLabel && (
        <Field label={kind.labelCaption ?? 'Nombre'} hint="Se escribe el mismo texto en todos">
          <TextInput value={commonValue(nodes.map((node) => node.label)) ?? ''} placeholder={MIXED} onCommit={(label) => update(() => ({ label }))} />
        </Field>
      )}
      {kind?.resizable && (
        <Field label="Tamaño" hint={anyLocked ? 'Hay nodos bloqueados: desbloquéalos para cambiar su tamaño' : undefined}>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput prefix="An" value={width} placeholder={MIXED} min={MIN_SIZE} disabled={anyLocked} onCommit={(value) => keepingAlignment(module, () => update((node) => ({ size: { ...node.size, width: value } })))} />
            <NumberInput prefix="Al" value={height} placeholder={MIXED} min={MIN_SIZE} disabled={anyLocked} onCommit={(value) => keepingAlignment(module, () => update((node) => ({ size: { ...node.size, height: value } })))} />
          </div>
        </Field>
      )}
      {kind && <PropertyFields nodes={nodes} properties={kind.properties} module={module} />}
    </>
  );
}

/** Propiedades comunes de varias flechas del mismo tipo. */
function SharedEdgeProperties({ edges, module }: { edges: DiagramEdge[]; module: DiagramModule }) {
  const kind = module.edgeKinds[edges[0]!.artifactType];
  const anyFixed = useDiagramStore((state) => state.diagram !== null && edges.some((edge) => isEdgeFixed(state.diagram!, edge)));
  const update = (patchFor: (edge: DiagramEdge) => EdgePatch) => store().updateEdges(edges.map((edge) => ({ id: edge.id, patch: patchFor(edge) })));
  const options = edgeTypeOptions(module, edges[0]!.artifactType);
  const current = module.artifacts.find((artifact) => artifact.type === edges[0]!.artifactType);

  return (
    <>
      {options.length > 0 && current && (
        <FieldGroup label="Tipo">
          <EdgeTypePicker
            module={module}
            options={options}
            value={current.type}
            onChange={(edgeType) => {
              const diagram = store().diagram;
              if (!diagram) return;
              store().updateEdges(edges.map((edge) => ({ id: edge.id, patch: edgeTypeChangePatch(module, diagram, edge, edgeType) })));
            }}
          />
        </FieldGroup>
      )}
      {kind?.layout === 'horizontal' ? (
        <Field label="Altura" hint={anyFixed ? 'Hay flechas bloqueadas: desbloquéalas para cambiar su altura' : 'Pone todos los mensajes a la misma altura'}>
          <NumberInput
            prefix="Y"
            value={commonValue(edges.map(readEdgeOffset))}
            placeholder={MIXED}
            min={0}
            disabled={anyFixed}
            onCommit={(offset) => update((edge) => ({ props: { ...edge.props, [EDGE_OFFSET_KEY]: offset } }))}
          />
        </Field>
      ) : (
        <FieldGroup label="Trazado" hint={anyFixed ? 'Hay flechas bloqueadas: desbloquéalas para cambiar su trazado' : undefined}>
          <Segmented value={commonValue(edges.map((edge) => edge.routing))} options={ROUTING_OPTIONS.map((option) => ({ ...option, disabled: anyFixed }))} onChange={(routing) => update(() => ({ routing }))} />
        </FieldGroup>
      )}
      <EdgeColorField edges={edges} />
      <EdgeMotionField edges={edges} />
    </>
  );
}
