import { faChevronLeft, faChevronRight, faCodeCompare, faFilm, faListOl, faPause, faPlay, faPlus, faStar, faXmark, type IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useMemo, useRef } from 'react';
import { DIFFERENCE_COLORS } from '@/canvas/adapters';
import { compareWithPrevious, type DifferenceMark, type FrameComparison } from '@/canvas/canvasFrames';
import { pauseFrames, playSlides, showsDifferences, SPEEDS, useFramePlayerStore } from '@/canvas/framePlayer';
import { closeFrameStrip, frameStripOf, openFrameStrip, slidesOf, toggleSteps, useFrameStripStore, type FrameStrip } from '@/canvas/frameStrip';
import { useActiveModule } from '@/canvas/useActiveModule';
import { activeFrame, addFrame, cleanFrame, nodeName, type Diagram, type DiagramFrame, type DiagramNode } from '@/core/model';
import { isStepDone, type DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { HowToCaption } from '@/ui/howTo/HowToCaption';
import { useUiStore } from '@/ui/uiStore';

/**
 * Botón compacto para abrir los cuadros o «Ver cómo se hace». Cuando la tira está cerrada
 * vive en la misma fila que la navegación del proyecto (sin añadir un tercer piso).
 */
export function FramesBarToggle() {
  const diagram = useDiagramStore((state) => state.diagram);
  const module = useActiveModule();
  const strip = frameStripOf(diagram, module, useFrameStripStore());
  if (!diagram || !module || strip.isOpen || (diagram.frames.length === 0 && !module.howTo)) return null;
  const count = diagram.frames.length;
  const label = count > 0 ? `Ver los ${count} cuadros` : 'Ver cómo se hace';
  return (
    <button
      type="button"
      aria-label={label}
      title={count > 0 ? `${label} (este es el cuadro limpio)` : 'Ver cómo se hace paso a paso (el diagrama no cambia)'}
      onClick={() => openFrameStrip(diagram, module)}
      className="pointer-events-auto flex h-8 shrink-0 items-center justify-center gap-1 rounded-lg border border-line bg-surface/95 px-2 text-xs font-medium text-ink-600 shadow-sm backdrop-blur-sm transition-colors hover:text-accent"
    >
      <FontAwesomeIcon icon={count > 0 ? faFilm : faListOl} className="text-[11px]" />
      {count > 0 && <span className="text-[10px] font-semibold tabular-nums">{count}</span>}
    </button>
  );
}

/**
 * Sobre la barra de herramientas. Encendida, muestra qué se cuenta en el cuadro actual y con qué recorrerlos.
 */
export function FramesBar() {
  const diagram = useDiagramStore((state) => state.diagram);
  const module = useActiveModule();
  const strip = frameStripOf(diagram, module, useFrameStripStore());
  if (!diagram || !module || !strip.isOpen || (diagram.frames.length === 0 && !module.howTo)) return null;
  const frame = activeFrame(diagram);
  return (
    <section aria-label="Cuadros" className="glass-panel pointer-events-auto relative w-full max-w-2xl rounded-xl">
      {strip.steps ? <HowToCaption diagram={diagram} module={module} {...strip.steps} /> : frame && <FrameCaption diagram={diagram} frame={frame} />}
      <FramePlayer diagram={diagram} module={module} strip={strip} />
    </section>
  );
}

function FrameCaption({ diagram, frame }: { diagram: Diagram; frame: DiagramFrame }) {
  // Con el panel abierto la nota ya se lee en él, y aquí le quitaría sitio.
  const panelOpen = useUiStore((state) => state.framesOpen);
  const isComparing = useFramePlayerStore((state) => showsDifferences(diagram, state.differences));
  const comparison = useMemo(() => (isComparing ? compareWithPrevious(diagram) : null), [diagram, isComparing]);
  if (panelOpen || (!frame.note && !comparison)) return null;
  return (
    <div className="space-y-1 border-b border-line/70 px-3.5 py-2 text-xs leading-relaxed text-ink-900">
      {frame.note && <p aria-live="polite">{frame.note}</p>}
      {comparison && <DifferencesLegend comparison={comparison} />}
    </div>
  );
}

const SAMPLE_BORDER: Record<DifferenceMark, string> = { added: 'solid', changed: 'dashed', removed: 'dotted' };

/** Cuántas figuras y flechas cambian desde el cuadro anterior, con la misma marca que llevan en el lienzo. */
function DifferencesLegend({ comparison: { diff, previousName, previous } }: { comparison: FrameComparison }) {
  const name = (node: DiagramNode) => nodeName(node, 'sin nombre');
  const nameOf = (nodes: readonly DiagramNode[]) => nodes.map(name).join(', ');
  const moved = diff.movedNodes.length;
  const entries: { mark: DifferenceMark; count: number; one: string; many: string; names: string }[] = [
    { mark: 'added', count: diff.addedNodes.length + diff.addedEdges.length, one: 'nuevo', many: 'nuevos', names: nameOf(diff.addedNodes) },
    { mark: 'changed', count: diff.changedNodes.length + diff.changedEdges.length, one: 'cambia', many: 'cambian', names: nameOf(diff.changedNodes.map(({ after }) => after)) },
    { mark: 'removed', count: diff.removedNodes.length + diff.removedEdges.length, one: 'se retira', many: 'se retiran', names: nameOf(previous.nodes.filter((node) => diff.removedNodes.includes(node))) },
  ];
  const present = entries.filter(({ count }) => count > 0);
  if (present.length === 0 && moved === 0) return <p className="text-ink-600">Todavía es igual a «{previousName}»: cambia algo y se marcará.</p>;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-ink-600">
      <span>Frente a «{previousName}»:</span>
      {present.map(({ mark, count, one, many, names }) => (
        <span key={mark} data-difference={mark} title={names || undefined} className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-[3px] border-2" style={{ borderColor: DIFFERENCE_COLORS[mark], borderStyle: SAMPLE_BORDER[mark] }} />
          {count} {count === 1 ? one : many}
        </span>
      ))}
      {moved > 0 && (
        <span title={nameOf(diff.movedNodes)}>
          {moved} {moved === 1 ? 'se mueve' : 'se mueven'}
        </span>
      )}
    </p>
  );
}

const BUTTON = 'flex size-10 shrink-0 items-center justify-center rounded-lg text-[13px] transition-colors disabled:pointer-events-none disabled:opacity-30';
const IDLE = 'text-ink-600 hover:bg-raised hover:text-ink-900';

function FramePlayer({ diagram, module, strip }: { diagram: Diagram; module: DiagramModule; strip: FrameStrip }) {
  const { speed, setSpeed, differences, setDifferences } = useFramePlayerStore();
  const isPlaying = useFramePlayerStore((state) => state.playingId === diagram.id);
  const isComparing = showsDifferences(diagram, differences);
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!;
  const playLabel = isPlaying ? 'Pausar' : 'Reproducir';
  const slides = slidesOf(diagram, strip);
  const hasFrames = diagram.frames.length > 0;
  const show = (index: number) => {
    pauseFrames();
    slides.show(index);
  };
  return (
    <div className="flex flex-wrap items-center gap-1 p-1">
      <button type="button" aria-label={playLabel} title={`${playLabel} los cuadros`} onClick={() => (isPlaying ? pauseFrames() : playSlides(slides))} className={`${BUTTON} bg-accent text-white hover:opacity-90`}>
        <FontAwesomeIcon icon={isPlaying ? faPause : faPlay} />
      </button>
      <IconButton label="Anterior" title="Cuadro anterior" icon={faChevronLeft} disabled={slides.index <= 0} onClick={() => show(slides.index - 1)} />
      <IconButton label="Siguiente" title="Cuadro siguiente" icon={faChevronRight} disabled={slides.index >= slides.count - 1} onClick={() => show(slides.index + 1)} />
      <ol className="flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 py-0.5 max-sm:order-last max-sm:w-full max-sm:flex-none">
        {strip.steps ? (
          <>
            <Chip name={activeFrame(diagram)?.name ?? 'Diagrama'} isClean={!hasFrames} isShown={strip.steps.index === null} onClick={() => show(0)} />
            {strip.steps.path.steps.map((step, index) => (
              <Chip key={step.title} number={index + 1} name={step.title} title={step.why} isShown={strip.steps!.index === index} isFaint={!isStepDone(step, diagram)} onClick={() => show(index + 1)} />
            ))}
          </>
        ) : (
          diagram.frames.map((frame, index) => (
            <Chip key={frame.id} number={index + 1} name={frame.name} title={frame.note} isClean={frame === cleanFrame(diagram)} isShown={frame.content === null} onClick={() => show(index)} />
          ))
        )}
      </ol>
      <span className="flex-1 sm:hidden" />
      {hasFrames && module.howTo && (
        <IconButton label="Cómo se hace" title={strip.steps ? 'Volver a los cuadros del diagrama' : 'Ver paso a paso cómo se dibuja este cuadro'} icon={faListOl} isPressed={strip.steps !== null} onClick={() => toggleSteps(diagram, module, strip.steps === null)} />
      )}
      {hasFrames && !strip.steps && (
        <>
          <IconButton label="Agregar cuadro" title="Agregar un cuadro igual a este" icon={faPlus} className="max-sm:hidden" onClick={() => useDiagramStore.getState().applyChange(addFrame)} />
          <IconButton label="Marcar diferencias" title="Marcar lo que cambia frente al cuadro anterior" icon={faCodeCompare} isPressed={isComparing} onClick={() => setDifferences(diagram.id, !isComparing)} />
        </>
      )}
      <button type="button" aria-label={`Velocidad: ${speed}×`} title={`Velocidad: ${speed}×. Clic para ${nextSpeed}×`} onClick={() => setSpeed(nextSpeed)} className={`${BUTTON} ${IDLE} text-xs font-semibold tabular-nums`}>
        {speed}×
      </button>
      <IconButton label="Apagar los cuadros" title="Volver a ver solo el diagrama limpio" icon={faXmark} onClick={() => closeFrameStrip(diagram)} />
    </div>
  );
}

interface IconButtonProps {
  label: string;
  title: string;
  icon: IconDefinition;
  onClick: () => void;
  disabled?: boolean;
  isPressed?: boolean;
  className?: string;
}

function IconButton({ label, title, icon, onClick, disabled, isPressed, className = '' }: IconButtonProps) {
  return (
    <button type="button" aria-label={label} title={title} aria-pressed={isPressed} disabled={disabled} onClick={onClick} className={`${BUTTON} ${isPressed ? 'bg-accent-soft text-accent' : IDLE} ${className}`}>
      <FontAwesomeIcon icon={icon} />
    </button>
  );
}

interface ChipProps {
  number?: number;
  name: string;
  title?: string;
  isShown: boolean;
  isClean?: boolean;
  /** Un paso que todavía no tiene nada dibujado. */
  isFaint?: boolean;
  onClick: () => void;
}

function Chip({ number, name, title, isShown, isClean = false, isFaint = false, onClick }: ChipProps) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (isShown) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [isShown]);
  return (
    <li ref={ref} className="shrink-0">
      <button
        type="button"
        aria-current={isShown ? 'step' : undefined}
        title={title || name}
        onClick={onClick}
        className={`flex h-9 max-w-44 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${isShown ? 'bg-accent-soft text-accent' : isFaint ? 'text-ink-400 hover:bg-raised hover:text-ink-900' : IDLE}`}
      >
        {number !== undefined && <span className="tabular-nums opacity-60">{number}</span>}
        <span className="truncate">{name}</span>
        {isClean && <FontAwesomeIcon icon={faStar} title="Cuadro limpio" className="text-[10px]" />}
      </button>
    </li>
  );
}
