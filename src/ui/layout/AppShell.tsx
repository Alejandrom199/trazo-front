import { ReactFlowProvider } from '@xyflow/react';
import { lazy, Suspense, type ReactNode } from 'react';
import { DiagramCanvas } from '@/canvas/DiagramCanvas';
import { CanvasContextMenu } from '@/ui/canvasMenu/CanvasContextMenu';
import { EquationEditorHost } from '@/ui/equations/EquationEditorHost';
import { InspectorDock, InspectorToggle } from '@/ui/inspector/InspectorDock';
import { useRoute } from '@/ui/navigation/route';
import { PalettePanel } from '@/ui/palette/PalettePanel';
import { ProjectSidebar, ProjectSidebarToggle } from '@/ui/projects/ProjectSidebar';
import { TemplateGallery } from '@/ui/templates/TemplateGallery';
import { TooltipLayer } from '@/ui/tooltip/TooltipLayer';
import { CommandPalette } from '@/ui/commands/CommandPalette';
import { ShortcutsDialog } from '@/ui/shortcuts/ShortcutsDialog';
import { ArtifactsToggle, CanvasSelectionToolbar, ZoomControls } from '@/ui/toolbar/CanvasSelectionToolbar';
import { CanvasViewControl } from '@/ui/toolbar/CanvasViewControl';
import { AutoLayoutControl } from '@/ui/toolbar/AutoLayoutControl';
import { GridControl } from '@/ui/toolbar/GridControl';
import { LayersControl } from '@/ui/layers/LayersControl';
import { SubprocessBreadcrumb } from '@/ui/projects/SubprocessBreadcrumb';
import { DiagramLinkPicker } from '@/ui/projects/DiagramLinkPicker';
import { EditorTutorial } from '@/ui/tutorial/EditorTutorial';
import { useUiStore } from '@/ui/uiStore';
import { ProjectPanel } from '@/ui/projects/ProjectPanel';
import { BackupReminder } from '@/ui/projects/BackupReminder';
import { ScratchRescue } from '@/ui/welcome/ScratchRescue';
import { WelcomeDialog } from '@/ui/welcome/WelcomeDialog';
import { AppHeader } from './AppHeader';

/*
 * Pantallas grandes que no hacen falta al abrir la app: se descargan la primera
 * vez que se abren (cada una en su propio archivo), así el editor arranca antes.
 * Siguen montándose igual que antes; solo cambia cuándo se carga su código.
 */
const LearnPage = lazy(() => import('@/ui/learn/LearnPage').then((m) => ({ default: m.LearnPage })));
const ProjectMap = lazy(() => import('@/ui/projects/ProjectMap').then((m) => ({ default: m.ProjectMap })));
const RequirementsScreen = lazy(() => import('@/ui/requirements/RequirementsScreen').then((m) => ({ default: m.RequirementsScreen })));
const UseCaseSheetDialog = lazy(() => import('@/ui/usecase/UseCaseSheetDialog').then((m) => ({ default: m.UseCaseSheetDialog })));
const VersionsDialog = lazy(() => import('@/ui/versions/VersionsDialog').then((m) => ({ default: m.VersionsDialog })));
const ErsDialog = lazy(() => import('@/ui/documents/ErsDialog').then((m) => ({ default: m.ErsDialog })));

/** Monta su contenido (y descarga su código) solo cuando `when` es verdadero. */
function OnDemand({ when, children }: { when: boolean; children: ReactNode }) {
  return when ? <Suspense fallback={null}>{children}</Suspense> : null;
}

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
  const route = useRoute();
  const inEditor = route.page === 'editor';
  // Las pantallas del proyecto viven en la URL (#/mapa, #/requisitos…): Atrás las cierra.
  const screen = route.page === 'editor' ? route.screen?.kind : undefined;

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
                    <div className="absolute top-full left-0 mt-2">
                      <PalettePanel />
                    </div>
                  )}
                </div>
                <LayersControl />
                <SubprocessBreadcrumb />
              </div>
              <div className="absolute top-3 right-3 z-10">
                <InspectorToggle />
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3">
                <div className="glass-panel pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-xl p-1">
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
            {route.page !== 'editor' && (
              <Suspense fallback={<LoadingLearn />}>
                <LearnPage route={route} />
              </Suspense>
            )}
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
        <OnDemand when={screen === 'map'}><ProjectMap /></OnDemand>
        <OnDemand when={screen === 'requirements'}><RequirementsScreen /></OnDemand>
        <OnDemand when={screen === 'useCase'}><UseCaseSheetDialog /></OnDemand>
        <OnDemand when={screen === 'ers'}><ErsDialog /></OnDemand>
        <OnDemand when={screen === 'versions'}><VersionsDialog /></OnDemand>
        <TooltipLayer />
      </div>
    </ReactFlowProvider>
  );
}
