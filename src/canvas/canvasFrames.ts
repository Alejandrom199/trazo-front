import { createContext, useContext } from 'react';
import { absolutePosition, activeFrameIndex, atFrame, contentsOf, departed, diffDiagrams, tweenDiagrams, type Diagram, type DiagramDiff, type TweenEnds } from '@/core/model';
import { boundingBox, type Box } from './revealViewport';

/**
 * Lo que el lienzo dibuja cuando el diagrama tiene cuadros. Casi siempre es el diagrama tal
 * cual; al pasar de un cuadro a otro, un punto intermedio entre los dos; y al comparar, el
 * cuadro a la vista más lo que el anterior tenía y este ya no.
 */
export interface CanvasView {
  drawn: Diagram;
  /** El cuadro a la vista, sin añadidos: con él se calcula lo que dicen las figuras. */
  live: Diagram;
  /** Cuánto se ve cada elemento; lo que no está aquí se ve entero. */
  opacity: ReadonlyMap<string, number>;
  marks: ReadonlyMap<string, DifferenceMark>;
  /** Lo dibujado que ya no es de este cuadro: se ve, pero no se edita. */
  ghostIds: ReadonlySet<string>;
}

/** Qué le pasó a un elemento desde el cuadro anterior. */
export type DifferenceMark = 'added' | 'changed' | 'removed';

/** El paso de un cuadro a otro mientras ocurre. */
export interface FrameMotion extends TweenEnds {
  before: Diagram;
  after: Diagram;
  /** De 0 a 1. */
  progress: number;
}

/** Con qué opacidad se ve lo retirado al comparar. */
export const RETIRED_OPACITY = 0.5;

const NOTHING: Pick<CanvasView, 'opacity' | 'marks' | 'ghostIds'> = { opacity: new Map(), marks: new Map(), ghostIds: new Set() };

export function canvasView(diagram: Diagram, motion: FrameMotion | null, comparing: boolean): CanvasView {
  // Un cambio a mitad del paso (deshacer, abrir otro diagrama) lo deja sin efecto.
  if (motion?.after === diagram) return motionView(motion);
  const comparison = comparing ? compareWithPrevious(diagram) : null;
  return comparison ? comparisonView(diagram, comparison) : { ...NOTHING, drawn: diagram, live: diagram };
}

function motionView({ before, after, progress, ...ends }: FrameMotion): CanvasView {
  const { diagram, opacity } = tweenDiagrams(before, after, progress, ends);
  return { ...NOTHING, drawn: diagram, live: after, opacity };
}

export interface FrameComparison {
  previous: Diagram;
  previousName: string;
  diff: DiagramDiff;
}

/** Qué cambia entre el cuadro anterior y el que se ve; null en el primero, que no tiene con qué compararse. */
export function compareWithPrevious(diagram: Diagram): FrameComparison | null {
  const frame = diagram.frames[activeFrameIndex(diagram) - 1];
  if (!frame) return null;
  const previous = { ...atFrame(diagram, frame.id), frames: [] };
  return { previous, previousName: frame.name, diff: diffDiagrams(previous, diagram) };
}

function comparisonView(diagram: Diagram, { previous, diff }: FrameComparison): CanvasView {
  const gone = departed(previous, diagram);
  const retired = [...gone.nodes, ...gone.edges].map(({ id }) => id);
  return {
    drawn: { ...diagram, nodes: [...diagram.nodes, ...gone.nodes], edges: [...diagram.edges, ...gone.edges] },
    live: diagram,
    opacity: new Map(retired.map((id) => [id, RETIRED_OPACITY])),
    marks: new Map<string, DifferenceMark>([
      ...[...diff.addedNodes, ...diff.addedEdges].map(({ id }): [string, DifferenceMark] => [id, 'added']),
      ...[...diff.changedNodes, ...diff.changedEdges].map(({ after }): [string, DifferenceMark] => [after.id, 'changed']),
      ...retired.map((id): [string, DifferenceMark] => [id, 'removed']),
    ]),
    ghostIds: new Set(retired),
  };
}

/** Caja que ocupan las figuras de todos los cuadros: encuadrarla evita que la vista salte de uno a otro. */
export function allFramesBox(diagram: Diagram): Box | null {
  return boundingBox(contentsOf(diagram).flatMap((content) => content.nodes.map((node) => ({ ...absolutePosition({ ...diagram, ...content }, node), ...node.size }))));
}

/** Lo que se está dibujando, para lo que va dentro del lienzo (flechas, candados, recuadros de grupo). */
export const DrawnDiagramContext = createContext<Diagram | null>(null);

export const useDrawnDiagram = (): Diagram | null => useContext(DrawnDiagramContext);
