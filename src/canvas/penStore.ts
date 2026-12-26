import { create } from 'zustand';

export type PenTip = 'pen' | 'marker';

/** Con qué se dibuja: son propiedades del trazo (ver drawingWidth y lineStroke), que nace con ellas. */
export interface PenStyle {
  stroke: string;
  strokeWidth: number;
}

interface PenState {
  tip: PenTip;
  /** Cada punta recuerda su color y su grosor. */
  styles: Record<PenTip, PenStyle>;
  setTip: (tip: PenTip) => void;
  /** Cambia el color o el grosor de la punta en uso. */
  setStyle: (patch: Partial<PenStyle>) => void;
}

export const usePenStore = create<PenState>((set) => ({
  tip: 'pen',
  styles: {
    pen: { stroke: 'plain', strokeWidth: 3 },
    marker: { stroke: 'yellow', strokeWidth: 20 },
  },
  setTip: (tip) => set({ tip }),
  setStyle: (patch) => set(({ tip, styles }) => ({ styles: { ...styles, [tip]: { ...styles[tip], ...patch } } })),
}));
