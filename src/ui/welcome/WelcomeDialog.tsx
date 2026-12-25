import { faArrowRight, faFolderPlus, faPenRuler, type IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useCallback, useRef, useState } from 'react';
import { usePersistenceStore } from '@/core/persistence/persistenceStore';
import { openScratchCanvas } from '@/core/persistence/scratchCanvas';
import { useDiagramStore } from '@/core/store/diagramStore';
import { Logo } from '@/ui/brand/Logo';
import { useDialogBehavior } from '@/ui/dialogs/useDialogBehavior';
import { pickTrazoFile } from '@/ui/files/pickTrazoFile';
import { useUiStore } from '@/ui/uiStore';

const ui = () => useUiStore.getState();

/**
 * Lo primero que se ve al cargar la app: un proyecto o directo al lienzo. Nada obliga a
 * elegir; al cerrarla queda lo que hay detrás (el último diagrama o un lienzo rápido).
 */
export function WelcomeDialog() {
  const isOpen = useUiStore((state) => state.welcomeOpen);
  const diagram = useDiagramStore((state) => state.diagram);
  // Solo hay algo que retomar si lo abierto está guardado: un lienzo rápido recién creado no.
  const canContinue = usePersistenceStore((state) => state.summaries.some((summary) => summary.id === diagram?.id));
  const dialogRef = useRef<HTMLDivElement>(null);
  const [importProblem, setImportProblem] = useState<string | null>(null);
  const close = useCallback(() => ui().setWelcomeOpen(false), []);
  useDialogBehavior(isOpen, dialogRef, close);
  if (!isOpen) return null;

  const closeAnd = (action: () => void) => () => {
    close();
    action();
  };

  function importFile() {
    pickTrazoFile(({ ok, message }) => {
      setImportProblem(ok ? null : message);
      if (!ok) return;
      close();
      ui().showNotice(message);
    });
  }

  return (
    <div className="motion-backdrop fixed inset-0 z-50 flex overflow-y-auto bg-black/40 p-4 backdrop-blur-[2px]" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="welcome-title" tabIndex={-1} className="m-auto w-full max-w-xl rounded-2xl border border-line bg-surface p-6 shadow-panel outline-none sm:p-8">
        <div className="flex flex-col items-center text-center">
          <Logo size={64} />
          <p className="mt-3 text-sm font-medium text-ink-600">Trazo Diagram</p>
          <h2 id="welcome-title" className="mt-1 text-2xl font-semibold tracking-tight text-ink-900">¿Qué quieres crear?</h2>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Choice icon={faPenRuler} title="Ir directo al lienzo" text="Dibuja de una vez. No se guarda, a menos que tú lo pidas." onClick={closeAnd(openScratchCanvas)} />
          <Choice icon={faFolderPlus} title="Un proyecto" text="Varios diagramas de un mismo sistema, guardados en este navegador." onClick={closeAnd(() => ui().setProjectOpen(true))} />
        </div>

        <div className="mt-5 flex flex-col gap-1 border-t border-line pt-4">
          {canContinue && <Shortcut label={`Continuar con «${diagram?.name || 'Sin título'}»`} onClick={close} />}
          <Shortcut label="Elegir un tipo de diagrama, uno guardado o un ejemplo" onClick={closeAnd(() => ui().setGalleryOpen(true))} />
          <Shortcut label="Importar un proyecto o diagrama" onClick={importFile} />
          {importProblem && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-ink-900">{importProblem}</p>}
        </div>
      </div>
    </div>
  );
}

function Choice({ icon, title, text, onClick }: { icon: IconDefinition; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group flex flex-col items-start gap-3 rounded-xl border border-line bg-surface p-4 text-left hover:border-accent/50 hover:bg-raised focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none">
      <span className="flex size-10 items-center justify-center rounded-lg bg-accent-soft text-accent"><FontAwesomeIcon icon={icon} /></span>
      <span>
        <span className="block text-sm font-semibold text-ink-900 group-hover:text-accent">{title}</span>
        <span className="mt-1 block text-xs leading-relaxed text-ink-600">{text}</span>
      </span>
    </button>
  );
}

function Shortcut({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-9 items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm text-ink-600 hover:bg-raised hover:text-accent focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none">
      <span className="min-w-0 truncate">{label}</span>
      <FontAwesomeIcon icon={faArrowRight} className="shrink-0 text-xs" />
    </button>
  );
}
