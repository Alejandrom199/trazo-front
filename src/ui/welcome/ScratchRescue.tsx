import { faPenRuler } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { usePersistenceStore } from '@/core/persistence/persistenceStore';
import { keepLeftScratch } from '@/core/persistence/scratchCanvas';
import { useUiStore } from '@/ui/uiStore';

/** Al abrir otro diagrama con un lienzo rápido dibujado, se puede guardar todavía. */
export function ScratchRescue() {
  const left = usePersistenceStore((state) => state.leftScratch);
  if (!left) return null;
  const { name, nodes } = left;

  function keep() {
    useUiStore.getState().showNotice(keepLeftScratch() ? `«${name}» quedó en «Nuevo o abrir».` : 'No se pudo guardar: el almacenamiento del navegador está lleno o bloqueado.');
  }

  return (
    <aside role="status" aria-label="Lienzo sin guardar" className="pointer-events-auto absolute bottom-20 left-1/2 z-20 flex w-[min(30rem,calc(100%-1.5rem))] -translate-x-1/2 items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-panel">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent"><FontAwesomeIcon icon={faPenRuler} className="text-xs" /></span>
      <p className="min-w-0 flex-1 text-xs leading-relaxed text-ink-600">
        <span className="font-semibold text-ink-900">«{name}» no se guardó.</span> Tenía {nodes.length} {nodes.length === 1 ? 'elemento' : 'elementos'}.
      </p>
      <button type="button" onClick={keep} className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-brand">Guardarlo</button>
      <button type="button" onClick={() => usePersistenceStore.getState().setLeftScratch(null)} className="rounded-md px-2 py-1.5 text-xs font-medium text-ink-600 hover:bg-raised hover:text-ink-900">Descartar</button>
    </aside>
  );
}
