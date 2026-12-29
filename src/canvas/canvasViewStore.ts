import { create } from 'zustand';

/**
 * Cómo se ve el lienzo al alejarse:
 *   auto: por debajo de cierto zoom se ocultan los textos de las flechas y se atenúan las notas.
 *   full: siempre todo el detalle.  compact: siempre el detalle reducido.
 */
export type CanvasDetailMode = 'auto' | 'full' | 'compact';

const DETAIL_KEY = 'trazo.viewDetail';
const SHOW_LOCKS_KEY = 'trazo.showLocks';
const DETAIL_MODES: readonly CanvasDetailMode[] = ['auto', 'full', 'compact'];

/** Sin preferencia guardada, el lienzo muestra siempre todo el detalle. */
export const DEFAULT_DETAIL: CanvasDetailMode = 'full';

interface CanvasViewState {
  /** Preferencia del usuario: se recuerda en el navegador. */
  detail: CanvasDetailMode;
  /** Muestra u oculta los candados de figuras y flechas bloqueadas (sin quitar el bloqueo). */
  showLocks: boolean;
  /** Enfocar selección: atenúa lo que no está conectado con lo seleccionado. Depende del diagrama: no se recuerda. */
  focus: boolean;
  setDetail: (detail: CanvasDetailMode) => void;
  setShowLocks: (showLocks: boolean) => void;
  setFocus: (focus: boolean) => void;
  /** Al abrir otro diagrama: se apaga el enfoque; las preferencias de vista se conservan. */
  reset: () => void;
}

function readDetail(): CanvasDetailMode {
  try {
    const saved = localStorage.getItem(DETAIL_KEY);
    if (DETAIL_MODES.includes(saved as CanvasDetailMode)) return saved as CanvasDetailMode;
  } catch {
    // Sin almacenamiento: valor por defecto.
  }
  return DEFAULT_DETAIL;
}

function readShowLocks(): boolean {
  try {
    const saved = localStorage.getItem(SHOW_LOCKS_KEY);
    if (saved === 'false') return false;
  } catch {
    // Sin almacenamiento: valor por defecto.
  }
  return true;
}

export const useCanvasViewStore = create<CanvasViewState>()((set) => ({
  detail: readDetail(),
  showLocks: readShowLocks(),
  focus: false,
  setDetail: (detail) => {
    try {
      localStorage.setItem(DETAIL_KEY, detail);
    } catch {
      // Sin almacenamiento la preferencia dura solo esta sesión.
    }
    set({ detail });
  },
  setShowLocks: (showLocks) => {
    try {
      localStorage.setItem(SHOW_LOCKS_KEY, String(showLocks));
    } catch {
      // Sin almacenamiento la preferencia dura solo esta sesión.
    }
    set({ showLocks });
  },
  setFocus: (focus) => set({ focus }),
  reset: () => set({ focus: false }),
}));
