import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faArrowUpRightFromSquare, faChevronRight, faLink, faListCheck, faLock, faLockOpen, faPlay, faSliders, faTriangleExclamation, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useCallback, useMemo, useRef, type ReactNode } from 'react';
import { useActiveModule } from '@/canvas/useActiveModule';
import { createDiagramFromTemplate, hasEdgeLock, linkedTemplateId, setLocked, validateDiagram, type DiagramNode } from '@/core/model';
import { diagramRegistry } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { EdgeProperties, NodeProperties } from '@/ui/explanation/ElementProperties';
import { EdgeTypeSelect } from '@/ui/explanation/EdgeTypeSelect';
import { edgeTypeOptions } from '@/canvas/edgeTypeChoice';
import { ExplanationPanel } from '@/ui/explanation/ExplanationPanel';
import { NarrationPanel } from '@/ui/narration/NarrationPanel';
import { SelectionPanel } from '@/ui/selection/SelectionPanel';
import { TraceabilityPanel } from '@/ui/traceability/TraceabilityPanel';
import { useDialogBehavior } from '@/ui/dialogs/useDialogBehavior';
import { SidePanel } from '@/ui/layout/SidePanel';
import { INSPECTOR_SHEET_QUERY, useMediaQuery } from '@/ui/useMediaQuery';
import { useUiStore, type ElementView, type InspectorTab } from '@/ui/uiStore';
import { VariablesLink } from '@/ui/variables/VariableFields';
import { usesVariables } from '@/ui/variables/variablesAccess';
import { ValidationPanel } from '@/ui/validation/ValidationPanel';
import { useProjectIssues } from '@/ui/validation/useProjectIssues';

const TABS: { id: InspectorTab; label: string; icon: IconDefinition }[] = [
  { id: 'element', label: 'Elemento', icon: faSliders },
  { id: 'problems', label: 'Problemas', icon: faTriangleExclamation },
  { id: 'test', label: 'Probar', icon: faPlay },
  { id: 'traceability', label: 'Vínculos', icon: faLink },
];

/** Sin recorrido (p. ej. un diagrama de clases) no hay nada que probar: la pestaña solo narra. */
const NARRATION_ONLY_TAB = { label: 'Narración', icon: faListCheck };

/** Inspector estable: conserva su lugar mientras cambia el contenido seleccionado. */
export function InspectorDock() {
  const open = useUiStore((state) => state.inspectorOpen);
  const setOpen = useUiStore((state) => state.setInspectorOpen);
  const tab = useUiStore((state) => state.inspectorTab);
  const setTab = useUiStore((state) => state.setInspectorTab);
  const diagram = useDiagramStore((state) => state.diagram);
  const module = useActiveModule();
  const projectIssueCount = useProjectIssues().issues.length;
  const issueCount = useMemo(() => (diagram && module ? validateDiagram(diagram, module.rules).length : 0), [diagram, module]) + projectIssueCount;
  const narrow = useMediaQuery(INSPECTOR_SHEET_QUERY);
  const sheetRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  useDialogBehavior(open && narrow, sheetRef, close);

  if (!open) return null;

  const dock = (sheet: boolean) => (
    <aside aria-label="Inspector" className={`flex shrink-0 flex-col bg-surface ${sheet ? 'h-[min(78dvh,640px)] w-full' : 'h-full border-l border-line'}`}>
      <header className="flex h-16 shrink-0 items-center gap-1 border-b border-line px-2">
        <div role="tablist" aria-label="Inspector del diagrama" className="grid min-w-0 flex-1 grid-cols-4 gap-0.5">
          {TABS.map((tabItem) => {
            const item = tabItem.id === 'test' && !module?.walkthrough ? { ...tabItem, ...NARRATION_ONLY_TAB } : tabItem;
            const active = item.id === tab;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                title={item.label}
                onClick={() => setTab(item.id)}
                className={`relative flex h-12 min-w-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg px-0.5 text-[10px] font-medium tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 ${
                  active ? 'bg-accent-soft text-accent' : 'text-ink-400 hover:bg-raised hover:text-ink-900'
                }`}
              >
                <FontAwesomeIcon icon={item.icon} className="text-[13px]" />
                <span className="block max-w-full truncate leading-none">{item.label}</span>
                {item.id === 'problems' && issueCount > 0 && (
                  <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] leading-4 text-white">
                    {issueCount > 99 ? '99+' : issueCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Ocultar inspector"
          title="Ocultar inspector"
          className="hidden h-12 w-8 shrink-0 items-center justify-center rounded-lg text-ink-400 hover:bg-raised hover:text-ink-900 lg:flex"
        >
          <FontAwesomeIcon icon={faChevronRight} className="text-xs" />
        </button>
        <button
          type="button"
          onClick={close}
          aria-label="Cerrar inspector"
          className="ml-1 flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-400 hover:bg-raised hover:text-ink-900 lg:hidden"
        >
          <FontAwesomeIcon icon={faXmark} />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-hidden">
        {tab === 'element' && <ElementContent />}
        {tab === 'problems' && <ValidationPanel />}
        {tab === 'test' && <NarrationPanel />}
        {tab === 'traceability' && <TraceabilityPanel />}
      </div>
    </aside>
  );

  if (narrow) {
    return (
      <div className="fixed inset-0 z-40 flex items-end bg-black/35 backdrop-blur-[1px]" onMouseDown={(event) => event.target === event.currentTarget && close()}>
        <div ref={sheetRef} role="dialog" aria-modal="true" aria-label="Inspector" tabIndex={-1} className="w-full overflow-hidden rounded-t-2xl border-t border-line shadow-panel outline-none">
          {dock(true)}
        </div>
      </div>
    );
  }

  return (
    <SidePanel panel="inspector" edge="left" label="Ancho del inspector">
      {dock(false)}
    </SidePanel>
  );
}

const ELEMENT_VIEWS: { id: ElementView; label: string }[] = [
  { id: 'properties', label: 'Propiedades' },
  { id: 'explanation', label: 'Qué es' },
];

/** Pestaña «Elemento»: lo seleccionado, para editarlo o para entender qué artefacto es. */
function ElementContent() {
  const view = useUiStore((state) => state.elementView);
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div role="tablist" aria-label="Vista del elemento" className="mx-3 mt-2 grid shrink-0 grid-cols-2 gap-1 rounded-lg bg-canvas p-1">
        {ELEMENT_VIEWS.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={view === option.id}
            onClick={() => useUiStore.getState().showElement(option.id)}
            className={`h-7 rounded-md text-xs font-medium ${view === option.id ? 'bg-surface text-accent shadow-sm' : 'text-ink-600 hover:text-ink-900'}`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        {view === 'properties' ? <PropertiesContent /> : <ExplanationPanel embedded alwaysOpen />}
      </div>
    </div>
  );
}

function PropertiesContent() {
  const module = useActiveModule();
  const diagram = useDiagramStore((state) => state.diagram);
  const selection = useDiagramStore((state) => state.selection);
  if (!module || !diagram) return null;
  const total = selection.nodeIds.length + selection.edgeIds.length;
  if (total === 0) {
    return (
      <EmptyInspector title="Nada seleccionado" text="Selecciona una figura o una conexión para editar sus propiedades.">
        {usesVariables(module) && <VariablesLink count={diagram.variables.length} />}
      </EmptyInspector>
    );
  }
  if (total > 1) return <SelectionPanel />;

  const node = selection.nodeIds[0] ? diagram.nodes.find((item) => item.id === selection.nodeIds[0]) : undefined;
  const edge = selection.edgeIds[0] ? diagram.edges.find((item) => item.id === selection.edgeIds[0]) : undefined;
  const element = node ?? edge;
  if (!element) return <EmptyInspector title="La selección ya no existe" text="Selecciona otro elemento del lienzo." />;
  const definition = module.artifacts.find((artifact) => artifact.type === element.artifactType);
  if (!definition) return null;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="shrink-0 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            {edge ? (
              <>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-400">Tipo</p>
                <EdgeTypeSelect edgeId={edge.id} artifactType={edge.artifactType} module={module} />
                {edgeTypeOptions(module, edge.artifactType).length === 0 && (
                  <p className="mt-1 text-sm font-semibold text-ink-900">{definition.name}</p>
                )}
              </>
            ) : (
              <>
                {/* El nombre UML en inglés va en Explicación, con su rótulo; aquí confundía. */}
                <p className="text-sm font-semibold text-ink-900">{definition.name}</p>
                {element.label.trim() && <p className="truncate text-xs text-ink-400">{element.label.trim()}</p>}
              </>
            )}
          </div>
          {node && <NodeHeaderActions node={node} />}
          {edge && (
            <LockSwitch
              locked={hasEdgeLock(edge)}
              label="flecha"
              onChange={(locked) => useDiagramStore.getState().applyChange((current) => setLocked(current, { nodeIds: [], edgeIds: [edge.id] }, locked))}
            />
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {node ? (
          <NodeProperties node={node} diagram={diagram} module={module} />
        ) : edge ? (
          <EdgeProperties edge={edge} diagram={diagram} module={module} />
        ) : null}
      </div>
    </div>
  );
}

function NodeHeaderActions({ node }: { node: DiagramNode }) {
  const templateId = linkedTemplateId(node.props);
  const template = templateId
    ? diagramRegistry.list().flatMap((entry) => entry.templates).find((candidate) => candidate.id === templateId)
    : undefined;
  return (
    <div className="flex items-center gap-1">
      {template && (
        <button
          type="button"
          onClick={() => useDiagramStore.getState().openDiagram(createDiagramFromTemplate(template))}
          title={`Abrir detalle: ${template.name}`}
          aria-label={`Abrir diagrama relacionado: ${template.name}`}
          className="flex size-8 items-center justify-center rounded-lg text-xs text-accent hover:bg-accent-soft"
        >
          <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
        </button>
      )}
      <LockSwitch locked={node.locked} label="elemento" onChange={(locked) => useDiagramStore.getState().updateNode(node.id, { locked })} />
    </div>
  );
}

function LockSwitch({ locked, label, onChange }: { locked: boolean; label: string; onChange: (locked: boolean) => void }) {
  const title = `${locked ? 'Desbloquear' : 'Bloquear'} ${label}`;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={locked}
      onClick={() => onChange(!locked)}
      title={title}
      aria-label={title}
      className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-xs ${locked ? 'bg-brand text-white' : 'text-ink-400 hover:bg-raised hover:text-ink-900'}`}
    >
      <FontAwesomeIcon icon={locked ? faLock : faLockOpen} />
    </button>
  );
}

function EmptyInspector({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <span className="mb-3 flex size-10 items-center justify-center rounded-full bg-canvas text-ink-400">
        <FontAwesomeIcon icon={faSliders} />
      </span>
      <p className="text-sm font-medium text-ink-900">{title}</p>
      <p className="mt-1 max-w-56 text-xs leading-relaxed text-ink-600">{text}</p>
      {children}
    </div>
  );
}

export function InspectorToggle() {
  const open = useUiStore((state) => state.inspectorOpen);
  const setOpen = useUiStore((state) => state.setInspectorOpen);
  if (open) return null;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Mostrar inspector"
      title="Mostrar inspector"
      className="glass-panel relative flex h-11 items-center gap-2 rounded-xl px-3.5 text-[13px] text-ink-600 hover:text-accent"
    >
      <FontAwesomeIcon icon={faSliders} />
      <span className="hidden sm:inline">Inspector</span>
    </button>
  );
}
