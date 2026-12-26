import { useMemo } from 'react';
import { variableKey, type Diagram, type VariableValue, type VariableValues, type WalkState } from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { useWalkthroughStore, type WalkFrame } from '@/ui/narration/walkthroughStore';
import { INSPECTOR_SHEET_QUERY } from '@/ui/useMediaQuery';
import { useUiStore } from '@/ui/uiStore';

/** Si el tipo de diagrama trabaja con variables. El libre toma prestadas las figuras, pero no se recorre. */
export const usesVariables = (module: DiagramModule): boolean => module.variables !== undefined;

/** Despliega el panel de variables; con un nombre, esa variable queda abierta. */
export function openVariables(name?: string): void {
  const { setInspectorOpen, setVariablesOpen, setExpandedVariable } = useUiStore.getState();
  // En el celular el inspector es una hoja que taparía el panel.
  if (window.matchMedia(INSPECTOR_SHEET_QUERY).matches) setInspectorOpen(false);
  if (name) setExpandedVariable(name);
  setVariablesOpen(true);
}

/** El recorrido en curso de este diagrama, o null si no hay uno o el diagrama cambió desde que empezó. */
function useLiveFrame(diagram: Diagram): WalkFrame | null {
  const top = useWalkthroughStore((state) => state.frames.at(-1));
  return top && top.diagramId === diagram.id && top.startedOn.updatedAt === diagram.updatedAt ? top : null;
}

/** Los valores de cada paso del recorrido en curso. */
export function useWalkedValues(diagram: Diagram): VariableValues[] | null {
  const frame = useLiveFrame(diagram);
  return useMemo(() => frame?.history.map((step) => step.variables) ?? null, [frame]);
}

/** El paso en que va el recorrido, para señalar el cambio que acaba de hacerse y el camino que se cumple. */
export const useCurrentStep = (diagram: Diagram): WalkState | null => useLiveFrame(diagram)?.history.at(-1) ?? null;

export const currentValue = (history: readonly VariableValues[], name: string): VariableValue | null => history.at(-1)?.[variableKey(name)] ?? null;
