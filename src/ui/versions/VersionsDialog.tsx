import { faClockRotateLeft, faClone, faCodeCompare, faFloppyDisk, faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMemo, useRef, useState } from 'react';
import { diffDiagrams, diffSize, nodeName as labelOf, type Diagram, type DiagramDiff, type DiagramEdge, type DiagramNode } from '@/core/model';
import { diagramRegistry } from '@/core/registry';
import { usePersistenceStore } from '@/core/persistence/persistenceStore';
import type { DiagramVersion } from '@/core/persistence/versionRepository';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useDialogBehavior } from '@/ui/dialogs/useDialogBehavior';
import { useUiStore } from '@/ui/uiStore';
import { closeScreen } from '@/ui/navigation/route';

const dateFormat = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });
const when = (iso: string) => dateFormat.format(new Date(iso));

/** Guarda una versión con nombre del diagrama abierto (para el menú y Ctrl+K). */
export function saveNamedVersion(name: string): DiagramVersion | null {
  const diagram = useDiagramStore.getState().diagram;
  const versions = usePersistenceStore.getState().versions;
  if (!diagram || !versions) return null;
  return versions.save(diagram, name || `Versión del ${when(new Date().toISOString())}`);
}

/**
 * «Versiones»: fotos del diagrama abierto. Se guardan con nombre cuando el
 * usuario quiere (una entrega, antes de un cambio grande) y solas cada tanto
 * mientras trabaja. Cada una se compara con lo actual, se restaura (un paso de
 * deshacer, y antes se guarda lo actual) o se abre como un diagrama aparte.
 */
export function VersionsDialog() {
  const close = closeScreen;
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogBehavior(true, dialogRef, close);
  const diagram = useDiagramStore((state) => state.diagram);
  const versions = usePersistenceStore((state) => state.versions);
  const [revision, setRevision] = useState(0);
  const [name, setName] = useState('');
  const [comparing, setComparing] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);

  const list = useMemo(() => (diagram && versions ? versions.list(diagram.id) : []), [diagram?.id, versions, revision]);
  const refresh = () => setRevision((value) => value + 1);
  if (!diagram) return null;

  function saveNow() {
    saveNamedVersion(name);
    setName('');
    refresh();
  }

  function restore(version: DiagramVersion) {
    const current = useDiagramStore.getState().diagram;
    if (!current || !versions) return;
    versions.save(current, `Antes de restaurar «${version.name || when(version.createdAt)}»`);
    useDiagramStore.getState().applyChange(() => ({ ...version.diagram, id: current.id, templateId: current.templateId }));
    useUiStore.getState().showNotice('Versión restaurada. Lo que había quedó guardado como versión, y Ctrl+Z lo deshace.');
    setComparing(null);
    refresh();
  }

  function openAsCopy(version: DiagramVersion) {
    const copy: Diagram = {
      ...version.diagram,
      id: crypto.randomUUID(),
      name: `${version.diagram.name} (${version.name || when(version.createdAt)})`,
      updatedAt: new Date().toISOString(),
    };
    useDiagramStore.getState().openDiagram(copy);
    useUiStore.getState().showNotice('Se abrió la versión como un diagrama aparte. El original no cambió.');
    close();
  }

  function remove(version: DiagramVersion) {
    versions?.remove(diagram!.id, version.id);
    setConfirmingDelete(null);
    refresh();
  }

  return (
    <div className="motion-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="versions-title" tabIndex={-1} className="flex max-h-[min(44rem,92dvh)] w-full max-w-2xl flex-col rounded-xl border border-line bg-surface shadow-panel outline-none">
        <header className="flex items-start gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id="versions-title" className="text-sm font-semibold text-ink-900">Versiones de «{diagram.name || 'Sin título'}»</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
              Guarda una foto cuando quieras (una entrega, antes de un cambio grande). Además se guarda una sola cada 10 minutos de trabajo si hubo cambios.
            </p>
          </div>
          <button type="button" onClick={close} aria-label="Cerrar" className="flex size-9 shrink-0 items-center justify-center rounded-md text-ink-400 hover:bg-raised hover:text-ink-900">
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </header>

        {!versions ? (
          <p className="px-5 py-6 text-sm text-ink-600">Este navegador no permite guardar (modo privado o almacenamiento bloqueado), así que no hay versiones.</p>
        ) : (
          <>
            <form
              className="flex gap-2 border-b border-line px-5 py-3"
              onSubmit={(event) => {
                event.preventDefault();
                saveNow();
              }}
            >
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nombre de la versión, p. ej. Entrega 1 (opcional)"
                aria-label="Nombre de la versión"
                className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink-900 outline-none placeholder:text-ink-400 focus:border-accent/50 focus:ring-2 focus:ring-accent/15"
              />
              <button type="submit" className="flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-xs font-medium text-white hover:opacity-90">
                <FontAwesomeIcon icon={faFloppyDisk} /> Guardar versión
              </button>
            </form>

            <ol className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
              {list.length === 0 && <li className="px-2 py-6 text-center text-sm text-ink-600">Todavía no hay versiones de este diagrama.</li>}
              {list.map((version) => {
                const diff = diffDiagrams(version.diagram, diagram);
                const changes = diffSize(diff);
                const open = comparing === version.id;
                return (
                  <li key={version.id} className="rounded-lg px-2 py-2.5 hover:bg-raised/60">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink-900">
                          {version.name || 'Automática'}
                          {version.auto && <span className="ml-2 rounded bg-canvas px-1.5 py-0.5 text-[10px] font-normal text-ink-400">automática</span>}
                        </p>
                        <p className="text-[11px] text-ink-400">
                          {when(version.createdAt)} · {version.diagram.nodes.length} elementos · {version.diagram.edges.length} conexiones ·{' '}
                          {changes === 0 ? 'igual a lo actual' : `${changes} ${changes === 1 ? 'cambio' : 'cambios'} hasta hoy`}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <ActionButton icon={faCodeCompare} label={open ? 'Ocultar' : 'Comparar'} pressed={open} disabled={changes === 0} onClick={() => setComparing(open ? null : version.id)} />
                        <ActionButton icon={faClockRotateLeft} label="Restaurar" disabled={changes === 0} onClick={() => restore(version)} />
                        <ActionButton icon={faClone} label="Abrir como copia" onClick={() => openAsCopy(version)} />
                        {confirmingDelete === version.id ? (
                          <ActionButton icon={faTrashCan} label="¿Borrar?" danger onClick={() => remove(version)} />
                        ) : (
                          <ActionButton icon={faTrashCan} label="" ariaLabel="Borrar versión" onClick={() => setConfirmingDelete(version.id)} />
                        )}
                      </div>
                    </div>
                    {open && changes > 0 && <DiffDetails diff={diff} before={version.diagram} after={diagram} />}
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}

function ActionButton({ icon, label, ariaLabel, onClick, disabled, pressed, danger }: { icon: typeof faXmark; label: string; ariaLabel?: string; onClick: () => void; disabled?: boolean; pressed?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`flex h-8 items-center gap-1.5 rounded-md px-2 text-xs disabled:opacity-40 ${
        danger ? 'bg-red-600 text-white hover:bg-red-700' : pressed ? 'bg-accent-soft text-accent' : 'text-ink-600 hover:bg-surface hover:text-ink-900'
      }`}
    >
      <FontAwesomeIcon icon={icon} className="text-[11px]" />
      {label}
    </button>
  );
}

/** Lo que cambió desde la versión hasta lo actual, en palabras. */
function DiffDetails({ diff, before, after }: { diff: DiagramDiff; before: Diagram; after: Diagram }) {
  // Los elementos sin nombre (un inicial, un final, un fork) se nombran por su tipo.
  const module = diagramRegistry.has(after.diagramType) ? diagramRegistry.get(after.diagramType) : null;
  const nodeName = (node: DiagramNode | undefined) =>
    labelOf(node, module?.artifacts.find((artifact) => artifact.type === node?.artifactType)?.name ?? 'sin nombre');
  const describeEdge = (edge: DiagramEdge, diagram: Diagram) => {
    const name = (id: string) => nodeName(diagram.nodes.find((node) => node.id === id));
    const text = [edge.guard ? `[${edge.guard}]` : '', edge.label].filter(Boolean).join(' ');
    return `De ${name(edge.sourceId)} a ${name(edge.targetId)}${text ? ` (${text})` : ''}`;
  };
  const groups: Array<{ title: string; tone: string; items: string[] }> = [
    { title: 'Se agregó', tone: 'text-emerald-600', items: [...diff.addedNodes.map((node) => nodeName(node)), ...diff.addedEdges.map((edge) => describeEdge(edge, after)), ...diff.addedGroups.map((group) => `Grupo «${group.name}»`)] },
    { title: 'Se quitó', tone: 'text-red-600', items: [...diff.removedNodes.map((node) => nodeName(node)), ...diff.removedEdges.map((edge) => describeEdge(edge, before)), ...diff.removedGroups.map((group) => `Grupo «${group.name}»`)] },
    {
      title: 'Cambió',
      tone: 'text-amber-600',
      items: [
        ...(diff.renamed ? [`Nombre del diagrama: de «${before.name}» a «${after.name}»`] : []),
        ...(diff.variablesChanged ? ['Variables del diagrama'] : []),
        ...(diff.framesChanged ? ['Cuadros del diagrama'] : []),
        ...diff.changedNodes.map(({ before: old, after: now, fields }) => (old.label !== now.label ? `«${nodeName(old)}» ahora es «${nodeName(now)}»` : `${nodeName(now)}: ${fields.join(', ')}`)),
        ...diff.changedEdges.map(({ after: now, fields }) => `${describeEdge(now, after)}: ${fields.join(', ')}`),
        ...diff.changedGroups.map(({ before: old, after: now }) => (old.name !== now.name ? `Grupo «${old.name}» ahora es «${now.name}»` : `Grupo «${now.name}»: figuras`)),
      ],
    },
    { title: 'Se movió', tone: 'text-ink-400', items: diff.movedNodes.map((node) => nodeName(node)) },
  ];
  return (
    <div className="mt-2 grid gap-2 rounded-md border border-line bg-canvas p-3 sm:grid-cols-2">
      {groups
        .filter((group) => group.items.length > 0)
        .map((group) => (
          <div key={group.title}>
            <p className={`text-[11px] font-semibold uppercase tracking-wider ${group.tone}`}>
              {group.title} ({group.items.length})
            </p>
            <ul className="mt-1 space-y-0.5 text-xs text-ink-900">
              {group.items.slice(0, 12).map((item, index) => (
                <li key={index} className="truncate" title={item}>
                  {item}
                </li>
              ))}
              {group.items.length > 12 && <li className="text-ink-400">y {group.items.length - 12} más</li>}
            </ul>
          </div>
        ))}
    </div>
  );
}
