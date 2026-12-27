import { faArrowUpRightFromSquare, faChevronLeft, faChevronRight, faListOl, faPause, faPlay } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useMemo, useRef, useState } from 'react';
import { readingTime } from '@/canvas/framePlayer';
import type { Template } from '@/core/model';
import { exampleFor, isStepDone, pendingAt, type DiagramModule, type HowToPath, type HowToStep } from '@/core/registry';
import { ArtifactFigure } from '@/ui/artifacts/ArtifactFigure';
import { EdgeFigure } from '@/ui/artifacts/EdgeFigure';
import { TemplatePreview } from '@/ui/templates/TemplatePreview';

interface HowToDrawProps {
  module: DiagramModule;
  /** Abre el ejemplo en el editor con los pasos encendidos. */
  onFollowExample: (template: Template, pathId: string) => void;
  /** Lo mismo desde un lienzo en blanco. */
  onStart: (pathId: string) => void;
}

/** «Cómo dibujarlo»: un ejemplo que se arma paso a paso, con qué se dibuja en cada uno y por qué. */
export function HowToDraw({ module, onFollowExample, onStart }: HowToDrawProps) {
  const paths = module.howTo?.paths ?? [];
  const [pathId, setPathId] = useState(paths[0]?.id);
  const path = paths.find((candidate) => candidate.id === pathId) ?? paths[0];
  const example = path && exampleFor(module, path);
  if (!path || !example) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 text-sm">
        <p className="min-w-0 flex-1 text-ink-600">
          Ejemplo: <span className="font-medium text-ink-900">{example.name}</span>
        </p>
        {paths.length > 1 && (
          <select aria-label="Qué quieres dibujar" value={path.id} onChange={(event) => setPathId(event.target.value)} className="h-9 rounded-md border border-line bg-surface px-2 text-sm text-ink-900">
            {paths.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>
      {/* key: otro camino es otro ejemplo, y se cuenta desde el principio. */}
      <Steps key={path.id} module={module} path={path} example={example} />
      <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
        <button type="button" onClick={() => onStart(path.id)} className="bg-brand flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium text-white hover:opacity-90">
          <FontAwesomeIcon icon={faListOl} className="text-xs" />
          Dibujar el mío con estos pasos
        </button>
        <button type="button" onClick={() => onFollowExample(example, path.id)} className="flex items-center gap-2 rounded-md border border-line px-3.5 py-2 text-sm text-ink-900 hover:bg-raised">
          <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" />
          Ver este ejemplo en el editor
        </button>
      </div>
    </div>
  );
}

/** El ejemplo terminado y, después, un cuadro por cada paso que tiene algo dibujado en él. */
function Steps({ module, path, example }: { module: DiagramModule; path: HowToPath; example: Template }) {
  const { diagram } = example;
  const steps = useMemo(() => path.steps.map((step, index) => ({ step, index })).filter(({ step }) => isStepDone(step, diagram)), [path, diagram]);
  const [slide, setSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const shown = slide === 0 ? undefined : steps[slide - 1];
  const isLast = slide === steps.length;
  const show = (next: number) => {
    setIsPlaying(false);
    setSlide(next);
  };

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setTimeout(() => (isLast ? setIsPlaying(false) : setSlide(slide + 1)), isLast ? 0 : readingTime(shown?.step.why ?? ''));
    return () => window.clearTimeout(timer);
  }, [isPlaying, isLast, slide, shown]);

  const presentation = useMemo(() => {
    if (!shown) return { pendingIds: new Set<string>(), currentIds: new Set<string>() };
    const pending = pendingAt(path, diagram, shown.index);
    const pendingIds = new Set([...pending.nodeIds, ...pending.edgeIds]);
    const isCurrent = ({ id, artifactType }: { id: string; artifactType: string }) => shown.step.artifactTypes.includes(artifactType) && !pendingIds.has(id);
    return { pendingIds, currentIds: new Set([...diagram.nodes, ...diagram.edges].filter(isCurrent).map(({ id }) => id)) };
  }, [shown, path, diagram]);

  const board = useRef<HTMLDivElement>(null);
  const size = useElementSize(board);

  return (
    <>
      <div ref={board} data-slide={slide} className="h-72 border-b border-line bg-board sm:h-96">
        {size && <TemplatePreview diagram={diagram} module={module} {...size} presentation={presentation} />}
      </div>
      <div className="flex flex-wrap items-center gap-1 border-b border-line p-2">
        <button
          type="button"
          aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
          title={isPlaying ? 'Pausar' : 'Reproducir los pasos'}
          onClick={() => {
            if (!isPlaying) setSlide(isLast ? 0 : slide + 1);
            setIsPlaying(!isPlaying);
          }}
          className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-[13px] text-white hover:opacity-90"
        >
          <FontAwesomeIcon icon={isPlaying ? faPause : faPlay} />
        </button>
        <button type="button" onClick={() => show(slide - 1)} disabled={slide === 0} className={STEP_BUTTON}>
          <FontAwesomeIcon icon={faChevronLeft} className="text-xs" /> Anterior
        </button>
        <button type="button" onClick={() => show(slide + 1)} disabled={isLast} className={STEP_BUTTON}>
          Siguiente <FontAwesomeIcon icon={faChevronRight} className="text-xs" />
        </button>
        <ol aria-label="Pasos para dibujarlo" className="flex min-w-0 flex-1 gap-1 overflow-x-auto max-sm:w-full max-sm:flex-none">
          {[undefined, ...steps].map((entry, index) => (
            <li key={index} className="shrink-0">
              <button
                type="button"
                aria-label={entry ? `Paso ${index}: ${entry.step.title}` : 'Diagrama terminado'}
                title={entry?.step.title ?? 'Diagrama terminado'}
                aria-current={index === slide ? 'step' : undefined}
                onClick={() => show(index)}
                className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-2.5 text-xs font-medium tabular-nums transition-colors ${index === slide ? 'bg-accent-soft text-accent' : 'text-ink-600 hover:bg-raised hover:text-ink-900'}`}
              >
                {index === 0 ? 'Terminado' : index}
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="min-h-36 px-4 py-4">
        <h3 aria-live="polite" className="text-lg font-semibold text-ink-900">
          {shown ? `${slide}. ${shown.step.title}` : 'Así queda'}
          {shown?.step.optional && <span className="ml-2 rounded-full bg-raised px-2 py-0.5 align-middle text-[11px] font-medium text-ink-600">Si hace falta</span>}
        </h3>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">{shown?.step.why ?? 'Con «Siguiente» se arma desde el principio, pieza por pieza, y ves por qué cada una va en su sitio.'}</p>
        {shown && <StepFigures module={module} step={shown.step} example={example} />}
      </div>
    </>
  );
}

const STEP_BUTTON = 'flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm text-ink-600 hover:bg-raised hover:text-ink-900 disabled:pointer-events-none disabled:opacity-35';
const FIGURE = { width: 44, height: 28 };

/** Las piezas de ese paso que usa el ejemplo, para reconocerlas en la paleta. */
function StepFigures({ module, step, example: { diagram } }: { module: DiagramModule; step: HowToStep; example: Template }) {
  const used = step.artifactTypes.filter((type) => isStepDone({ ...step, artifactTypes: [type] }, diagram));
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {used.map((type) => (
        <li key={type} className="flex h-11 items-center gap-2 rounded-lg bg-canvas px-3 text-xs font-medium text-ink-900">
          {module.nodeKinds[type] ? <ArtifactFigure kind={module.nodeKinds[type]} artifactType={type} box={FIGURE} /> : <EdgeFigure kind={module.edgeKinds[type]} box={FIGURE} />}
          {module.artifacts.find((artifact) => artifact.type === type)?.name}
        </li>
      ))}
    </ul>
  );
}

/** Lo que mide un elemento, también al cambiar de tamaño la ventana. */
function useElementSize(ref: React.RefObject<HTMLElement | null>): { width: number; height: number } | null {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
