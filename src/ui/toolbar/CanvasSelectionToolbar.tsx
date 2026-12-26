import { faArrowPointer, faCompress, faDrawPolygon, faHand, faMagnifyingGlassMinus, faMagnifyingGlassPlus, faPen, faShapes } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useReactFlow } from '@xyflow/react';
import { useEffect } from 'react';
import { useCanvasInteractionStore, type CanvasTool } from '@/canvas/canvasInteractionStore';
import { useDiagramStore } from '@/core/store/diagramStore';
import { isTypingTarget } from '@/core/utils/typingTarget';
import { useUiStore } from '@/ui/uiStore';

const TOOLS: { id: CanvasTool; label: string; key: string; help: string; icon: typeof faArrowPointer }[] = [
  { id: 'hand', label: 'Mano', key: 'H', help: 'Mano (H): solo para moverte por el lienzo, sin seleccionar nada', icon: faHand },
  { id: 'pointer', label: 'Puntero', key: 'V', help: 'Puntero (V): clic para seleccionar, arrastra para mover; sobre el fondo, un recuadro selecciona. Alt + arrastrar desplaza el lienzo', icon: faArrowPointer },
  { id: 'lasso', label: 'Lazo', key: 'L', help: 'Lazo (L): encierra a mano alzada lo que quieres seleccionar (Shift suma)', icon: faDrawPolygon },
  { id: 'pen', label: 'Pluma', key: 'P', help: 'Pluma (P): dibuja a mano alzada, con pluma o marcador', icon: faPen },
];

/**
 * Herramientas del lienzo: mano, puntero, lazo de selección y pluma (también con H, V, L y P).
 * La tecla A muestra u oculta los artefactos (ver ArtifactsToggle). Alt + arrastrar
 * desplaza el lienzo con cualquiera.
 */
export function CanvasSelectionToolbar({ embedded = false }: { embedded?: boolean }) {
  const tool = useCanvasInteractionStore((state) => state.tool);
  const setTool = useCanvasInteractionStore((state) => state.setTool);
  const selected = useDiagramStore((state) => state.selection.nodeIds.length + state.selection.edgeIds.length);
  useToolShortcuts(setTool, toggleArtifacts);

  return (
    <div className={embedded ? 'flex items-center gap-1' : 'glass-panel relative flex items-center gap-1 rounded-xl p-1'}>
      {TOOLS.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-label={item.label}
          aria-pressed={tool === item.id}
          aria-keyshortcuts={item.key}
          title={item.help}
          onClick={() => setTool(item.id)}
          className={`flex size-11 items-center justify-center rounded-lg text-[13px] transition-colors ${
            tool === item.id ? 'bg-accent-soft text-accent' : 'text-ink-600 hover:bg-raised hover:text-ink-900'
          }`}
        >
          <FontAwesomeIcon icon={item.icon} />
        </button>
      ))}
      {selected > 1 && (
        <span className="mx-1 border-l border-line pl-3 pr-2 text-xs text-ink-600" aria-live="polite">
          {selected} seleccionados
        </span>
      )}
    </div>
  );
}

/** Botón propio, al final de la fila de herramientas: muestra u oculta la tira de artefactos (también con A). */
export function ArtifactsToggle() {
  const visible = useUiStore((state) => state.artifactToolsVisible);
  return (
    <button
      type="button"
      aria-label="Artefactos"
      aria-pressed={visible}
      aria-keyshortcuts="A"
      title={visible ? 'Ocultar artefactos (A)' : 'Mostrar artefactos (A)'}
      onClick={toggleArtifacts}
      className={`glass-panel relative flex h-11 min-w-11 items-center gap-2 rounded-xl px-3 text-[13px] transition-colors sm:px-3.5 ${
        visible ? 'text-accent' : 'text-ink-600 hover:text-ink-900'
      }`}
    >
      <FontAwesomeIcon icon={faShapes} />
      <span className="hidden sm:inline">Artefactos</span>
    </button>
  );
}

export function ZoomControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const item = (label: string, icon: typeof faCompress, onClick: () => void) => (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="flex size-11 items-center justify-center rounded-lg text-ink-600 hover:bg-raised hover:text-ink-900">
      <FontAwesomeIcon icon={icon} />
    </button>
  );
  return (
    <>
      {item('Alejar', faMagnifyingGlassMinus, () => zoomOut())}
      {item('Acercar', faMagnifyingGlassPlus, () => zoomIn())}
      {item('Ver todo', faCompress, () => fitView({ padding: 0.2 }))}
    </>
  );
}

function toggleArtifacts() {
  const { artifactToolsVisible, setArtifactToolsVisible } = useUiStore.getState();
  setArtifactToolsVisible(!artifactToolsVisible);
}

/** H, V, L y P cambian de herramienta y A muestra u oculta los artefactos, salvo mientras se escribe en un campo. */
function useToolShortcuts(setTool: (tool: CanvasTool) => void, toggleArtifacts: () => void) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (isTypingTarget(target)) return;
      if (event.key.toUpperCase() === 'A') return toggleArtifacts();
      const item = TOOLS.find((candidate) => candidate.key === event.key.toUpperCase());
      if (item) setTool(item.id);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setTool, toggleArtifacts]);
}
