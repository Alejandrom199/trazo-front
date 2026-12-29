import { faChevronLeft, faChevronRight, faFolderOpen } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { groupByFolder } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { useProjectStore } from '@/core/store/projectStore';
import { useUiStore } from '@/ui/uiStore';
import { openSavedDiagram } from './projectActions';

/**
 * Barra compacta de ancho fijo para recorrer los diagramas del proyecto activo
 * sin que los botones «Anterior» y «Siguiente» cambien de lugar entre temas.
 */
export function ProjectDiagramNav() {
  const project = useProjectStore((state) => state.project);
  const diagram = useDiagramStore((state) => state.diagram);
  const sidebarOpen = useUiStore((state) => state.projectSidebarOpen);
  const setSidebarOpen = useUiStore((state) => state.setProjectSidebarOpen);

  if (!project || !diagram) return null;

  const orderedIds = groupByFolder(project).flatMap((group) => group.diagramIds);
  const index = orderedIds.indexOf(diagram.id);
  if (index === -1) return null;

  const folderId = project.folderOf[diagram.id];
  const folder = folderId ? project.folders.find((entry) => entry.id === folderId) : undefined;
  const prevId = index > 0 ? orderedIds[index - 1] : undefined;
  const nextId = index < orderedIds.length - 1 ? orderedIds[index + 1] : undefined;
  const topic = diagram.name || 'Sin título';
  const contextLabel = folder ? `${folder.name} / ${topic}` : `${project.name} / ${topic}`;

  return (
    <nav
      aria-label="Navegación de diagramas del proyecto"
      className="pointer-events-auto flex h-8 max-w-full items-center gap-0.5 rounded-lg border border-line bg-surface/95 px-0.5 text-[11px] shadow-sm backdrop-blur-sm"
    >
      <button
        type="button"
        aria-label="Diagrama anterior"
        title="Diagrama anterior"
        disabled={!prevId}
        onClick={() => prevId && openSavedDiagram(prevId)}
        className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-md text-ink-600 transition-colors hover:bg-raised hover:text-accent disabled:pointer-events-none disabled:opacity-30"
      >
        <FontAwesomeIcon icon={faChevronLeft} className="text-[10px]" />
      </button>

      <button
        type="button"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        title={`${contextLabel} (${index + 1} de ${orderedIds.length}) — clic para ${sidebarOpen ? 'ocultar' : 'mostrar'} el navegador del proyecto`}
        className="flex h-6.5 w-[58vw] shrink-0 items-center gap-1.5 rounded-md px-1.5 text-left transition-colors hover:bg-raised sm:w-[22rem]"
      >
        {!sidebarOpen && <FontAwesomeIcon icon={faFolderOpen} className="shrink-0 text-[10px] text-accent" />}
        <span className="min-w-0 flex-1 truncate">
          {folder ? (
            <>
              <span className="font-medium text-ink-600">{folder.name}</span>
              <span className="mx-1 text-ink-400">/</span>
              <span className="font-semibold text-ink-900">{topic}</span>
            </>
          ) : (
            <span className="font-semibold text-ink-900">{topic}</span>
          )}
        </span>
        <span className="w-10 shrink-0 rounded bg-canvas py-0.5 text-center text-[10px] font-medium tabular-nums text-ink-400">
          {index + 1}/{orderedIds.length}
        </span>
      </button>

      <button
        type="button"
        aria-label="Diagrama siguiente"
        title="Diagrama siguiente"
        disabled={!nextId}
        onClick={() => nextId && openSavedDiagram(nextId)}
        className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-md text-ink-600 transition-colors hover:bg-raised hover:text-accent disabled:pointer-events-none disabled:opacity-30"
      >
        <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />
      </button>
    </nav>
  );
}
