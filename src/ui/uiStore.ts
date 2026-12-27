import { create } from 'zustand';

const THEME_KEY = 'trazo.theme';
const RECENT_ARTIFACTS_KEY = 'trazo.recentArtifacts';
const ARTIFACT_TOOLS_KEY = 'trazo.artifactToolsVisible';
const PROJECT_SIDEBAR_KEY = 'trazo.projectSidebarOpen';
const TUTORIAL_KEY = 'trazo.tutorial';
/** Cuántos artefactos usados recientemente se recuerdan. */
const MAX_RECENT_ARTIFACTS = 4;

export type Theme = 'light' | 'dark';
/**
 * Pestañas del inspector, por alcance: «element» es lo seleccionado; las demás,
 * el diagrama entero (sus problemas, probarlo recorriéndolo y sus vínculos).
 */
export type InspectorTab = 'element' | 'problems' | 'test' | 'traceability';
export type ElementView = 'properties' | 'explanation';

/**
 * Preferencias de la interfaz (no forman parte del diagrama ni del historial).
 * Las que se recuerdan usan el almacenamiento del navegador; si no está
 * disponible (modo privado, bloqueado), se usan valores por defecto.
 */
interface UiState {
  /** Tema visual; se aplica como data-theme en <html> y lo leen las variables de index.css. */
  theme: Theme;
  setTheme: (theme: Theme) => void;
  /** Bienvenida al cargar la app: un proyecto o directo al lienzo. */
  welcomeOpen: boolean;
  setWelcomeOpen: (open: boolean) => void;
  /** Selector para crear, reabrir o explorar ejemplos: se abre desde la bienvenida o con «Nuevo o abrir». */
  galleryOpen: boolean;
  /** La galería se abrió desde el proyecto: lo que se cree o abra se agrega a él. */
  galleryForProject: boolean;
  /** Abre o cierra la galería. Al cerrarla vuelve al modo normal. */
  setGalleryOpen: (open: boolean, options?: { forProject?: boolean }) => void;
  /** Gestor del proyecto activo y sus diagramas. */
  projectOpen: boolean;
  setProjectOpen: (open: boolean) => void;
  /** Navegador lateral del proyecto activo. */
  projectSidebarOpen: boolean;
  setProjectSidebarOpen: (open: boolean) => void;
  /** Inspector estable del editor: una sola superficie para la selección y para el diagrama entero. */
  inspectorOpen: boolean;
  setInspectorOpen: (open: boolean) => void;
  inspectorTab: InspectorTab;
  /** Cambia de pestaña (y abre el inspector). En «Elemento» conserva la vista que se estaba usando. */
  setInspectorTab: (tab: InspectorTab) => void;
  /** Qué muestra la pestaña «Elemento»: sus propiedades para editarlas o qué es ese artefacto. */
  elementView: ElementView;
  /** Abre la pestaña «Elemento» en la vista pedida. */
  showElement: (view: ElementView) => void;
  /** Tira de herramientas de artefactos sobre el lienzo: visible hasta que el usuario la oculte (botón o tecla A). */
  artifactToolsVisible: boolean;
  setArtifactToolsVisible: (visible: boolean) => void;
  /** Últimos artefactos agregados (más reciente primero); el menú del lienzo los ofrece primero. */
  recentArtifacts: string[];
  rememberArtifact: (artifactType: string) => void;
  /** Aviso breve para el usuario (p. ej. un archivo que no se pudo importar). */
  notice: string | null;
  showNotice: (message: string) => void;
  /** Artefacto abierto desde la vista rápida, cuando el lienzo no tiene selección. */
  pinnedExplanation: string | null;
  setPinnedExplanation: (artifactType: string | null) => void;
  /** Panel de las variables del diagrama, sobre el lienzo. */
  variablesOpen: boolean;
  setVariablesOpen: (open: boolean) => void;
  /** Panel de los cuadros del diagrama. Comparte sitio con el de las variables: abrir uno cierra el otro. */
  framesOpen: boolean;
  setFramesOpen: (open: boolean) => void;
  /** La variable desplegada en ese panel: el lienzo señala lo que la cambia y lo que decide con ella. */
  expandedVariable: string | null;
  setExpandedVariable: (name: string | null) => void;
  /** Hoja de atajos de teclado (tecla ?). */
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  /** Nodo recién colocado que espera elegir el diagrama que enlaza (p. ej. un subproceso). */
  /**
   * Lo que el mapa del proyecto (#/mapa) debe destacar al abrirse (p. ej. el
   * impacto de un requisito): los demás diagramas se atenúan. null: el mapa normal.
   * Las pantallas del proyecto en sí viven en la URL (ver navigation/route).
   */
  mapFocus: { label: string; diagramIds: string[] } | null;
  setMapFocus: (focus: { label: string; diagramIds: string[] } | null) => void;
  linkPickerNodeId: string | null;
  setLinkPickerNodeId: (nodeId: string | null) => void;
  tutorialStatus: TutorialStatus;
  tutorialStep: number;
  /** Paso en el que ocurrió la última exportación, para completar el recorrido. */
  tutorialExportOnStep: number | null;
  startTutorial: () => void;
  skipTutorial: () => void;
  restartTutorial: () => void;
  setTutorialStep: (step: number) => void;
  finishTutorial: () => void;
  noteExport: () => void;
}

export type TutorialStatus = 'offer' | 'active' | 'dismissed' | 'done';

const NOTICE_DURATION_MS = 4000;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;

/** Tema guardado; si no hay, el del sistema operativo. */
function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Sin almacenamiento: se usa la preferencia del sistema.
  }
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme: Theme): void {
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = theme;
}

function readArtifactToolsVisible(): boolean {
  try {
    return localStorage.getItem(ARTIFACT_TOOLS_KEY) !== 'false';
  } catch {
    return true;
  }
}

function readProjectSidebarOpen(): boolean {
  try {
    const saved = localStorage.getItem(PROJECT_SIDEBAR_KEY);
    if (saved === 'true' || saved === 'false') return saved === 'true';
  } catch {
    // Se usa el ancho disponible.
  }
  return typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches;
}

function readTutorial(): TutorialStatus {
  try {
    const saved = localStorage.getItem(TUTORIAL_KEY);
    if (saved === 'dismissed' || saved === 'done') return saved;
  } catch {
    // Sin almacenamiento, se ofrece el recorrido en esta sesión.
  }
  return 'offer';
}

function rememberTutorial(status: TutorialStatus): void {
  try {
    localStorage.setItem(TUTORIAL_KEY, status);
  } catch {
    // La decisión dura solo esta sesión.
  }
}

function readRecentArtifacts(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(RECENT_ARTIFACTS_KEY) ?? '[]');
    if (Array.isArray(saved)) return saved.filter((type): type is string => typeof type === 'string').slice(0, MAX_RECENT_ARTIFACTS);
  } catch {
    // Sin almacenamiento (o dato corrupto): se empieza sin recientes.
  }
  return [];
}

const initialTheme = readTheme();
applyTheme(initialTheme);

export const useUiStore = create<UiState>()((set) => ({
  theme: initialTheme,
  setTheme: (theme) => {
    applyTheme(theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Sin almacenamiento el tema dura solo esta sesión.
    }
    set({ theme });
  },
  welcomeOpen: false,
  setWelcomeOpen: (open) => set({ welcomeOpen: open }),
  galleryOpen: false,
  galleryForProject: false,
  setGalleryOpen: (open, options) => set({ galleryOpen: open, galleryForProject: open && (options?.forProject ?? false) }),
  projectOpen: false,
  setProjectOpen: (open) => set({ projectOpen: open }),
  projectSidebarOpen: readProjectSidebarOpen(),
  setProjectSidebarOpen: (open) => {
    try {
      localStorage.setItem(PROJECT_SIDEBAR_KEY, String(open));
    } catch {
      // Sin almacenamiento la preferencia dura solo esta sesión.
    }
    set({ projectSidebarOpen: open });
  },
  inspectorOpen: typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches,
  setInspectorOpen: (open) => set({ inspectorOpen: open }),
  inspectorTab: 'element',
  setInspectorTab: (tab) => set({ inspectorTab: tab, inspectorOpen: true }),
  elementView: 'properties',
  showElement: (view) => set({ inspectorTab: 'element', elementView: view, inspectorOpen: true }),
  artifactToolsVisible: readArtifactToolsVisible(),
  setArtifactToolsVisible: (visible) => {
    try {
      localStorage.setItem(ARTIFACT_TOOLS_KEY, String(visible));
    } catch {
      // Sin almacenamiento la preferencia dura solo esta sesión.
    }
    set({ artifactToolsVisible: visible });
  },
  recentArtifacts: readRecentArtifacts(),
  rememberArtifact: (artifactType) =>
    set((state) => {
      const recentArtifacts = [artifactType, ...state.recentArtifacts.filter((type) => type !== artifactType)].slice(0, MAX_RECENT_ARTIFACTS);
      try {
        localStorage.setItem(RECENT_ARTIFACTS_KEY, JSON.stringify(recentArtifacts));
      } catch {
        // Sin almacenamiento los recientes duran solo esta sesión.
      }
      return { recentArtifacts };
    }),
  notice: null,
  showNotice: (message) => {
    clearTimeout(noticeTimer);
    set({ notice: message });
    noticeTimer = setTimeout(() => set({ notice: null }), NOTICE_DURATION_MS);
  },
  pinnedExplanation: null,
  setPinnedExplanation: (artifactType) => set({ pinnedExplanation: artifactType }),
  commandPaletteOpen: false,
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  variablesOpen: false,
  setVariablesOpen: (open) => set(open ? { variablesOpen: true, framesOpen: false } : { variablesOpen: false }),
  framesOpen: false,
  setFramesOpen: (open) => set(open ? { framesOpen: true, variablesOpen: false } : { framesOpen: false }),
  expandedVariable: null,
  setExpandedVariable: (name) => set({ expandedVariable: name }),
  shortcutsOpen: false,
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
  mapFocus: null,
  setMapFocus: (focus) => set({ mapFocus: focus }),
  linkPickerNodeId: null,
  setLinkPickerNodeId: (nodeId) => set({ linkPickerNodeId: nodeId }),
  tutorialStatus: readTutorial(),
  tutorialStep: 0,
  tutorialExportOnStep: null,
  startTutorial: () => {
    rememberTutorial('active');
    set({ tutorialStatus: 'active', tutorialStep: 0, tutorialExportOnStep: null, galleryOpen: false, welcomeOpen: false });
  },
  skipTutorial: () => {
    rememberTutorial('dismissed');
    set({ tutorialStatus: 'dismissed' });
  },
  restartTutorial: () => {
    rememberTutorial('active');
    set({ tutorialStatus: 'active', tutorialStep: 0, tutorialExportOnStep: null });
  },
  setTutorialStep: (step) => set({ tutorialStep: step }),
  finishTutorial: () => {
    rememberTutorial('done');
    set({ tutorialStatus: 'done' });
  },
  noteExport: () => set((state) => ({ tutorialExportOnStep: state.tutorialStatus === 'active' ? state.tutorialStep : state.tutorialExportOnStep })),
}));
