import { create } from 'zustand';

/**
 * Herramienta activa del lienzo (con cualquiera, mantener Alt y arrastrar desplaza la vista):
 *   hand: solo desplaza la vista; no selecciona, no mueve ni abre popups.
 *   pointer: clic para seleccionar, arrastrar nodos; sobre el fondo, recuadro de selección.
 *   lasso: dibuja a mano alzada el área que se selecciona.
 *   pen: la pluma; dibuja sobre el lienzo (con qué punta y color, en penStore).
 *   eraser: el borrador; quita los trazos a mano por los que pasa, y nada más.
 */
export type CanvasTool = 'hand' | 'pointer' | 'lasso' | 'pen' | 'eraser';

interface CanvasInteractionState {
  tool: CanvasTool;
  setTool: (tool: CanvasTool) => void;
  /**
   * Tipo de conexión elegido en la paleta para las próximas flechas; null = se
   * deduce solo (resolveConnection). Solo se usa si es válido entre esos nodos.
   */
  nextEdgeType: string | null;
  setNextEdgeType: (edgeType: string | null) => void;
  /** La última figura que se agregó junto a otra: puede caer fuera de la vista, y se lleva hasta ella. */
  addedId: string | null;
}

export const useCanvasInteractionStore = create<CanvasInteractionState>((set) => ({
  tool: 'pointer',
  setTool: (tool) => set({ tool }),
  nextEdgeType: null,
  addedId: null,
  setNextEdgeType: (nextEdgeType) => set({ nextEdgeType }),
}));
