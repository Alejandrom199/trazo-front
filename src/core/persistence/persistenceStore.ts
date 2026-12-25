import { create } from 'zustand';
import type { Diagram } from '@/core/model';
import type { DiagramRepository, DiagramSummary } from './diagramRepository';
import type { VersionRepository } from './versionRepository';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'unavailable';

interface PersistenceState {
  /** null cuando el navegador no permite guardar (modo privado, almacenamiento bloqueado). */
  repository: DiagramRepository | null;
  /** Versiones de cada diagrama, en el mismo almacenamiento; null si no se puede guardar. */
  versions: VersionRepository | null;
  status: SaveStatus;
  /** Diagramas guardados; se refresca tras cada guardado o borrado. */
  summaries: DiagramSummary[];
  /** Lienzos rápidos de esta sesión: no se guardan mientras sigan aquí (ver scratchCanvas). */
  scratchIds: ReadonlySet<string>;
  markScratch: (diagramId: string) => void;
  unmarkScratch: (diagramId: string) => void;
  /** Último lienzo rápido con dibujos que se dejó al abrir otro diagrama, para poder rescatarlo. */
  leftScratch: Diagram | null;
  setLeftScratch: (diagram: Diagram | null) => void;
  setRepository: (repository: DiagramRepository | null, versions?: VersionRepository | null) => void;
  setStatus: (status: SaveStatus) => void;
  refresh: () => void;
}

/** Estado visible del guardado: la UI lo lee para mostrar "Guardado" y la lista de diagramas. */
export const usePersistenceStore = create<PersistenceState>()((set, get) => ({
  repository: null,
  versions: null,
  status: 'idle',
  summaries: [],
  scratchIds: new Set(),
  markScratch: (diagramId) => set({ scratchIds: new Set([...get().scratchIds, diagramId]) }),
  unmarkScratch: (diagramId) => set({ scratchIds: new Set([...get().scratchIds].filter((id) => id !== diagramId)) }),
  leftScratch: null,
  setLeftScratch: (diagram) => set({ leftScratch: diagram }),
  setRepository: (repository, versions = null) =>
    set({ repository, versions: repository ? versions : null, status: repository ? 'idle' : 'unavailable', summaries: repository?.list() ?? [] }),
  setStatus: (status) => set({ status }),
  refresh: () => set({ summaries: get().repository?.list() ?? [] }),
}));
