import { create } from 'zustand';
import { activeFrame, activeFrameIndex, cleanFrame, type Diagram } from '@/core/model';
import { firstStep, isStepDone, pathFor, piecesOf, type DiagramModule, type HowToPath, type HowToStep } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { goToFrame, pauseFrames, playSlides, type Slides } from './framePlayer';

/**
 * La tira de cuadros. Al abrir un diagrama está apagada y solo se ve su cuadro limpio; encendida,
 * muestra sus cuadros o los pasos de «Cómo se hace», que se calculan sobre el cuadro que se ve.
 * Nada de esto se guarda en el diagrama.
 */

interface FrameStripState {
  /** Diagrama en el que está encendida. */
  openId: string | null;
  /** Con cuadros propios, si en su lugar se muestran los pasos. */
  showsSteps: boolean;
  /** El paso que se explica; null es el diagrama terminado. */
  step: number | null;
  /** El camino elegido a mano; sin elegir, el que sigue el diagrama. */
  pathId: string | null;
  /** La pieza que se explica dentro del paso. */
  piece: string | null;
}

const OFF: FrameStripState = { openId: null, showsSteps: false, step: null, pathId: null, piece: null };

export const useFrameStripStore = create<FrameStripState>()(() => OFF);
const set = useFrameStripStore.setState;
// Un diagrama se abre siempre limpio, también al volver a uno en el que se dejó encendida.
useDiagramStore.subscribe((state, previous) => {
  if (state.diagram?.id !== previous.diagram?.id) set(OFF);
});

export interface FrameStrip {
  isOpen: boolean;
  /** Los pasos, si es lo que muestra la tira. */
  steps: { path: HowToPath; index: number | null } | null;
}

const CLOSED: FrameStrip = { isOpen: false, steps: null };

/** Qué muestra la tira en este diagrama. Con un cuadro que no es el limpio a la vista, siempre está encendida. */
export function frameStripOf(diagram: Diagram | null, module: DiagramModule | null | undefined, state: FrameStripState): FrameStrip {
  if (!diagram) return CLOSED;
  if (state.openId !== diagram.id) return { isOpen: activeFrame(diagram) !== undefined && activeFrame(diagram) !== cleanFrame(diagram), steps: null };
  const hasSteps = module?.howTo !== undefined && (diagram.frames.length === 0 || state.showsSteps);
  if (!hasSteps) return { isOpen: diagram.frames.length > 0, steps: null };
  return { isOpen: true, steps: { path: pathFor(module.howTo!, diagram, state.pathId), index: state.step } };
}

/** La enciende: en los cuadros del diagrama o, si no tiene, en el primer paso de «Cómo se hace». */
export function openFrameStrip(diagram: Diagram, module?: DiagramModule | null): void {
  set({ ...OFF, openId: diagram.id, step: diagram.frames.length > 0 ? null : startOf(diagram, module) });
}

const startOf = (diagram: Diagram, module: DiagramModule | null | undefined, pathId: string | null = null): number | null =>
  module?.howTo ? firstStep(pathFor(module.howTo, diagram, pathId), diagram) : null;

/** La enciende y la reproduce de una vez. */
export function playFrameStrip(diagram: Diagram, module: DiagramModule): void {
  openFrameStrip(diagram, module);
  playSlides(slidesOf(diagram, frameStripOf(diagram, module, useFrameStripStore.getState())));
}

/** La apaga y deja a la vista el cuadro limpio. */
export function closeFrameStrip(diagram: Diagram): void {
  pauseFrames();
  set(OFF);
  const clean = cleanFrame(diagram);
  if (clean) goToFrame(clean.id);
}

/** Cambia entre los cuadros del diagrama y los pasos para hacer el que se ve. */
export function toggleSteps(diagram: Diagram, module: DiagramModule, shown: boolean): void {
  pauseFrames();
  set({ openId: diagram.id, showsSteps: shown, step: shown ? startOf(diagram, module) : null, piece: null });
}

export const showStep = (step: number | null, piece: string | null = null): void => set({ step, piece });
/** Otro camino se cuenta desde su principio: sus pasos no son los mismos. */
export const choosePath = (diagram: Diagram, module: DiagramModule, pathId: string): void => set({ pathId, piece: null, step: startOf(diagram, module, pathId) });

/** La pieza que se explica en un paso: la elegida o, si no, la primera que ya está dibujada. */
export function pieceOf(step: HowToStep, diagram: Diagram, chosen: string | null): string {
  if (chosen && step.artifactTypes.includes(chosen)) return chosen;
  const pieces = piecesOf(step, diagram);
  return pieces.find((type) => isStepDone({ ...step, artifactTypes: [type] }, diagram)) ?? pieces[0]!;
}

/** Lo que recorre la tira, para reproducirlo o pasar al anterior y al siguiente. */
export function slidesOf(diagram: Diagram, { steps }: FrameStrip): Slides & { index: number } {
  if (steps) {
    return {
      count: steps.path.steps.length + 1,
      index: steps.index === null ? 0 : steps.index + 1,
      show: (index) => showStep(index === 0 ? null : index - 1),
      note: (index) => steps.path.steps[index - 1]?.why ?? '',
    };
  }
  return {
    count: diagram.frames.length,
    index: activeFrameIndex(diagram),
    show: (index) => goToFrame(diagram.frames[index]!.id),
    note: (index) => diagram.frames[index]!.note,
  };
}
