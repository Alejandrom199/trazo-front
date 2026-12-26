import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect } from 'react';
import { useHighlightStore } from '@/canvas/highlightStore';
import { useActiveModule } from '@/canvas/useActiveModule';
import { variableElements, type Diagram, type DiagramNode } from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useUiStore } from '@/ui/uiStore';
import { DecisionEditor } from './DecisionEditor';
import { VariableIcon } from './VariableIcon';
import { VariablesEditor } from './VariablesEditor';
import { usesVariables } from './variablesAccess';

/**
 * Botón flotante «Variables» y su panel: el único sitio donde se declaran, se dice cuándo
 * cambian y se ve cómo van. También lo abren los botoncitos de las figuras y Propiedades.
 */
export function VariablesControl() {
  const module = useActiveModule();
  const diagram = useDiagramStore((state) => state.diagram);
  const open = useUiStore((state) => state.variablesOpen);
  const setOpen = useUiStore((state) => state.setVariablesOpen);
  const selection = useDiagramStore((state) => state.selection);
  if (!module || !diagram || !usesVariables(module)) return null;

  const onlySelected = selection.nodeIds.length === 1 && selection.edgeIds.length === 0 ? diagram.nodes.find((node) => node.id === selection.nodeIds[0]) : undefined;
  const decision = onlySelected && module.variables!.decisions.includes(onlySelected.artifactType) ? onlySelected : undefined;
  const count = diagram.variables.length;
  return (
    // A la derecha, junto al inspector: ni los menús de «Artefactos» ni las figuras nuevas, que nacen en el centro, quedan debajo.
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="trazo-variables"
        aria-label={count > 0 ? `Variables (${count})` : 'Variables'}
        title="Variables: crea los datos del diagrama y asígnalos a sus decisiones"
        onClick={() => setOpen(!open)}
        className={`glass-panel relative flex h-11 items-center gap-2 rounded-xl px-3.5 text-[13px] transition-colors ${open ? 'text-accent' : 'text-ink-600 hover:text-ink-900'}`}
      >
        <VariableIcon className="text-lg" />
        <span className="hidden sm:inline">Variables</span>
        {count > 0 && <span className="rounded-full bg-accent-soft px-1.5 text-[11px] font-semibold text-accent tabular-nums">{count}</span>}
      </button>
      {open && <VariablesPanel diagram={diagram} module={module} decision={decision} onClose={() => setOpen(false)} />}
    </div>
  );
}

const VARIABLE_PREFIX = 'variable:';

/** Señala en el lienzo lo que cambia la variable desplegada y lo que decide con ella, mientras siga desplegada. */
function useVariableHighlight(diagram: Diagram) {
  const name = useUiStore((state) => state.expandedVariable);
  // Como texto, para no volver a señalar con cada cambio del diagrama (p. ej. al mover una figura).
  const elements = name === null ? null : JSON.stringify(variableElements(diagram, name));
  useEffect(() => {
    if (name === null || elements === null) return;
    const { nodeIds, edgeIds } = JSON.parse(elements) as ReturnType<typeof variableElements>;
    if (nodeIds.length + edgeIds.length === 0) return;
    const { setHighlight } = useHighlightStore.getState();
    setHighlight({ sourceKey: VARIABLE_PREFIX + name, tone: 'focus', nodeIds, edgeIds });
    return () => {
      if (useHighlightStore.getState().highlight?.sourceKey.startsWith(VARIABLE_PREFIX)) setHighlight(null);
    };
  }, [name, elements]);
}

function VariablesPanel({ diagram, module, decision, onClose }: { diagram: Diagram; module: DiagramModule; decision: DiagramNode | undefined; onClose: () => void }) {
  useVariableHighlight(diagram);
  return (
    <section
      id="trazo-variables"
      aria-label="Variables del diagrama"
      className="glass-panel absolute top-[3.25rem] right-0 flex max-h-[calc(100dvh-17rem)] w-88 max-w-[calc(100vw-1.5rem)] flex-col rounded-xl sm:max-h-[min(44rem,calc(100dvh-13.5rem))]"
    >
      <header className="flex shrink-0 items-center justify-between border-b border-line/70 py-1 pr-1.5 pl-3.5">
        <p className="text-sm font-semibold text-ink-900">Variables</p>
        <button type="button" aria-label="Cerrar variables" onClick={onClose} className="flex size-9 items-center justify-center rounded-md text-ink-400 hover:bg-raised hover:text-ink-900">
          <FontAwesomeIcon icon={faXmark} className="text-xs" />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        {decision && <DecisionEditor key={decision.id} node={decision} diagram={diagram} module={module} />}
        <VariablesEditor diagram={diagram} module={module} />
      </div>
    </section>
  );
}
