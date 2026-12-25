import {
  faBullseye,
  faChevronDown,
  faFileArrowDown,
  faFileImport,
  faFolderOpen,
  faFileLines,
  faMap,
  faSliders,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { coverageSummary, requirementCoverage, type DiagramProject } from '@/core/model';
import { useProjectStore } from '@/core/store/projectStore';
import { DropdownMenu, MenuItem, MenuSection } from '@/ui/toolbar/menu';
import { useUiStore } from '@/ui/uiStore';
import { pickTrazoFile } from '@/ui/files/pickTrazoFile';
import { exportActiveProject } from './projectTransfer';
import { useProjectDiagrams } from './useProjectDiagrams';
import { openScreen } from '@/ui/navigation/route';

const ui = () => useUiStore.getState();

/**
 * «Proyecto» en la barra superior. Con un proyecto abierto es su menú: el
 * único lugar de sus acciones (mapa, requisitos, ERS, exportarlo y cambiar de
 * proyecto); la barra lateral solo navega carpetas y diagramas. Sin proyecto
 * es un botón al gestor, que es donde se crea, se abre o se parte del ejemplo.
 */
export function ProjectMenu() {
  const project = useProjectStore((state) => state.project);
  return project ? <ActiveProjectMenu project={project} /> : <OpenProjectsButton />;
}

function OpenProjectsButton() {
  return (
    <button
      type="button"
      onClick={() => ui().setProjectOpen(true)}
      title="Crear o abrir un proyecto"
      className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-ink-600 hover:bg-raised hover:text-ink-900"
    >
      <FontAwesomeIcon icon={faFolderOpen} className="text-xs sm:hidden" aria-hidden />
      <span className="sr-only sm:not-sr-only">Proyecto</span>
    </button>
  );
}

function ActiveProjectMenu({ project }: { project: DiagramProject }) {
  const saved = useProjectStore((state) => state.projects.length);
  const diagrams = useProjectDiagrams();
  const coverage = coverageSummary(requirementCoverage(project.requirements, project.requirementLinks, diagrams));

  function exportFile() {
    const problem = exportActiveProject();
    if (problem) ui().showNotice(problem);
  }

  return (
    <DropdownMenu
      label="Proyecto"
      width="w-80"
      triggerClassName={(open) => `flex h-8 max-w-56 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium ${open ? 'bg-accent text-white' : 'bg-accent-soft text-accent hover:bg-accent/15'}`}
      trigger={() => (
        <>
          <FontAwesomeIcon icon={faFolderOpen} className="text-[11px]" />
          <span className="hidden truncate md:inline">{project.name}</span>
          <span className="hidden rounded-full bg-surface px-1.5 text-[10px] text-accent sm:inline">{project.diagramIds.length}</span>
          <FontAwesomeIcon icon={faChevronDown} className="text-[9px]" />
        </>
      )}
    >
      {(close) => (
        <>
          <div className="px-2.5 pt-1.5 pb-2">
            <p className="truncate text-sm font-semibold text-ink-900">{project.name}</p>
            <p className="text-[11px] text-ink-400">
              {project.diagramIds.length} diagramas · {project.folders.length} carpetas · {project.requirements.length} requisitos
            </p>
          </div>
          <MenuSection title="Ver">
            <MenuItem icon={faMap} label="Mapa del proyecto" hint="Los diagramas por fase y cómo se relacionan" onClick={() => { close(); openScreen({ kind: 'map' }); }} />
            <MenuItem
              icon={faBullseye}
              label="Requisitos"
              hint="Qué se pidió, qué lo cumple y la matriz"
              aside={coverage.total > 0 ? `${coverage.covered}/${coverage.total}` : undefined}
              onClick={() => { close(); openScreen({ kind: 'requirements', requirementId: null }); }}
            />
            <MenuItem icon={faFileLines} label="Documento ERS" hint="Requisitos, casos de uso, modelos y pruebas en un documento" onClick={() => { close(); openScreen({ kind: 'ers' }); }} />
          </MenuSection>
          <MenuSection title="Archivo del proyecto">
            <MenuItem icon={faFileArrowDown} label="Exportar proyecto (.trazo-project)" hint="Todo: diagramas, carpetas, vínculos y requisitos" onClick={() => { close(); exportFile(); }} />
            <MenuItem icon={faFileImport} label="Importar otro proyecto…" hint="Desde un archivo .trazo-project; el abierto queda guardado" onClick={() => { close(); pickTrazoFile(({ message }) => ui().showNotice(message)); }} />
          </MenuSection>
          <MenuSection title="Gestionar">
            <MenuItem icon={faSliders} label="Proyectos…" hint="Cambiar, crear, renombrar o eliminar" aside={saved > 1 ? `${saved}` : undefined} onClick={() => { close(); ui().setProjectOpen(true); }} />
          </MenuSection>
        </>
      )}
    </DropdownMenu>
  );
}
