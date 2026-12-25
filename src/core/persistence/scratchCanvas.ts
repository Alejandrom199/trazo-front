import { createEmptyDiagram } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { usePersistenceStore } from './persistenceStore';

/**
 * Lienzo rápido: un diagrama libre para dibujar algo de una vez, que no se guarda en
 * ninguna parte hasta que el usuario lo pide. Quien guarda diagramas pregunta aquí.
 */

export const SCRATCH_NAME = 'Lienzo rápido';

export const isScratch = (diagramId: string | undefined): boolean =>
  diagramId !== undefined && usePersistenceStore.getState().scratchIds.has(diagramId);

/** Abre un lienzo rápido vacío. Si ya hay uno abierto sin usar, se queda ese. */
export function openScratchCanvas(): void {
  const current = useDiagramStore.getState().diagram;
  if (current && isScratch(current.id) && current.nodes.length === 0) return;
  const diagram = createEmptyDiagram({ diagramType: 'free', name: SCRATCH_NAME });
  // Se marca antes de abrirlo: el guardado automático mira la marca en cuanto cambia el diagrama.
  usePersistenceStore.getState().markScratch(diagram.id);
  useDiagramStore.getState().openDiagram(diagram);
}

/**
 * Guarda el diagrama abierto porque el usuario lo pidió (o porque va a formar parte de
 * un proyecto): si era un lienzo rápido, deja de serlo y desde ahora se guarda solo.
 * Devuelve false si no se pudo guardar.
 */
export function keepOpenDiagram(): boolean {
  const { diagram } = useDiagramStore.getState();
  const { repository, unmarkScratch, setStatus, refresh } = usePersistenceStore.getState();
  if (!diagram || !repository) return false;
  try {
    repository.save(diagram);
    repository.setLastOpened(diagram.id);
  } catch {
    setStatus('error');
    return false;
  }
  unmarkScratch(diagram.id);
  setStatus('saved');
  refresh();
  return true;
}

/** Guarda el lienzo rápido que se dejó con dibujos al abrir otro diagrama. */
export function keepLeftScratch(): boolean {
  const { leftScratch, repository, unmarkScratch, setLeftScratch, refresh } = usePersistenceStore.getState();
  if (!leftScratch || !repository) return false;
  try {
    repository.save(leftScratch);
  } catch {
    return false;
  }
  unmarkScratch(leftScratch.id);
  setLeftScratch(null);
  refresh();
  return true;
}
