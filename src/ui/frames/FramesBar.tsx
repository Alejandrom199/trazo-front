import { faCodeCompare, faPause, faPlay, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useMemo, useRef } from 'react';
import { DIFFERENCE_COLORS } from '@/canvas/adapters';
import { compareWithPrevious, type DifferenceMark, type FrameComparison } from '@/canvas/canvasFrames';
import { goToFrame, pauseFrames, playFrames, showsDifferences, SPEEDS, useFramePlayerStore } from '@/canvas/framePlayer';
import { activeFrame, addFrame, nodeName, type Diagram, type DiagramFrame, type DiagramNode } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useUiStore } from '@/ui/uiStore';

/** Con cuadros, sobre la barra de herramientas: qué se cuenta en el que se ve, y con qué recorrerlos. */
export function FramesBar() {
  const diagram = useDiagramStore((state) => state.diagram);
  const frame = diagram && activeFrame(diagram);
  if (!diagram || !frame) return null;
  return (
    <section aria-label="Cuadros" className="glass-panel pointer-events-auto relative w-full max-w-xl rounded-xl">
      <FrameCaption diagram={diagram} frame={frame} />
      <FramePlayer diagram={diagram} />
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

const BUTTON = 'flex size-10 shrink-0 items-center justify-center rounded-lg text-[13px] transition-colors';
const IDLE = 'text-ink-600 hover:bg-raised hover:text-ink-900';

function FramePlayer({ diagram }: { diagram: Diagram }) {
  const { speed, setSpeed, differences, setDifferences } = useFramePlayerStore();
  const isPlaying = useFramePlayerStore((state) => state.playingId === diagram.id);
  const isComparing = showsDifferences(diagram, differences);
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!;
  const playLabel = isPlaying ? 'Pausar' : 'Reproducir';
  return (
    <div className="flex items-center gap-1 p-1">
      <button type="button" aria-label={playLabel} title={`${playLabel} los cuadros`} onClick={isPlaying ? pauseFrames : playFrames} className={`${BUTTON} bg-accent text-white hover:opacity-90`}>
        <FontAwesomeIcon icon={isPlaying ? faPause : faPlay} />
      </button>
      <ol className="flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 py-0.5">
        {diagram.frames.map((frame, index) => (
          <FrameChip key={frame.id} frame={frame} index={index} />
        ))}
      </ol>
      <button type="button" aria-label="Agregar cuadro" title="Agregar un cuadro igual a este" onClick={() => useDiagramStore.getState().applyChange(addFrame)} className={`${BUTTON} ${IDLE}`}>
        <FontAwesomeIcon icon={faPlus} />
      </button>
      <button
        type="button"
        aria-label="Marcar diferencias"
        aria-pressed={isComparing}
        title="Marcar lo que cambia frente al cuadro anterior"
        onClick={() => setDifferences(diagram.id, !isComparing)}
        className={`${BUTTON} ${isComparing ? 'bg-accent-soft text-accent' : IDLE}`}
      >
        <FontAwesomeIcon icon={faCodeCompare} />
      </button>
      <button type="button" aria-label={`Velocidad: ${speed}×`} title={`Velocidad: ${speed}×. Clic para ${nextSpeed}×`} onClick={() => setSpeed(nextSpeed)} className={`${BUTTON} ${IDLE} text-xs font-semibold tabular-nums`}>
        {speed}×
      </button>
    </div>
  );
}

function FrameChip({ frame, index }: { frame: DiagramFrame; index: number }) {
  const isShown = frame.content === null;
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (isShown) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [isShown]);
  return (
    <li ref={ref} className="shrink-0">
      <button
        type="button"
        aria-current={isShown ? 'step' : undefined}
        title={frame.note || frame.name}
        onClick={() => {
          pauseFrames();
          goToFrame(frame.id);
        }}
        className={`flex h-9 max-w-40 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${isShown ? 'bg-accent-soft text-accent' : IDLE}`}
      >
        <span className="tabular-nums opacity-60">{index + 1}</span>
        <span className="truncate">{frame.name}</span>
      </button>
    </li>
  );
}
