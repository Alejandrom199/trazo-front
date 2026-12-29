import { ReactFlowProvider } from '@xyflow/react';
import { useDiagramStore } from '@/core/store/diagramStore';
import { DiagramCanvas } from '@/canvas/DiagramCanvas';
import { CanvasContextMenu } from '@/ui/canvasMenu/CanvasContextMenu';
import { EquationEditorHost } from '@/ui/equations/EquationEditorHost';
import { InspectorDock, InspectorToggle } from '@/ui/inspector/InspectorDock';
import { closeScreen, navigate, useRoute } from '@/ui/navigation/route';
import { PalettePanel } from '@/ui/palette/PalettePanel';
import { ProjectSidebar, ProjectSidebarToggle } from '@/ui/projects/ProjectSidebar';
import { ProjectDiagramNav } from '@/ui/projects/ProjectDiagramNav';
import { TemplateGallery } from '@/ui/templates/TemplateGallery';
import { TooltipLayer } from '@/ui/tooltip/TooltipLayer';
import { CommandPalette } from '@/ui/commands/CommandPalette';
import { ShortcutsDialog } from '@/ui/shortcuts/ShortcutsDialog';
import { ArtifactsToggle, CanvasSelectionToolbar, ZoomControls } from '@/ui/toolbar/CanvasSelectionToolbar';
import { CanvasViewControl } from '@/ui/toolbar/CanvasViewControl';
import { AutoLayoutControl } from '@/ui/toolbar/AutoLayoutControl';
import { PenOptions } from '@/ui/toolbar/PenOptions';
import { GridControl } from '@/ui/toolbar/GridControl';
import { LayersControl } from '@/ui/layers/LayersControl';
import { FramesBar, FramesBarToggle } from '@/ui/frames/FramesBar';
import { FramesControl } from '@/ui/frames/FramesControl';
import { useBottomBarsHeight } from './useBottomBarsHeight';
import { VariablesControl } from '@/ui/variables/VariablesControl';
import { SubprocessBreadcrumb } from '@/ui/projects/SubprocessBreadcrumb';
import { DiagramLinkPicker } from '@/ui/projects/DiagramLinkPicker';
import { EditorTutorial } from '@/ui/tutorial/EditorTutorial';
import { useUiStore } from '@/ui/uiStore';
import { ProjectPanel } from '@/ui/projects/ProjectPanel';
import { BackupReminder } from '@/ui/projects/BackupReminder';
import { ScratchRescue } from '@/ui/welcome/ScratchRescue';
import { WelcomeDialog } from '@/ui/welcome/WelcomeDialog';
import { AppHeader } from './AppHeader';
import { onDemand } from './onDemand';

/*
 * Pantallas grandes que no hacen falta al abrir la app: se descargan la primera
 * vez que se abren (cada una en su propio archivo), así el editor arranca antes.
 * Si la descarga falla, se avisa en su lugar y el editor sigue debajo.
 */
const LearnPage = onDemand(() => import('@/ui/learn/LearnPage').then((m) => m.LearnPage), { onClose: () => navigate({ page: 'editor' }), loading: <LoadingLearn /> });
const ProjectMap = onDemand(() => import('@/ui/projects/ProjectMap').then((m) => m.ProjectMap), { onClose: closeScreen });
const RequirementsScreen = onDemand(() => import('@/ui/requirements/RequirementsScreen').then((m) => m.RequirementsScreen), { onClose: closeScreen });
const UseCaseSheetDialog = onDemand(() => import('@/ui/usecase/UseCaseSheetDialog').then((m) => m.UseCaseSheetDialog), { onClose: closeScreen });
const VersionsDialog = onDemand(() => import('@/ui/versions/VersionsDialog').then((m) => m.VersionsDialog), { onClose: closeScreen });
const ErsDialog = onDemand(() => import('@/ui/documents/ErsDialog').then((m) => m.ErsDialog), { onClose: closeScreen });

function LoadingLearn() {
  return (
    <div role="status" className="absolute inset-0 z-30 flex items-center justify-center bg-canvas text-sm text-ink-400">
      Cargando…
    </div>
  );
}

/**
 * Mesa de trabajo: navegador del proyecto, lienzo e inspector estable. Los dos
 * laterales se integran como columnas en escritorio y como paneles superpuestos
 * en pantallas angostas. Aprender ocupa el área de trabajo sin desmontar el lienzo.
 */
export function AppShell() {
  const notice = useUiStore((state) => state.notice);
  const artifactToolsVisible = useUiStore((state) => state.artifactToolsVisible);
  const isWriting = useDiagramStore((state) => state.editingNodeId !== null);
  const route = useRoute();
  const inEditor = route.page === 'editor';
  // Las pantallas del proyecto viven en la URL (#/mapa, #/requisitos…): Atrás las cierra.
  const screen = route.page === 'editor' ? route.screen?.kind : undefined;
  const bottomBars = useBottomBarsHeight();

  return (
    <ReactFlowProvider>
      <div className="flex h-full w-full flex-col overflow-hidden">
        <AppHeader />
        <div className="relative flex min-h-0 flex-1">
          {inEditor && <ProjectSidebar />}
          <div className="relative flex min-w-0 flex-1">
            <main className="relative min-w-0 flex-1 overflow-hidden bg-board">
              <div className="absolute inset-0">
                <DiagramCanvas />
              </div>

              {/* Herramientas compactas; los botones de restaurar laterales aparecen solo al plegarlos. */}
              <div className="absolute top-3 left-3 z-10 flex items-start gap-2">
                <ProjectSidebarToggle />
                {/* El panel cuelga de su botón: queda debajo de «Artefactos» aunque antes haya otros botones. */}
                <div className="relative">
                  <ArtifactsToggle />
                  {artifactToolsVisible && (
                    // En un teléfono la tira taparía la figura que se está escribiendo.
                    <div className={`absolute top-full left-0 mt-2 ${isWriting ? 'max-md:hidden' : ''}`}>
                      <PalettePanel />
                    </div>
                  )}
                </div>
                <LayersControl />
                <SubprocessBreadcrumb />
              </div>
              <div className="absolute top-3 right-3 z-10 flex items-start gap-2">
                <VariablesControl />
                <FramesControl />
                <InspectorToggle />
              </div>
              <div ref={bottomBars} className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center gap-1.5 px-3">
                <PenOptions />
                <FramesBar />
                <div className="flex max-w-full items-center justify-center gap-1.5">
                  <ProjectDiagramNav />
                  <FramesBarToggle />
                </div>
                <div className="glass-panel pointer-events-auto relative flex max-w-full flex-wrap items-center justify-center gap-1 rounded-xl p-1">
                  {/* Sin overflow: recortaría los menús «Vista» y «Cuadrícula», que se abren hacia arriba. */}
                  <CanvasSelectionToolbar embedded />
                  <ZoomControls />
                  <AutoLayoutControl />
                  <CanvasViewControl />
                  <GridControl />
                </div>
              </div>
              <EditorTutorial />
              <BackupReminder />
              <ScratchRescue />

              {notice && (
                <div
                  role="status"
                  className="pointer-events-none absolute top-3 left-1/2 z-40 max-w-md -translate-x-1/2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm text-ink-600 shadow-panel"
                >
                  {notice}
                </div>
              )}
            </main>
            {route.page !== 'editor' && <LearnPage route={route} />}
          </div>
          {inEditor && <InspectorDock />}
        </div>

        {route.page === 'editor' && (
          <>
            <CanvasContextMenu />
            <EquationEditorHost />
            <TemplateGallery />
            <ProjectPanel />
            <WelcomeDialog />
          </>
        )}
        <CommandPalette />
        <ShortcutsDialog />
        <DiagramLinkPicker />
        {screen === 'map' && <ProjectMap />}
        {screen === 'requirements' && <RequirementsScreen />}
        {screen === 'useCase' && <UseCaseSheetDialog />}
        {screen === 'ers' && <ErsDialog />}
        {screen === 'versions' && <VersionsDialog />}
        <TooltipLayer />
      </div>
    </ReactFlowProvider>
  );
}
