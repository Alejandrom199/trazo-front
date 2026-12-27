import { startFrames, withScenes, type FrameKind, type FrameScene } from '@/core/model';
import { openFrameStrip } from '@/canvas/frameStrip';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useUiStore } from '@/ui/uiStore';

const NOTICES: Record<FrameKind, string> = {
  comparison: 'Estás en TO BE: cambia aquí lo que será distinto. AS IS se queda como estaba.',
  animation: 'Estás en el cuadro 2: mueve o cambia algo y pulsa «Reproducir».',
};

/** Convierte el diagrama abierto en dos cuadros y deja a la vista el segundo, que es donde se hacen los cambios. */
export function createFrames(kind: FrameKind): void {
  useDiagramStore.getState().applyChange((diagram) => startFrames(diagram, kind));
  showStrip();
  useUiStore.getState().setFramesOpen(false);
  useUiStore.getState().showNotice(NOTICES[kind]);
}

/** Los cuadros que arma el propio tipo de diagrama; deja a la vista el primero, listo para reproducir. */
export function createStoryboard(scenes: readonly FrameScene[]): void {
  useDiagramStore.getState().applyChange((diagram) => withScenes(diagram, scenes));
  showStrip();
  useUiStore.getState().setFramesOpen(false);
  useUiStore.getState().showNotice(`Listo: ${scenes.length} cuadros. Pulsa «Reproducir» o elige uno.`);
}

function showStrip(): void {
  const { diagram } = useDiagramStore.getState();
  if (diagram) openFrameStrip(diagram);
}
