import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { clampPanelWidth, MAX_WINDOW_SHARE, PANEL_WIDTHS, usePanelWidths, type SidePanelId } from './panelWidths';

/** Cuánto cambia el ancho con cada flecha del teclado. */
const KEY_STEP = 16;

interface SidePanelProps {
  panel: SidePanelId;
  /** El lado que da al lienzo: ese es el borde que se arrastra. */
  edge: 'left' | 'right';
  /** Nombre del borde para lectores de pantalla. */
  label: string;
  className?: string;
  children: ReactNode;
}

/** Columna lateral del editor: su borde con el lienzo se arrastra para darle más o menos ancho. */
export function SidePanel({ panel, edge, label, className = '', children }: SidePanelProps) {
  const width = usePanelWidths((state) => state.widths[panel]);
  return (
    // El tope en vw es por si la ventana se achica después de haber elegido el ancho.
    <div className={`relative h-full shrink-0 ${className}`} style={{ width: `min(${width}px, ${MAX_WINDOW_SHARE * 100}vw)` }}>
      {children}
      <ResizeEdge panel={panel} edge={edge} label={label} width={width} />
    </div>
  );
}

function ResizeEdge({ panel, edge, label, width }: Pick<SidePanelProps, 'panel' | 'edge' | 'label'> & { width: number }) {
  const { initial, min, max } = PANEL_WIDTHS[panel];
  const setWidth = usePanelWidths((state) => state.setWidth);
  const drag = useRef<{ x: number; width: number } | null>(null);
  /** Hacia dónde crece el panel: el de la izquierda, al llevar su borde a la derecha; el otro, al revés. */
  const direction = edge === 'right' ? 1 : -1;
  const shownWidth = () => clampPanelWidth(panel, width, window.innerWidth);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, width: shownWidth() };
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    // Que la flecha no mueva además la figura seleccionada.
    event.stopPropagation();
    setWidth(panel, shownWidth() + (event.key === 'ArrowRight' ? KEY_STEP : -KEY_STEP) * direction);
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title="Arrastra para cambiar el ancho. Doble clic para volver al inicial."
      onPointerDown={startDrag}
      // Sin esto, arrastrar selecciona el texto del panel, y el siguiente arrastre movería ese texto en vez del borde.
      onMouseDown={(event) => event.preventDefault()}
      onPointerMove={(event) => drag.current && setWidth(panel, drag.current.width + (event.clientX - drag.current.x) * direction)}
      onLostPointerCapture={() => (drag.current = null)}
      onDoubleClick={() => setWidth(panel, initial)}
      onKeyDown={onKeyDown}
      // Casi todo queda del lado del lienzo, para no estorbar a la barra de desplazamiento del panel.
      className={`absolute inset-y-0 z-20 w-2.5 cursor-ew-resize touch-none outline-none select-none after:absolute after:inset-y-0 after:w-0.5 after:bg-accent after:opacity-0 after:transition-opacity hover:after:opacity-100 focus-visible:after:opacity-100 active:after:opacity-100 ${
        edge === 'right' ? '-right-2 after:left-0.5' : '-left-2 after:right-0.5'
      }`}
    />
  );
}
