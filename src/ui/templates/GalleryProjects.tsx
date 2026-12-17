import { faBookOpen, faFolderOpen, faFolderPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useProjectStore } from '@/core/store/projectStore';
import { openSampleProject, openStoredProject } from '@/ui/projects/projectActions';
import { useUiStore } from '@/ui/uiStore';

/** Cuántos proyectos se ven en el inicio; el resto, en «Todos los proyectos». */
const PROJECT_LIMIT = 3;

/**
 * Los proyectos en la pantalla de inicio: retomar uno, ir al gestor o abrir el
 * de ejemplo. Es la puerta del ejemplo en el editor; el gestor lo ofrece solo
 * como punto de partida al crear un proyecto.
 */
export function GalleryProjects({ onDone }: { onDone: () => void }) {
  const projects = useProjectStore((state) => state.projects);
  const activeId = useProjectStore((state) => state.project?.id ?? null);
  const recent = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, PROJECT_LIMIT);
  const ui = () => useUiStore.getState();

  function openProject(id: string) {
    if (id !== activeId) openStoredProject(id);
    ui().setProjectSidebarOpen(true);
    onDone();
  }

  const action = 'flex h-full min-h-14 items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2 text-left text-sm font-medium text-ink-900 hover:border-accent/45 hover:bg-raised hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30';

  return (
    <section aria-labelledby="gallery-projects-title" className="mb-6 border-b border-line pb-5">
      <h3 id="gallery-projects-title" className="text-sm font-semibold text-ink-900">
        Proyectos
      </h3>
      <p className="mt-1 text-xs text-ink-600">Varios diagramas de un mismo sistema, con requisitos, vínculos y su ERS.</p>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {recent.map((project) => (
          <button key={project.id} type="button" onClick={() => openProject(project.id)} className={action}>
            <FontAwesomeIcon icon={faFolderOpen} className="text-xs text-accent" />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{project.name}</span>
              <span className="block text-[11px] font-normal text-ink-400">
                {project.diagramIds.length} diagramas{project.id === activeId ? ' · abierto' : ''}
              </span>
            </span>
          </button>
        ))}
        <button type="button" onClick={() => { ui().setProjectOpen(true); onDone(); }} className={action}>
          <FontAwesomeIcon icon={faFolderPlus} className="text-xs text-accent" />
          <span className="min-w-0 flex-1">
            <span className="block">{projects.length > 0 ? 'Todos los proyectos…' : 'Nuevo proyecto…'}</span>
            <span className="block text-[11px] font-normal text-ink-400">Crear, cambiar, renombrar o eliminar</span>
          </span>
        </button>
        <button type="button" onClick={() => { if (openSampleProject()) onDone(); }} className={action}>
          <FontAwesomeIcon icon={faBookOpen} className="text-xs text-accent" />
          <span className="min-w-0 flex-1">
            <span className="block">Proyecto de ejemplo</span>
            <span className="block text-[11px] font-normal text-ink-400">«Biblioteca Digital», completo, para explorar</span>
          </span>
        </button>
      </div>
    </section>
  );
}
