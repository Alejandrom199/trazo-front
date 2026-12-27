import { create } from 'zustand';
import { activeFrameIndex, type Diagram } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { RETIRED_OPACITY, type FrameMotion } from './canvasFrames';

/** Pasar de un cuadro a otro, animando lo que cambia, y reproducirlos seguidos. */

export const SPEEDS = [0.5, 1, 2] as const;
export type PlaybackSpeed = (typeof SPEEDS)[number];

interface FramePlayerState {
  /** El paso de un cuadro a otro que se está animando. */
  motion: FrameMotion | null;
  /** Diagrama que se está reproduciendo. */
  playingId: string | null;
  speed: PlaybackSpeed;
  setSpeed: (speed: PlaybackSpeed) => void;
  /** Por diagrama, si se marcan las diferencias con el cuadro anterior; sin elegirlo, depende de cuántos cuadros haya. */
  differences: Readonly<Record<string, boolean>>;
  setDifferences: (diagramId: string, shown: boolean) => void;
}

export const useFramePlayerStore = create<FramePlayerState>()((set) => ({
  motion: null,
  playingId: null,
  speed: 1,
  setSpeed: (speed) => set({ speed }),
  differences: {},
  setDifferences: (diagramId, shown) => set((state) => ({ differences: { ...state.differences, [diagramId]: shown } })),
}));

/** Dos cuadros suelen ser un antes y un después, que se comparan; más de dos, una animación, donde las marcas estorban. */
export const showsDifferences = (diagram: Diagram, chosen: FramePlayerState['differences']): boolean => chosen[diagram.id] ?? diagram.frames.length === 2;

/** Lo que tarda en convertirse un cuadro en otro, a velocidad normal. */
const MOTION_MS = 700;
/** Lo que se queda quieto cada cuadro al reproducir, más lo que se tarda en leer su nota. */
const HOLD_MS = 900;
const READING_MS_PER_LETTER = 45;
const LONGEST_HOLD_MS = 7000;

const player = useFramePlayerStore;
const currentDiagram = () => useDiagramStore.getState().diagram;

/** Pasa a otro cuadro moviendo lo que cambia (o de golpe, si el sistema pide menos movimiento). */
export function goToFrame(frameId: string): void {
  const before = currentDiagram();
  if (!before) return;
  const isComparing = showsDifferences(before, player.getState().differences);
  useDiagramStore.getState().showFrame(frameId);
  const after = currentDiagram();
  if (!after || after === before) return;
  // Con las diferencias a la vista, lo retirado no desaparece ni aparece del todo: queda (o estaba) atenuado.
  const step = activeFrameIndex(after) - activeFrameIndex(before);
  animate(before, after, { leaveTo: isComparing && step === 1 ? RETIRED_OPACITY : 0, enterFrom: isComparing && step === -1 ? RETIRED_OPACITY : 0 });
}

let animation = 0;

function animate(before: Diagram, after: Diagram, ends: Pick<FrameMotion, 'enterFrom' | 'leaveTo'>): void {
  cancelAnimationFrame(animation);
  const setMotion = (motion: FrameMotion | null) => player.setState({ motion });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setMotion(null);
  const startedAt = performance.now();
  const duration = MOTION_MS / player.getState().speed;
  const draw = (now: number) => {
    const elapsed = Math.max(0, (now - startedAt) / duration);
    if (elapsed >= 1 || currentDiagram() !== after) return setMotion(null);
    setMotion({ before, after, progress: easeInOut(elapsed), ...ends });
    animation = requestAnimationFrame(draw);
  };
  draw(startedAt);
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

let timer: number | undefined;
/** El diagrama tal como lo dejó el último paso: si ya no es ese, alguien lo cambió y la reproducción se detiene. */
let expected: Diagram | null = null;

/** Cuánto se queda a la vista algo que se lee al reproducir. */
export const readingTime = (text: string): number => Math.min(LONGEST_HOLD_MS, HOLD_MS + text.length * READING_MS_PER_LETTER);

/** Lo que se recorre: los cuadros del diagrama o los pasos de «Cómo se hace». */
export interface Slides {
  count: number;
  show: (index: number) => void;
  /** Lo que se lee en cada uno: cuanto más largo, más se queda. */
  note: (index: number) => string;
}

/** Los reproduce desde el que se ve; desde el último, vuelve a empezar. */
export function playSlides({ index, ...slides }: Slides & { index: number }): void {
  const diagram = currentDiagram();
  if (!diagram || slides.count === 0) return;
  const store = useDiagramStore.getState();
  store.startEditing(null);
  store.setSelection({ nodeIds: [], edgeIds: [] });
  player.setState({ playingId: diagram.id });
  playSlide(slides, index === slides.count - 1 ? 0 : index + 1);
}

export function pauseFrames(): void {
  window.clearTimeout(timer);
  player.setState({ playingId: null });
}

function playSlide(slides: Slides, index: number): void {
  slides.show(index);
  expected = currentDiagram();
  const isLast = index === slides.count - 1;
  const wait = MOTION_MS + (isLast ? 0 : readingTime(slides.note(index)));
  window.clearTimeout(timer);
  timer = window.setTimeout(() => (isLast || currentDiagram() !== expected ? pauseFrames() : playSlide(slides, index + 1)), wait / player.getState().speed);
}
