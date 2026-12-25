import { create } from 'zustand';

/** Una ecuación que se escribe dentro de un texto. El editor de símbolos la edita y avisa del resultado. */
export interface InlineEquation {
  latex: string;
  /** Junto a qué se abre el editor. */
  anchor: Element;
  onSave: (latex: string) => void;
  onCancel: () => void;
}

interface InlineEquationState {
  equation: InlineEquation | null;
  open: (equation: InlineEquation) => void;
  close: () => void;
}

export const useInlineEquationStore = create<InlineEquationState>()((set) => ({
  equation: null,
  open: (equation) => set({ equation }),
  close: () => set({ equation: null }),
}));
