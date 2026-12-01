import { faArrowDown, faArrowRight, faChevronDown, faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useReactFlow } from '@xyflow/react';
import { useEffect, useRef, useState } from 'react';
import { useActiveModule } from '@/canvas/useActiveModule';
import type { LayoutDirection } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { autoLayoutWithModule, canAutoLayout } from '@/diagrams/shared/autoLayoutModule';

const DIRECTIONS: { value: LayoutDirection; label: string; icon: typeof faArrowDown }[] = [
  { value: 'TB', label: 'De arriba abajo', icon: faArrowDown },
  { value: 'LR', label: 'De izquierda a derecha', icon: faArrowRight },
];

/**
 * «Ordenar»: acomoda el diagrama solo, en capas que siguen las flechas, sin
 * cambiar nada más que la geometría. Es un paso de deshacer (Ctrl+Z lo revierte).
 * Secuencia y tiempos tienen ejes fijos y no lo ofrecen.
 */
export function AutoLayoutControl() {
  const module = useActiveModule();
  const hasNodes = useDiagramStore((state) => (state.diagram?.nodes.length ?? 0) > 1);
  const { fitView } = useReactFlow();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', close, true);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('pointerdown', close, true);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  if (!module || !canAutoLayout(module)) return null;
  const preferred = module.autoLayout || 'TB';

  const run = (direction: LayoutDirection) => {
    useDiagramStore.getState().applyChange((diagram) => autoLayoutWithModule(diagram, module, direction));
    setOpen(false);
    // Espera a que el lienzo pinte las posiciones nuevas antes de encuadrar.
    requestAnimationFrame(() => requestAnimationFrame(() => void fitView({ padding: 0.2, duration: 300 })));
  };

  return (
    <div ref={ref} className="relative flex items-center">
      <button
        type="button"
        disabled={!hasNodes}
        title="Ordenar el diagrama automáticamente (se deshace con Ctrl+Z)"
        aria-label="Ordenar el diagrama automáticamente"
        onClick={() => run(preferred)}
        className="flex h-11 min-w-11 items-center gap-2 rounded-l-md px-2 text-xs text-ink-600 hover:bg-raised hover:text-ink-900 disabled:opacity-45"
      >
        <FontAwesomeIcon icon={faWandMagicSparkles} className="text-[12px]" />
        <span className="hidden xl:inline">Ordenar</span>
      </button>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Sentido del orden"
        disabled={!hasNodes}
        onClick={() => setOpen(!open)}
        className="flex h-11 items-center rounded-r-md px-1.5 text-ink-600 hover:bg-raised hover:text-ink-900 disabled:opacity-45"
      >
        <FontAwesomeIcon icon={faChevronDown} className="text-[9px]" />
      </button>
      {open && (
        <div role="menu" aria-label="Ordenar" className="absolute right-0 bottom-full z-30 mb-2 w-64 rounded-lg border border-line bg-surface p-2 shadow-panel">
          <p className="px-2 pt-1 pb-2 text-[11px] leading-relaxed text-ink-600">
            Acomoda los elementos en capas siguiendo las flechas. Respeta contenedores, carriles y lo bloqueado. Ctrl+Z lo deshace.
          </p>
          {DIRECTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitem"
              onClick={() => run(option.value)}
              className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-xs text-ink-900 hover:bg-raised"
            >
              <FontAwesomeIcon icon={option.icon} className="w-3 text-ink-400" />
              {option.label}
              {option.value === preferred && <span className="ml-auto text-[10px] text-ink-400">por defecto</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
