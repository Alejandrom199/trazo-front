import { useEffect } from 'react';
import { createGroupId, groupableNodeIds, groupNodes, groupOfNode, MIN_GROUP_SIZE, selectedGroup, ungroup, type Diagram, type ElementIds } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { isTypingTarget } from '@/core/utils/typingTarget';
import { useUiStore } from '@/ui/uiStore';

/** Agrupar y desagrupar lo elegido en el lienzo (las reglas están en core/model/groups). */

const store = () => useDiagramStore.getState();

export const GROUP_SHORTCUT = 'Ctrl+G';
export const UNGROUP_SHORTCUT = 'Ctrl+Shift+G';

/** Grupo recién creado: su campo de nombre se enfoca una vez, para ponérselo de inmediato. */
let freshGroupId: string | null = null;

/** Si ese grupo se acaba de crear y falta ponerle nombre. Solo responde que sí la primera vez. */
export function takeFreshGroup(groupId: string): boolean {
  const isFresh = freshGroupId === groupId;
  if (isFresh) freshGroupId = null;
  return isFresh;
}

/** Se puede agrupar si hay al menos dos figuras y no son ya, justo ellas, un grupo. */
export function canGroup(diagram: Diagram, selection: ElementIds): boolean {
  const nodeIds = groupableNodeIds(diagram, selection);
  return nodeIds.length >= MIN_GROUP_SIZE && !selectedGroup(diagram, nodeIds);
}

/** Agrupa lo elegido, lo deja elegido y abre sus propiedades para ponerle nombre. */
export function groupSelection(): void {
  const { diagram, selection } = store();
  if (!diagram || !canGroup(diagram, selection)) return;
  const groupId = createGroupId(diagram.groups.map((group) => group.id));
  const nodeIds = groupableNodeIds(diagram, selection);
  freshGroupId = groupId;
  store().applyChange((current) => groupNodes(current, nodeIds, groupId));
  store().setSelection({ nodeIds, edgeIds: [] });
  useUiStore.getState().showElement('properties');
}

/** Deshace los grupos de las figuras elegidas; ellas siguen elegidas y en su sitio. */
export function ungroupSelection(): void {
  const { diagram, selection } = store();
  if (!diagram) return;
  const groupIds = selection.nodeIds.flatMap((id) => groupOfNode(diagram, id)?.id ?? []);
  if (groupIds.length > 0) store().applyChange((current) => ungroup(current, groupIds));
}

export function selectGroup(groupId: string): void {
  const group = store().diagram?.groups.find((candidate) => candidate.id === groupId);
  if (group) store().setSelection({ nodeIds: group.nodeIds, edgeIds: [] });
}

/** Ctrl+G agrupa y Ctrl+Shift+G desagrupa, salvo mientras se escribe en un campo. */
export function useGroupShortcuts(): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 'g') return;
      if (isTypingTarget(event.target)) return;
      // Sin esto el navegador abre su búsqueda en la página.
      event.preventDefault();
      if (event.shiftKey) ungroupSelection();
      else groupSelection();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
