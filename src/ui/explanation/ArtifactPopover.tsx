import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ArtifactDefinition } from '@/core/model';
import { diagramRegistry, originOf } from '@/core/registry';
import { navigate } from '@/ui/navigation/route';
import { useUiStore } from '@/ui/uiStore';
import { ArtifactExplanation } from './ArtifactExplanation';

/** Rectángulo en pantalla junto al que se abre el popup (DOMRect lo cumple). */
export interface PopoverAnchor {
  left: number;
  top: number;
  right: number;
}

interface ArtifactPopoverProps {
  artifact: ArtifactDefinition;
  anchor: PopoverAnchor;
  /** Pie con la indicación de qué hacer a continuación. */
  footer: string;
  /**
   * Clics que NO deben cerrar el popup aunque caigan fuera de él: los gestiona
   * quien lo abrió (p. ej. un clic en otro artefacto de la paleta cambia de popup).
   */
  keepOpenOn?: (target: HTMLElement) => boolean;
  onClose: () => void;
}

/** Separación con el elemento, ancho del popup y margen mínimo con el borde de la ventana. */
const GAP = 24;
const WIDTH = 320;
const VIEWPORT_MARGIN = 12;

/**
 * Vista rápida de un artefacto de la paleta o del menú del lienzo: qué es, por
 * qué se usa y cuándo usarlo, en breve. No edita nada (eso es del inspector);
 * para el detalle lleva a su ficha completa o a Aprender. Se abre a la derecha
 * del elemento (o a la izquierda si no cabe) y nunca se sale de la ventana. Se
 * cierra con Escape, con la ✕ o al hacer clic fuera.
 */
export function ArtifactPopover({ artifact, anchor, footer, keepOpenOn, onClose }: ArtifactPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: anchor.right + GAP, top: anchor.top - 4 });

  useLayoutEffect(() => {
    const height = ref.current?.offsetHeight ?? 0;
    const fitsRight = anchor.right + GAP + WIDTH <= window.innerWidth - VIEWPORT_MARGIN;
    const left = fitsRight ? anchor.right + GAP : Math.max(VIEWPORT_MARGIN, anchor.left - GAP - WIDTH);
    const maxTop = window.innerHeight - height - VIEWPORT_MARGIN;
    setPosition({ left, top: Math.max(VIEWPORT_MARGIN, Math.min(anchor.top - 4, maxTop)) });
  }, [anchor, artifact]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      if (!ref.current?.contains(target) && !keepOpenOn?.(target)) onClose();
    };
    // Fase de captura: el lienzo de React Flow detiene la propagación de sus clics,
    // así que escuchando en burbuja un clic en el lienzo no cerraría el popup.
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('pointerdown', closeOnOutsideClick, true);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('pointerdown', closeOnOutsideClick, true);
    };
  }, [onClose, keepOpenOn]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-labelledby="artifact-popover-title"
      className="fixed z-50 flex max-h-[calc(100vh-24px)] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-panel"
      style={{ ...position, width: WIDTH }}
    >
      <header className="flex items-start gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <span className="inline-block rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-400">
            {artifact.category}
          </span>
          <h3 id="artifact-popover-title" className="mt-1 text-base font-semibold text-ink-900">
            {artifact.name}
          </h3>
          {artifact.umlName && (
            <p className="text-xs text-ink-400">
              Nombre UML: <span className="text-ink-600">{artifact.umlName}</span>
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="-mr-1.5 flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-400 hover:bg-canvas hover:text-ink-900"
        >
          <FontAwesomeIcon icon={faXmark} className="text-sm" />
        </button>
      </header>

      <div className="overflow-y-auto px-4 py-4">
        <ArtifactExplanation definition={artifact} definitionsByType={new Map()} onOpenRelated={() => undefined} variant="brief" />
        <div className="mt-4 flex gap-4">
          <button
            type="button"
            onClick={() => {
              useUiStore.getState().setPinnedExplanation(artifact.type);
              useUiStore.getState().showElement('explanation');
              onClose();
            }}
            className="text-sm font-medium text-accent hover:underline"
          >
            Abrir la ficha completa
          </button>
          <button
            type="button"
            onClick={() => {
              // Una herramienta tomada de otro diagrama se aprende en la guía de ese diagrama.
              const { diagramType, artifactType } = originOf(diagramRegistry.get(artifact.diagramType), artifact.type);
              navigate({ page: 'learn-diagram', diagramType, artifactType });
              onClose();
            }}
            className="text-sm font-medium text-accent hover:underline"
          >
            Ver en Aprender
          </button>
        </div>
      </div>

      <footer className="border-t border-line bg-canvas px-4 py-2.5 text-[11px] text-ink-400">{footer}</footer>
    </div>
  );
}
