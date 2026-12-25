import { faObjectGroup, faObjectUngroup } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useRef } from 'react';
import { canGroup, GROUP_SHORTCUT, groupSelection, selectGroup, takeFreshGroup, UNGROUP_SHORTCUT, ungroupSelection } from '@/canvas/groupActions';
import { groupOfNode, renameGroup, selectedGroup, type Diagram, type ElementIds, type NodeGroup } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { TextInput } from '@/ui/explanation/formFields';

const BUTTON = 'flex w-full items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-900 transition-colors hover:border-accent/50 hover:text-accent';

/** Con varias figuras elegidas: las agrupa o, si ya son un grupo, muestra su nombre y su código. */
export function GroupField({ diagram, selection }: { diagram: Diagram; selection: ElementIds }) {
  const group = selectedGroup(diagram, selection.nodeIds);
  if (group) return <GroupDetails key={group.id} group={group} />;
  if (!canGroup(diagram, selection)) return null;
  return (
    <button type="button" onClick={groupSelection} title={`Agrupar (${GROUP_SHORTCUT})`} className={BUTTON}>
      <FontAwesomeIcon icon={faObjectGroup} className="text-xs" /> Agrupar
    </button>
  );
}

function GroupDetails({ group }: { group: NodeGroup }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (takeFreshGroup(group.id)) ref.current?.querySelector('input')?.select();
  }, [group.id]);

  return (
    <section ref={ref} aria-label="Grupo" className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium text-ink-600">Nombre del grupo</h3>
        <GroupCode id={group.id} />
      </div>
      <TextInput label="Nombre del grupo" value={group.name} onCommit={(name) => useDiagramStore.getState().applyChange((diagram) => renameGroup(diagram, group.id, name))} />
      <button type="button" onClick={ungroupSelection} title={`Desagrupar (${UNGROUP_SHORTCUT})`} className={BUTTON}>
        <FontAwesomeIcon icon={faObjectUngroup} className="text-xs" /> Desagrupar
      </button>
      <p className="text-[11px] leading-relaxed text-ink-400">Se mueve como una sola pieza. Para tomar solo una figura, haz clic otra vez sobre ella.</p>
    </section>
  );
}

/** En las propiedades de una sola figura: de qué grupo es, y un clic para volver a tomarlo entero. */
export function GroupMembership({ diagram, nodeId }: { diagram: Diagram; nodeId: string }) {
  const group = groupOfNode(diagram, nodeId);
  if (!group) return null;
  return (
    <button
      type="button"
      onClick={() => selectGroup(group.id)}
      title="Seleccionar el grupo entero"
      className="flex w-full items-center gap-2 rounded-lg bg-accent-soft px-3 py-2 text-left text-xs font-medium text-accent hover:bg-accent/15"
    >
      <FontAwesomeIcon icon={faObjectGroup} />
      <span className="min-w-0 flex-1 truncate">{group.name}</span>
      <GroupCode id={group.id} />
    </button>
  );
}

export function GroupCode({ id }: { id: string }) {
  return <code className="shrink-0 font-mono text-[11px] text-ink-400">{id}</code>;
}
