import { create } from 'zustand';

const PANEL_WIDTHS_KEY = 'trazo.panelWidths';

/** Los paneles laterales del editor cuyo borde se arrastra. */
export type SidePanelId = 'project' | 'inspector';

/** Ancho de cada panel en píxeles: con el que nace y entre cuáles se puede dejar. */
export const PANEL_WIDTHS: Record<SidePanelId, { initial: number; min: number; max: number }> = {
  project: { initial: 280, min: 200, max: 480 },
  inspector: { initial: 400, min: 320, max: 640 },
};

/** Un panel nunca pasa de esta parte de la ventana: entre los dos siempre queda lienzo. */
export const MAX_WINDOW_SHARE = 0.4;

export function clampPanelWidth(panel: SidePanelId, width: number, windowWidth: number): number {
  const { min, max } = PANEL_WIDTHS[panel];
  return Math.round(Math.max(min, Math.min(width, max, windowWidth * MAX_WINDOW_SHARE)));
}

type Widths = Record<SidePanelId, number>;

/** Preferencia de vista: se recuerda en el navegador, no forma parte del diagrama. */
function readWidths(): Widths {
  const widths: Widths = { project: PANEL_WIDTHS.project.initial, inspector: PANEL_WIDTHS.inspector.initial };
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(PANEL_WIDTHS_KEY) ?? 'null');
    if (typeof saved !== 'object' || saved === null) return widths;
    for (const [panel, width] of Object.entries(saved)) {
      if ((panel === 'project' || panel === 'inspector') && Number.isFinite(width)) widths[panel] = clampPanelWidth(panel, width, Infinity);
    }
  } catch {
    // Sin almacenamiento o dato corrupto: los anchos iniciales.
  }
  return widths;
}

interface PanelWidthsState {
  widths: Widths;
  setWidth: (panel: SidePanelId, width: number) => void;
}

export const usePanelWidths = create<PanelWidthsState>()((set, get) => ({
  widths: readWidths(),
  setWidth: (panel, width) => {
    const widths = { ...get().widths, [panel]: clampPanelWidth(panel, width, window.innerWidth) };
    try {
      localStorage.setItem(PANEL_WIDTHS_KEY, JSON.stringify(widths));
    } catch {
      // Sin almacenamiento el ancho dura solo esta sesión.
    }
    set({ widths });
  },
}));
