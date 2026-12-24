import { lazy, Suspense, useEffect, type ComponentType } from 'react';
import { useActiveModule } from '@/canvas/useActiveModule';
import { isEquationLabel } from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useUiStore } from '@/ui/uiStore';
import type { EquationTarget } from './EquationEditor';

/** El editor trae MathLive, que pesa: se descarga la primera vez que se edita una ecuación. */
const EquationEditor = lazy<ComponentType<{ target: EquationTarget; module: DiagramModule }>>(() => import('./EquationEditor').catch(() => ({ default: EditorUnavailable })));

/** Muestra el editor de ecuaciones cuando lo que se está editando es una ecuación. */
export function EquationEditorHost() {
  const module = useActiveModule();
  const node = useDiagramStore((state) => state.diagram?.nodes.find((candidate) => candidate.id === state.editingNodeId));
  const edge = useDiagramStore((state) => state.diagram?.edges.find((candidate) => candidate.id === state.editingEdgeId));
  if (!module) return null;
  const target: EquationTarget | null =
    node && module.nodeKinds[node.artifactType]?.labelEditor === 'equation'
      ? { kind: 'node', node }
      : edge && module.edgeKinds[edge.artifactType]?.richText && isEquationLabel(edge)
        ? { kind: 'edge', edge }
        : null;
  if (!target) return null;
  return (
    <Suspense fallback={null}>
      <EquationEditor key={target.kind === 'node' ? target.node.id : target.edge.id} target={target} module={module} />
    </Suspense>
  );
}

function EditorUnavailable() {
  useEffect(() => {
    useDiagramStore.getState().startEditing(null);
    useUiStore.getState().showNotice('No se pudo cargar el editor de ecuaciones. Mientras tanto, escribe el LaTeX en Propiedades.');
  }, []);
  return null;
}
