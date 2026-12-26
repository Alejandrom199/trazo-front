import type { DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useUiStore } from '@/ui/uiStore';

/**
 * Si el tipo de diagrama trabaja con variables: alguna de sus figuras les asigna valores y
 * tiene un recorrido que las calcula (el libre toma prestadas las figuras, pero no se recorre).
 */
export const usesVariables = (module: DiagramModule): boolean =>
  module.walkthrough !== undefined && Object.values(module.nodeKinds).some((kind) => kind.assignsVariables);

/** Lleva a la lista de variables: es lo que muestra «Propiedades» sin nada seleccionado. */
export function openVariables(): void {
  useDiagramStore.getState().setSelection({ nodeIds: [], edgeIds: [] });
  useUiStore.getState().showElement('properties');
}
