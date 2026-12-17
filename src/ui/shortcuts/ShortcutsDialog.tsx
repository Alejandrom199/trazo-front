import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useRef } from 'react';
import { useDialogBehavior } from '@/ui/dialogs/useDialogBehavior';
import { useUiStore } from '@/ui/uiStore';
import { SHORTCUT_GROUPS } from './shortcuts';

const setOpen = (open: boolean) => useUiStore.getState().setShortcutsOpen(open);

/** Si el foco está en un campo de texto, «?» se escribe en él: no abre la hoja. */
function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]') !== null;
}

/**
 * Hoja de atajos de teclado: se abre y se cierra con «?» (fuera de un campo de
 * texto) o desde la búsqueda. Muestra los de SHORTCUT_GROUPS.
 */
export function ShortcutsDialog() {
  const open = useUiStore((state) => state.shortcutsOpen);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== '?' || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
      event.preventDefault();
      setOpen(!useUiStore.getState().shortcutsOpen);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return open ? <Sheet /> : null;
}

function Sheet() {
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useDialogBehavior(true, ref, close);

  return (
    <div className="motion-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="shortcuts-title" tabIndex={-1} className="flex max-h-[min(40rem,92dvh)] w-full max-w-2xl flex-col rounded-xl border border-line bg-surface shadow-panel outline-none">
        <header className="flex items-center gap-3 border-b border-line px-5 py-4">
          <h2 id="shortcuts-title" className="flex-1 text-sm font-semibold text-ink-900">Atajos de teclado</h2>
          <button type="button" onClick={close} aria-label="Cerrar" className="flex size-9 items-center justify-center rounded-md text-ink-400 hover:bg-raised hover:text-ink-900">
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </header>
        <div className="grid gap-x-8 gap-y-5 overflow-y-auto px-5 py-4 sm:grid-cols-2">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} aria-labelledby={`shortcuts-${group.title}`}>
              <h3 id={`shortcuts-${group.title}`} className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-400">{group.title}</h3>
              <dl className="space-y-1.5">
                {group.shortcuts.map((shortcut) => (
                  <div key={shortcut.action} className="flex items-start gap-3">
                    <dt className="flex shrink-0 items-center gap-1 pt-px">
                      {shortcut.keys.map((key) => (
                        <kbd key={key} className="rounded border border-line bg-canvas px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap text-ink-600">{key}</kbd>
                      ))}
                    </dt>
                    <dd className="text-xs leading-relaxed text-ink-600">{shortcut.action}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
