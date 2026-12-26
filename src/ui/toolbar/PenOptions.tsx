import { faEraser, faHighlighter, faPen, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { ReactNode } from 'react';
import { useCanvasInteractionStore } from '@/canvas/canvasInteractionStore';
import { erasableDrawings } from '@/canvas/drawingActions';
import { usePenStore, type PenTip } from '@/canvas/penStore';
import { useDiagramStore } from '@/core/store/diagramStore';
import { lineStroke } from '@/diagrams/free/properties';

const TIPS: { id: PenTip; label: string; icon: typeof faPen; widths: { label: string; value: number }[] }[] = [
  { id: 'pen', label: 'Pluma', icon: faPen, widths: [{ label: 'Fino', value: 2 }, { label: 'Medio', value: 3 }, { label: 'Grueso', value: 6 }] },
  { id: 'marker', label: 'Marcador', icon: faHighlighter, widths: [{ label: 'Fino', value: 12 }, { label: 'Medio', value: 20 }, { label: 'Grueso', value: 32 }] },
];

/** Alto con el que se dibuja cada grosor en su botón: solo tienen que distinguirse. */
const WIDTH_SAMPLES = [2, 4, 8];

/** Con la pluma o el borrador, sobre la barra de herramientas: punta, color y grosor de lo que se va a dibujar, o borrar. */
export function PenOptions() {
  const { tool, setTool } = useCanvasInteractionStore();
  const { tip, styles, setTip, setStyle } = usePenStore();
  if (tool !== 'pen' && tool !== 'eraser') return null;
  const erasing = tool === 'eraser';
  const style = styles[tip];
  const { widths } = TIPS.find((option) => option.id === tip)!;

  return (
    <div role="group" aria-label="Opciones de dibujo" className="glass-panel pointer-events-auto relative flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl px-2 py-1">
      <Choices label="Punta">
        {TIPS.map(({ id, label, icon }) => (
          <Choice key={id} label={label} chosen={!erasing && tip === id} onChoose={() => { setTip(id); setTool('pen'); }}>
            <FontAwesomeIcon icon={icon} className="text-[13px]" />
          </Choice>
        ))}
        <Choice label="Borrador" hint="Borrador (E): quita los trazos por los que pasas; las figuras no se tocan" chosen={erasing} onChoose={() => setTool('eraser')}>
          <FontAwesomeIcon icon={faEraser} className="text-[13px]" />
        </Choice>
      </Choices>
      {erasing ? (
        <EraseAll />
      ) : (
        <>
          <Choices label="Color">
            {lineStroke.options.map(({ value, label, swatch }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={style.stroke === value}
                aria-label={label}
                title={label}
                onClick={() => setStyle({ stroke: value })}
                className="group flex h-9 w-7 items-center justify-center"
              >
                <span
                  className={`size-5 rounded-full border border-ink-400/50 transition-shadow ${
                    style.stroke === value ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'group-hover:ring-2 group-hover:ring-accent/30'
                  }`}
                  style={{ background: swatch }}
                />
              </button>
            ))}
          </Choices>
          <Choices label="Grosor">
            {widths.map(({ label, value }, index) => (
              <Choice key={value} label={label} chosen={style.strokeWidth === value} onChoose={() => setStyle({ strokeWidth: value })}>
                <span className="w-5 rounded-full bg-current" style={{ height: WIDTH_SAMPLES[index] }} />
              </Choice>
            ))}
          </Choices>
        </>
      )}
    </div>
  );
}

/** Quita de una vez todo lo dibujado a mano; se puede deshacer. */
function EraseAll() {
  const diagram = useDiagramStore((state) => state.diagram);
  const drawings = diagram ? erasableDrawings(diagram) : [];
  return (
    <button
      type="button"
      disabled={drawings.length === 0}
      onClick={() => useDiagramStore.getState().removeElements({ nodeIds: drawings.map((node) => node.id), edgeIds: [] })}
      className="flex h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-ink-600 transition-colors enabled:hover:bg-danger-soft enabled:hover:text-danger disabled:opacity-40"
    >
      <FontAwesomeIcon icon={faTrashCan} /> Borrar todos los trazos
    </button>
  );
}

function Choices({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-0.5">
      {children}
    </div>
  );
}

function Choice({ label, hint = label, chosen, onChoose, children }: { label: string; hint?: string; chosen: boolean; onChoose: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={chosen}
      aria-label={label}
      title={hint}
      onClick={onChoose}
      className={`flex size-9 items-center justify-center rounded-lg transition-colors ${chosen ? 'bg-accent-soft text-accent' : 'text-ink-600 hover:bg-raised hover:text-ink-900'}`}
    >
      {children}
    </button>
  );
}
